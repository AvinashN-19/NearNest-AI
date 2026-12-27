import { getCached, setCached } from './storage'
import { haversineDistanceKm } from '../utils/geo'

const POSITIVE_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days for real matches
const EMPTY_CACHE_TTL_MS = 10 * 60 * 1000 // 10 min for misses so transient issues recover
const MAX_CONCURRENT = 3
const QUEUE_GAP_MS = 70
const MAX_WIKI_DISTANCE_KM = 25

// Stopwords ignored when checking distinctive place-name tokens
const GENERIC_WORDS = new Set([
  'the', 'of', 'in', 'at', 'and', 'or', 'for', 'to', 'a', 'an', 'on', 'by', 'near',
  'new', 'old', 'st', 'saint', 'shri', 'sri', 'temple', 'church', 'mosque', 'shrine',
  'park', 'garden', 'gardens', 'museum', 'gallery', 'palace', 'fort', 'waterfall',
  'falls', 'viewpoint', 'point', 'hill', 'lake', 'hotel', 'resort', 'hostel',
  'guest', 'house', 'restaurant', 'cafe', 'coffee', 'shop', 'food', 'court',
  'fast', 'mall', 'road', 'street', 'avenue', 'lane', 'nagar', 'layout', 'block',
  'sector', 'india', 'city', 'town', 'place', 'center', 'centre', 'international',
  'main', 'cross', 'circle', 'junction',
])

// Reject non-photo files returned by Wikimedia Commons searches
const BAD_FILE_PATTERN =
  /(^|[_\s.-])(map|location[_\s-]?map|plan|floor[_\s-]?plan|logo|icon|coat[_\s-]?of[_\s-]?arms|flag|emblem|diagram|chart|graph|stamp|signature|autograph|seal|banner|poster|flyer|ticket|plaque|inscription|certificate|document|manuscript|screenshot|locator)([_\s.-]|$)|\.(svg|pdf|tif|tiff)$/i

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])

// Concurrency-limited scheduler so public Wikimedia/Wikipedia endpoints aren't flooded
let activeCount = 0
const pendingQueue = []
const inFlightMap = new Map()

function processQueue() {
  while (activeCount < MAX_CONCURRENT && pendingQueue.length > 0) {
    const task = pendingQueue.shift()
    activeCount++
    Promise.resolve()
      .then(task.run)
      .then(task.resolve, task.reject)
      .finally(() => {
        setTimeout(() => {
          activeCount--
          processQueue()
        }, QUEUE_GAP_MS)
      })
  }
}

function scheduleRequest(key, run) {
  if (inFlightMap.has(key)) return inFlightMap.get(key)
  const promise = new Promise((resolve, reject) => {
    pendingQueue.push({ run, resolve, reject })
    processQueue()
  }).finally(() => {
    inFlightMap.delete(key)
  })
  inFlightMap.set(key, promise)
  return promise
}

function stripHtml(value) {
  if (!value || typeof value !== 'string') return ''
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

function normalizeText(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function getAllTokens(str) {
  return normalizeText(str)
    .split(' ')
    .filter((t) => t.length >= 2)
}

function getDistinctiveTokens(str) {
  const all = getAllTokens(str)
  const filtered = all.filter((t) => !GENERIC_WORDS.has(t) && t.length >= 3)
  return filtered.length > 0 ? filtered : all
}

function cleanPlaceNameVariants(rawName) {
  const clean = (rawName || '').trim()
  const variants = new Set([clean])
  // Strip parenthetical qualifiers: "Cubbon Park (Sri Chamarajendra Park)" -> both parts
  const parenMatch = clean.match(/^(.+?)\s*\((.+?)\)\s*$/)
  if (parenMatch) {
    if (parenMatch[1].trim().length >= 3) variants.add(parenMatch[1].trim())
    if (parenMatch[2].trim().length >= 3) variants.add(parenMatch[2].trim())
  }
  // Strip trailing " - Subname" or ", City"
  if (clean.includes(' - ')) {
    variants.add(clean.split(' - ')[0].trim())
  }
  return [...variants].filter(Boolean)
}

function extractLocationContext(place, locationContext) {
  const subtitleParts = (locationContext?.subtitle || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  const city = (
    place?.tags?.city ||
    locationContext?.city ||
    locationContext?.name ||
    ''
  ).trim()

  const state = (
    place?.tags?.state ||
    locationContext?.state ||
    (subtitleParts.length >= 2 ? subtitleParts[0] : '') ||
    ''
  ).trim()

  const country = (
    locationContext?.country ||
    (subtitleParts.length >= 1 ? subtitleParts[subtitleParts.length - 1] : '') ||
    ''
  ).trim()

  return { city, state, country }
}

function getPlaceAliases(placeName) {
  const norm = normalizeText(placeName)
  if (!norm) return []
  const aliases = new Set([norm])
  const pairs = [
    ['bengaluru', 'bangalore'],
    ['mumbai', 'bombay'],
    ['kolkata', 'calcutta'],
    ['chennai', 'madras'],
    ['kochi', 'cochin'],
    ['thiruvananthapuram', 'trivandrum'],
    ['varanasi', 'benares'],
    ['mysuru', 'mysore'],
    ['pune', 'poona'],
    ['hyderabad', 'secunderabad'],
  ]
  for (const [a, b] of pairs) {
    if (norm.includes(a)) aliases.add(b)
    if (norm.includes(b)) aliases.add(a)
  }
  return [...aliases]
}

function trimWords(text, minTarget = 55, maxWords = 95) {
  const clean = (text || '').replace(/\s+/g, ' ').trim()
  if (!clean) return null
  const words = clean.split(' ')
  if (words.length <= maxWords) return clean

  const slice = words.slice(0, maxWords).join(' ')
  const sentenceEnd = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? ')
  )
  if (sentenceEnd > 140) {
    const candidate = slice.slice(0, sentenceEnd + 1).trim()
    if (candidate.split(' ').length >= Math.min(minTarget, 35)) {
      return candidate
    }
  }
  return slice.replace(/[,;:\s]+$/, '') + '…'
}

function isDisambiguationText(page) {
  if (page?.pageprops?.disambiguation !== undefined) return true
  const extract = (page?.extract || '').toLowerCase()
  if (extract.includes('may refer to:') || extract.includes('can refer to:')) return true
  return false
}

export function scoreWikipediaMatch(page, place, locInfo) {
  if (!page || page.missing !== undefined) return { score: 0, accepted: false }
  if (isDisambiguationText(page)) return { score: 0, accepted: false }

  const title = page.title || ''
  const normTitle = normalizeText(title)
  const normName = normalizeText(place.name)
  const normExtract = normalizeText(page.extract || '')
  const cityAliases = getPlaceAliases(locInfo?.city)
  const stateAliases = getPlaceAliases(locInfo?.state)

  // Hard geographic rejection when Wikipedia provides coordinates
  const coord = page.coordinates?.[0]
  let distKm = null
  if (coord && typeof coord.lat === 'number' && typeof coord.lon === 'number') {
    distKm = haversineDistanceKm(place.lat, place.lon, coord.lat, coord.lon)
    if (distKm != null && distKm > MAX_WIKI_DISTANCE_KM) {
      return { score: 0, accepted: false, distKm }
    }
  }

  let score = 0

  if (normTitle === normName) {
    score += 80
  } else if (normName.length >= 4 && normTitle.includes(normName)) {
    score += 58
  } else if (normTitle.length >= 4 && normName.includes(normTitle)) {
    score += 48
  }

  const placeDist = getDistinctiveTokens(place.name)
  const titleTokens = new Set(getAllTokens(title))
  let distHits = 0
  for (const t of placeDist) {
    if (titleTokens.has(t) || normTitle.includes(t)) distHits++
  }
  const distRatio = placeDist.length > 0 ? distHits / placeDist.length : 0
  score += Math.round(distRatio * 55)

  // Allow strong coordinate match even if OSM name is in a local language/alternate name
  const isRightHere = distKm != null && distKm <= 0.25
  if (distHits === 0 && !isRightHere) {
    return { score: 0, accepted: false, distKm }
  }

  const hasCityMatch =
    cityAliases.length > 0 &&
    cityAliases.some((alias) => normTitle.includes(alias) || normExtract.includes(alias))
  const hasStateMatch =
    stateAliases.length > 0 &&
    stateAliases.some((alias) => normTitle.includes(alias) || normExtract.includes(alias))

  if (hasCityMatch) score += 28
  else if (hasStateMatch) score += 16
  else if (cityAliases.length > 0 && distKm == null && normTitle !== normName) {
    score -= 22
  }

  if (distKm != null) {
    if (distKm <= 0.3) score += 60
    else if (distKm <= 0.8) score += 45
    else if (distKm <= 2.5) score += 30
    else if (distKm <= 8) score += 16
    else if (distKm <= MAX_WIKI_DISTANCE_KM) score += 6
  }

  if (page.thumbnail?.source) score += 8
  if ((page.extract || '').length > 50) score += 6

  const accepted =
    score >= 58 ||
    (distKm != null && distKm <= 0.5 && distHits >= 1) ||
    (isRightHere && (page.thumbnail?.source || (page.extract || '').length > 50)) ||
    (normTitle === normName && (hasCityMatch || hasStateMatch))

  return { score, accepted, distKm }
}

function scoreCommonsFile(page, place, locInfo, { fromGeosearch = false, requireGeoMention = false } = {}) {
  const info = page?.imageinfo?.[0]
  if (!info) return { score: 0, accepted: false }
  if (!ALLOWED_MIMES.has(info.mime)) return { score: 0, accepted: false }
  if (info.width && info.height && (info.width < 320 || info.height < 220)) {
    return { score: 0, accepted: false }
  }

  const rawTitle = (page.title || '').replace(/^File:/i, '')
  if (BAD_FILE_PATTERN.test(rawTitle)) return { score: 0, accepted: false }

  const meta = info.extmetadata || {}
  const desc = stripHtml(meta.ImageDescription?.value || '')
  const cats = stripHtml(meta.Categories?.value || '')
  const normHaystack = normalizeText(`${rawTitle} ${desc} ${cats}`)
  const normTitle = normalizeText(rawTitle)
  const normName = normalizeText(place.name)

  const cityAliases = getPlaceAliases(locInfo?.city)
  const stateAliases = getPlaceAliases(locInfo?.state)

  const placeDist = getDistinctiveTokens(place.name)
  const placeAll = getAllTokens(place.name)

  let distTitleHits = 0
  let distAnyHits = 0
  for (const t of placeDist) {
    if (normTitle.includes(t)) distTitleHits++
    if (normHaystack.includes(t)) distAnyHits++
  }

  // Geotagged photos taken right at the coordinates need at least one matching word
  if (distAnyHits === 0) return { score: 0, accepted: false }

  const distRatio = placeDist.length > 0 ? distAnyHits / placeDist.length : 0
  const distTitleRatio = placeDist.length > 0 ? distTitleHits / placeDist.length : 0

  let allHits = 0
  for (const t of placeAll) {
    if (normHaystack.includes(t)) allHits++
  }

  const hasCity =
    cityAliases.length > 0 && cityAliases.some((a) => normHaystack.includes(a))
  const hasState =
    stateAliases.length > 0 && stateAliases.some((a) => normHaystack.includes(a))

  let score = 0
  if (normTitle.includes(normName) && normName.length >= 4) score += 55
  score += Math.round(distTitleRatio * 36)
  score += Math.round(distRatio * 26)
  score += Math.round((allHits / Math.max(1, placeAll.length)) * 12)
  if (hasCity) score += 26
  else if (hasState) score += 14
  if (fromGeosearch) score += 34

  // Prefer natural landscape/standard framing for cards
  if (info.width && info.height) {
    const ratio = info.width / info.height
    if (ratio >= 1.1 && ratio <= 2.1) score += 10
    else if (ratio < 0.55 || ratio > 2.8) score -= 16
  }

  // For shared names like "ISKCON Temple" (outside geosearch), require city/state context
  if (!fromGeosearch && requireGeoMention && cityAliases.length > 0 && !hasCity && !hasState) {
    return { score: 0, accepted: false }
  }

  const accepted =
    fromGeosearch
      ? distAnyHits >= 1 && score >= 44
      : (score >= 52 && distRatio >= 0.5) || (distTitleRatio >= 0.85 && (hasCity || hasState))

  return { score, accepted }
}

function buildCommonsImageEntry(page, fallbackLabel = 'Wikimedia Commons') {
  const info = page?.imageinfo?.[0]
  if (!info) return null
  const url = info.thumburl || info.url
  if (!url) return null
  const meta = info.extmetadata || {}
  const artist = stripHtml(meta.Artist?.value || '')
  const license = stripHtml(meta.LicenseShortName?.value || '')
  const credit = artist
    ? artist.length > 48
      ? artist.slice(0, 46).trim() + '…'
      : artist
    : null

  return {
    url,
    fullUrl: info.url || url,
    title: (page.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, ''),
    credit,
    license: license || null,
    sourceName: fallbackLabel,
    sourceUrl:
      info.descriptionurl ||
      `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title || '')}`,
  }
}

async function fetchJson(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

async function fetchWikidataEntity(wikidataId) {
  if (!wikidataId || !/^Q\d+$/i.test(wikidataId)) return null
  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
    wikidataId
  )}&props=claims|sitelinks|descriptions&languages=en&format=json&origin=*`
  const data = await fetchJson(url)
  const entity = data?.entities?.[wikidataId]
  if (!entity || entity.missing !== undefined) return null

  const p18 = entity.claims?.P18?.[0]?.mainsnak?.datavalue?.value || null
  const commonsCat = entity.claims?.P373?.[0]?.mainsnak?.datavalue?.value || null
  const enwikiTitle = entity.sitelinks?.enwiki?.title || null
  const description = entity.descriptions?.en?.value || null

  return {
    id: wikidataId,
    imageFilename: typeof p18 === 'string' ? p18 : null,
    commonsCategory: typeof commonsCat === 'string' ? commonsCat : null,
    enwikiTitle,
    description,
  }
}

async function fetchCommonsFileByName(filename) {
  if (!filename) return null
  const cleanTitle = filename.startsWith('File:') ? filename : `File:${filename}`
  const url = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    cleanTitle
  )}&prop=imageinfo&iiprop=url|extmetadata|mime|size&iiurlwidth=960&format=json&origin=*`
  const data = await fetchJson(url)
  const pages = Object.values(data?.query?.pages || {})
  const page = pages.find((p) => p?.imageinfo?.[0])
  if (!page) return null
  return buildCommonsImageEntry(page, 'Wikimedia Commons')
}

async function fetchCommonsCategoryImages(categoryName, limit = 6) {
  if (!categoryName) return []
  const cleanCat = categoryName.startsWith('Category:')
    ? categoryName
    : `Category:${categoryName}`
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=categorymembers&gcmtitle=${encodeURIComponent(
    cleanCat
  )}&gcmtype=file&gcmlimit=${Math.min(limit + 6, 14)}&prop=imageinfo&iiprop=url|extmetadata|mime|size&iiurlwidth=960&format=json&origin=*`
  const data = await fetchJson(url)
  const pages = Object.values(data?.query?.pages || {})
  const results = []
  for (const page of pages) {
    const info = page?.imageinfo?.[0]
    if (!info || !ALLOWED_MIMES.has(info.mime)) continue
    if (BAD_FILE_PATTERN.test(page.title || '')) continue
    if (info.width && info.height && (info.width < 320 || info.height < 220)) continue
    const entry = buildCommonsImageEntry(page, 'Wikimedia Commons')
    if (entry) results.push(entry)
    if (results.length >= limit) break
  }
  return results
}

async function fetchWikipediaSummary(lang, title) {
  const encoded = encodeURIComponent(title.replace(/ /g, '_'))
  const url = `https://${lang.toLowerCase()}.wikipedia.org/api/rest_v1/page/summary/${encoded}`
  const data = await fetchJson(url)
  if (!data || data.type === 'disambiguation') return null
  return data
}

async function fetchWikipediaFullInfo(lang, title) {
  const url = `https://${lang.toLowerCase()}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    title
  )}&prop=pageimages|extracts|coordinates|pageprops|info&inprop=url&piprop=thumbnail|original&pithumbsize=960&exintro=1&explaintext=1&exsentences=6&redirects=1&format=json&origin=*`
  const data = await fetchJson(url)
  const pages = Object.values(data?.query?.pages || {})
  const page = pages.find((p) => p && p.missing === undefined)
  return page || null
}

/**
 * Searches Wikipedia by exact place name + city + state first, then falls back
 * to Wikipedia Geosearch around the exact coordinates of the place.
 */
async function searchWikipediaCandidate(place, locInfo) {
  const nameVariants = cleanPlaceNameVariants(place.name)
  const cityAliases = getPlaceAliases(locInfo.city)
  const queries = []

  for (const variant of nameVariants) {
    const normV = normalizeText(variant)
    const hasCity = cityAliases.some((a) => normV.includes(a))
    if (locInfo.city && locInfo.state && !hasCity) {
      queries.push(`${variant} ${locInfo.city} ${locInfo.state}`)
    }
    if (locInfo.city && !hasCity) {
      queries.push(`${variant} ${locInfo.city}`)
    }
    queries.push(variant)
  }

  const seenQueries = new Set()
  for (const q of queries.slice(0, 4)) {
    const key = q.toLowerCase()
    if (seenQueries.has(key)) continue
    seenQueries.add(key)

    const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      q
    )}&gsrlimit=5&prop=pageimages|extracts|coordinates|pageprops|info&inprop=url&piprop=thumbnail|original&pithumbsize=960&exintro=1&explaintext=1&exsentences=6&format=json&origin=*`
    const data = await fetchJson(url)
    const pages = Object.values(data?.query?.pages || {})
    if (pages.length === 0) continue

    const scored = pages
      .map((page) => ({ page, ...scoreWikipediaMatch(page, place, locInfo) }))
      .filter((x) => x.accepted)
      .sort((a, b) => b.score - a.score)

    if (scored.length > 0) return scored[0].page
  }

  // Fallback: Wikipedia Geosearch right at exact OSM coordinates
  if (Number.isFinite(place.lat) && Number.isFinite(place.lon)) {
    const geoUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${place.lat}|${place.lon}&ggsradius=400&ggslimit=6&prop=pageimages|extracts|coordinates|pageprops|info&inprop=url&piprop=thumbnail|original&pithumbsize=960&exintro=1&explaintext=1&exsentences=6&format=json&origin=*`
    const geoData = await fetchJson(geoUrl)
    const geoPages = Object.values(geoData?.query?.pages || {})
    if (geoPages.length > 0) {
      const scored = geoPages
        .map((page) => ({ page, ...scoreWikipediaMatch(page, place, locInfo) }))
        .filter((x) => x.accepted)
        .sort((a, b) => b.score - a.score)
      if (scored.length > 0) return scored[0].page
    }
  }

  return null
}

/**
 * Searches Wikimedia Commons using:
 * 1) Text search with exact place name + city + state
 * 2) Geotagged Commons photos near the exact GPS latitude/longitude
 */
async function searchCommonsPhotos(place, locInfo, maxResults = 6) {
  const nameVariants = cleanPlaceNameVariants(place.name)
  const normName = normalizeText(place.name)
  const cityAliases = getPlaceAliases(locInfo.city)
  const nameHasCity = cityAliases.some((a) => normName.includes(a))

  const isSharedName =
    /\b(iskcon|temple|church|mosque|cathedral|palace|fort|park|garden|botanical|waterfall|falls|museum|zoo|lake|market|gate|tower|bridge|beach|square|plaza|hill|peak|hotel|cafe|restaurant)\b/i.test(
      place.name
    )

  const collected = []
  const seenUrls = new Set()

  const addEntry = (entry) => {
    if (!entry || seenUrls.has(entry.url)) return
    seenUrls.add(entry.url)
    collected.push(entry)
  }

  // Pass A: Wikimedia Commons text search with place + city + state
  const queries = []
  for (const variant of nameVariants.slice(0, 2)) {
    if (locInfo.city && !nameHasCity) {
      if (locInfo.state) queries.push(`"${variant}" ${locInfo.city} ${locInfo.state}`)
      queries.push(`${variant} ${locInfo.city}`)
    } else {
      queries.push(`"${variant}"`)
      queries.push(variant)
    }
  }

  for (const q of queries.slice(0, 3)) {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      q
    )}&gsrlimit=12&prop=imageinfo&iiprop=url|extmetadata|mime|size&iiurlwidth=960&format=json&origin=*`
    const data = await fetchJson(url)
    const pages = Object.values(data?.query?.pages || {})
    if (pages.length === 0) continue

    const scored = pages
      .map((page) => ({
        page,
        ...scoreCommonsFile(page, place, locInfo, {
          fromGeosearch: false,
          requireGeoMention: isSharedName && !nameHasCity,
        }),
      }))
      .filter((x) => x.accepted)
      .sort((a, b) => b.score - a.score)

    for (const item of scored) {
      addEntry(buildCommonsImageEntry(item.page, 'Wikimedia Commons'))
      if (collected.length >= maxResults) return collected
    }
    if (collected.length >= Math.min(2, maxResults)) break
  }

  // Pass B: Wikimedia Commons Geosearch (actual geotagged photos at this lat/lon)
  if (
    collected.length < maxResults &&
    Number.isFinite(place.lat) &&
    Number.isFinite(place.lon)
  ) {
    const geoUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${place.lat}|${place.lon}&ggsradius=450&ggsnamespace=6&ggslimit=16&prop=imageinfo&iiprop=url|extmetadata|mime|size&iiurlwidth=960&format=json&origin=*`
    const geoData = await fetchJson(geoUrl)
    const geoPages = Object.values(geoData?.query?.pages || {})
    if (geoPages.length > 0) {
      const scored = geoPages
        .map((page) => ({
          page,
          ...scoreCommonsFile(page, place, locInfo, {
            fromGeosearch: true,
            requireGeoMention: false,
          }),
        }))
        .filter((x) => x.accepted)
        .sort((a, b) => b.score - a.score)

      for (const item of scored) {
        addEntry(buildCommonsImageEntry(item.page, 'Wikimedia Commons'))
        if (collected.length >= maxResults) return collected
      }
    }
  }

  return collected
}

function dedupeImages(list) {
  const seen = new Set()
  const out = []
  for (const img of list) {
    if (!img?.url) continue
    const key = img.url.split('?')[0]
    if (seen.has(key)) continue
    seen.add(key)
    out.push(img)
  }
  return out
}

function buildCacheKey(place, wantGallery) {
  return `enrich_v3_${place.id}_${wantGallery ? 'g' : 'c'}`
}

/**
 * Multi-source verified photo & description enrichment:
 * OpenStreetMap tags -> Wikidata (P18 + P373 Commons category) ->
 * Wikipedia (tag + city/state search + geosearch) ->
 * Wikimedia Commons (city/state search + geotagged photo search).
 */
export async function enrichPlace(place, { locationContext = null, includeGallery = false } = {}) {
  if (!place?.name) {
    return {
      images: [],
      description: null,
      fullDescription: null,
      sourceLabel: null,
      sourceUrl: null,
      wikidataId: null,
    }
  }

  const cacheKey = buildCacheKey(place, includeGallery)
  const cachedPositive = getCached(cacheKey, POSITIVE_CACHE_TTL_MS)
  if (cachedPositive && (cachedPositive.images?.length > 0 || cachedPositive.description)) {
    return cachedPositive
  }
  const cachedEmpty = getCached(cacheKey, EMPTY_CACHE_TTL_MS)
  if (cachedEmpty) return cachedEmpty

  if (!includeGallery) {
    const galleryCached = getCached(buildCacheKey(place, true), POSITIVE_CACHE_TTL_MS)
    if (galleryCached && (galleryCached.images?.length > 0 || galleryCached.description)) {
      return galleryCached
    }
  }

  return scheduleRequest(cacheKey, async () => {
    const locInfo = extractLocationContext(place, locationContext)
    const images = []
    let description = place.description || null
    let fullDescription = place.description || null
    let sourceLabel = place.description ? 'OpenStreetMap' : null
    let sourceUrl =
      place.osmType && place.osmId
        ? `https://www.openstreetmap.org/${place.osmType}/${place.osmId}`
        : null
    let wikidataId = place.tags?.wikidata || null
    let wikiTitle = null
    let wikiLang = 'en'
    let hadNetworkError = false

    // 1. Direct OSM image URL
    if (place.imageUrl) {
      images.push({
        url: place.imageUrl,
        fullUrl: place.imageUrl,
        title: place.name,
        credit: 'OpenStreetMap contributor link',
        license: null,
        sourceName: 'OpenStreetMap',
        sourceUrl: sourceUrl || place.imageUrl,
      })
    }

    // 2. Explicit OSM wikipedia tag
    const wikiTag = place.wikipedia || place.tags?.wikipedia
    if (wikiTag && typeof wikiTag === 'string' && wikiTag.includes(':')) {
      const [lang, ...rest] = wikiTag.split(':')
      if (/^[a-z]{2,3}$/i.test(lang)) {
        wikiLang = lang.toLowerCase()
        wikiTitle = rest.join(':').trim()
      }
    }

    // 3. Explicit OSM wikimedia_commons tag
    const commonsTag = place.wikimediaCommons || place.tags?.wikimedia_commons
    if (commonsTag && typeof commonsTag === 'string') {
      try {
        if (/^File:/i.test(commonsTag)) {
          const fileEntry = await fetchCommonsFileByName(commonsTag)
          if (fileEntry) images.push(fileEntry)
        } else if (/^Category:/i.test(commonsTag) && (includeGallery || images.length < 2)) {
          const catEntries = await fetchCommonsCategoryImages(
            commonsTag,
            includeGallery ? 6 : 3
          )
          images.push(...catEntries)
        }
      } catch {
        hadNetworkError = true
      }
    }

    // 4. Wikidata ID -> exact P18 image, P373 Commons category, and English Wikipedia title
    if (wikidataId) {
      try {
        const entity = await fetchWikidataEntity(wikidataId)
        if (entity) {
          if (!wikiTitle && entity.enwikiTitle) {
            wikiTitle = entity.enwikiTitle
            wikiLang = 'en'
          }
          if (entity.imageFilename) {
            const p18Img = await fetchCommonsFileByName(entity.imageFilename)
            if (p18Img) images.unshift(p18Img)
          }
          if (entity.commonsCategory && (includeGallery || images.length < 2)) {
            const catEntries = await fetchCommonsCategoryImages(
              entity.commonsCategory,
              includeGallery ? 6 : 3
            )
            images.push(...catEntries)
          }
          if (!fullDescription && entity.description && entity.description.length > 20) {
            fullDescription = entity.description
            description = entity.description
            sourceLabel = 'Wikidata'
            sourceUrl = `https://www.wikidata.org/wiki/${wikidataId}`
          }
        }
      } catch {
        hadNetworkError = true
      }
    }

    // 5. Wikipedia article lookup (exact tag -> city/state search -> geosearch)
    let matchedWikiPage = null
    if (wikiTitle) {
      try {
        const summary = await fetchWikipediaSummary(wikiLang, wikiTitle)
        if (summary) {
          const extractText = (summary.extract || '').trim()
          if (extractText) {
            fullDescription = extractText
            description = trimWords(extractText, 50, 95)
            sourceLabel = 'Wikipedia'
            sourceUrl = summary.content_urls?.desktop?.page || sourceUrl
          }
          const thumb = summary.thumbnail?.source || summary.originalimage?.source
          if (thumb) {
            images.push({
              url: thumb,
              fullUrl: summary.originalimage?.source || thumb,
              title: summary.title || place.name,
              credit: 'Wikipedia / Wikimedia',
              license: 'See source page',
              sourceName: 'Wikipedia',
              sourceUrl: summary.content_urls?.desktop?.page || 'https://www.wikipedia.org/',
            })
          }
        } else {
          matchedWikiPage = await fetchWikipediaFullInfo(wikiLang, wikiTitle)
        }
      } catch {
        hadNetworkError = true
      }
    }

    if (!matchedWikiPage && (!fullDescription || fullDescription.length < 45 || images.length === 0)) {
      try {
        matchedWikiPage = await searchWikipediaCandidate(place, locInfo)
      } catch {
        hadNetworkError = true
      }
    }

    if (matchedWikiPage) {
      const extractText = (matchedWikiPage.extract || '').trim()
      if (extractText && (!fullDescription || fullDescription.length < 45)) {
        fullDescription = extractText
        description = trimWords(extractText, 50, 95)
        sourceLabel = 'Wikipedia'
        sourceUrl =
          matchedWikiPage.fullurl ||
          `https://en.wikipedia.org/wiki/${encodeURIComponent(
            (matchedWikiPage.title || '').replace(/ /g, '_')
          )}`
      }
      const thumb = matchedWikiPage.thumbnail?.source || matchedWikiPage.original?.source
      if (thumb) {
        images.push({
          url: thumb,
          fullUrl: matchedWikiPage.original?.source || thumb,
          title: matchedWikiPage.title || place.name,
          credit: 'Wikipedia / Wikimedia',
          license: 'See source page',
          sourceName: 'Wikipedia',
          sourceUrl:
            matchedWikiPage.fullurl ||
            `https://en.wikipedia.org/wiki/${encodeURIComponent(
              (matchedWikiPage.title || '').replace(/ /g, '_')
            )}`,
        })
      }
    }

    // 6. Wikimedia Commons text + geotagged photo search
    const desiredCount = includeGallery ? 6 : 2
    if (images.length < desiredCount) {
      try {
        const commonsHits = await searchCommonsPhotos(
          place,
          locInfo,
          includeGallery ? 6 : 3
        )
        images.push(...commonsHits)
      } catch {
        hadNetworkError = true
      }
    }

    const result = {
      images: dedupeImages(images).slice(0, includeGallery ? 8 : 4),
      description: description ? trimWords(description, 50, 95) : null,
      fullDescription: fullDescription || null,
      sourceLabel,
      sourceUrl,
      wikidataId,
    }

    // Only cache when meaningful OR when APIs succeeded cleanly with no hits
    if (result.images.length > 0 || result.description || !hadNetworkError) {
      setCached(cacheKey, result)
    }
    return result
  })
}
