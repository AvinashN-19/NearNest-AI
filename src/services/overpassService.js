import { getCached, setCached } from './storage'
import { PLACE_CATEGORIES } from '../utils/constants'
import {
  formatAddress,
  formatCuisine,
  haversineDistanceKm,
  normalizeUrl,
  roundCoord,
} from '../utils/geo'

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
]

const REQUEST_TIMEOUT_MS = 20000

async function runOverpassQuery(query, externalSignal) {
  let lastError = null

  for (const endpoint of OVERPASS_ENDPOINTS) {
    if (externalSignal?.aborted) {
      throw new DOMException('Request aborted', 'AbortError')
    }

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

    const onExternalAbort = () => controller.abort()
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true })

    try {
      const encoded = encodeURIComponent(query)
      const useGet = encoded.length < 1800

      // Avoid custom Accept header — overpass-api.de nginx returns HTTP 406 on some Accept headers
      const res = useGet
        ? await fetch(`${endpoint}?data=${encoded}`, {
            method: 'GET',
            signal: controller.signal,
          })
        : await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
            },
            body: `data=${encoded}`,
            signal: controller.signal,
          })

      if (!res.ok) {
        lastError = new Error(`OpenStreetMap server returned status ${res.status}. Retrying next mirror...`)
        continue
      }

      const rawText = await res.text()
      let json
      try {
        json = JSON.parse(rawText)
      } catch {
        lastError = new Error('Received invalid response format from OpenStreetMap.')
        continue
      }

      if (json && Array.isArray(json.elements)) {
        return json.elements
      }
      lastError = new Error('Unexpected response format from OpenStreetMap.')
    } catch (err) {
      if (externalSignal?.aborted) {
        throw err
      }
      lastError =
        err?.name === 'AbortError'
          ? new Error('OpenStreetMap request timed out. Please try again or use a smaller radius.')
          : err
    } finally {
      clearTimeout(timeoutId)
      externalSignal?.removeEventListener('abort', onExternalAbort)
    }
  }

  throw (
    lastError ||
    new Error('OpenStreetMap Overpass API is temporarily busy. Please wait a moment and retry.')
  )
}

function classifyPlaceCategory(tags, group) {
  if (group === 'hotels') {
    const t = tags.tourism
    if (t === 'hostel') return 'hostel'
    if (t === 'guest_house' || t === 'bed_and_breakfast') return 'guest_house'
    if (t === 'resort' || t === 'chalet') return 'resort'
    return 'hotel'
  }

  if (group === 'emergency') {
    if (tags.amenity === 'police') return 'police'
    if (tags.amenity === 'hospital') return 'hospital'
    return 'clinic'
  }

  if (group === 'restaurants') {
    const a = tags.amenity
    const s = tags.shop
    if (s === 'bakery' || s === 'pastry') return 'bakery'
    if (a === 'cafe' || a === 'ice_cream') return 'cafe'
    if (a === 'fast_food') return 'fast_food'
    if (a === 'food_court') return 'food_court'
    return 'restaurant'
  }

  // Places / attractions
  if (tags.waterway === 'waterfall') return 'waterfall'
  if (tags.tourism === 'viewpoint') return 'viewpoint'
  if (tags.tourism === 'museum' || tags.tourism === 'gallery') return 'museum'
  if (tags.amenity === 'place_of_worship') return 'worship'
  if (tags.historic) return 'historic'
  if (tags.leisure === 'park' || tags.leisure === 'garden' || tags.leisure === 'nature_reserve') {
    return 'park'
  }
  if (
    tags.tourism === 'theme_park' ||
    tags.leisure === 'water_park' ||
    tags.leisure === 'sports_centre' ||
    ['climbing', 'hiking', 'kayaking', 'paragliding', 'surfing'].includes(tags.sport)
  ) {
    return 'adventure'
  }
  return 'attraction'
}

function extractDirectImageUrl(tags) {
  const raw = tags.image
  if (!raw || typeof raw !== 'string') return null
  const normalized = normalizeUrl(raw)
  if (!normalized) return null
  // Only allow direct image file URLs to avoid broken HTML pages
  if (/\.(jpe?g|png|webp|gif)(\?.*)?$/i.test(normalized)) {
    return normalized
  }
  return null
}

function normalizeElement(el, userLat, userLon, group) {
  const tags = el?.tags || {}
  const lat = Number(el?.lat ?? el?.center?.lat)
  const lon = Number(el?.lon ?? el?.center?.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null

  const rawName = tags.name || tags['name:en'] || tags['official_name'] || tags.brand
  let name = typeof rawName === 'string' && rawName.trim() ? rawName.trim() : null
  let unnamed = false

  if (!name) {
    if (group === 'emergency') {
      unnamed = true
      if (tags.amenity === 'police') name = 'Police Station (name not listed)'
      else if (tags.amenity === 'hospital') name = 'Hospital (name not listed)'
      else if (tags.amenity === 'clinic' || tags.amenity === 'doctors') {
        name = 'Medical Clinic (name not listed)'
      } else {
        return null
      }
    } else {
      return null
    }
  }

  const category = classifyPlaceCategory(tags, group)
  const distanceKm = haversineDistanceKm(userLat, userLon, lat, lon)
  const address = formatAddress(tags)
  const website = normalizeUrl(tags.website || tags['contact:website'] || tags.url)
  const ticketUrl = normalizeUrl(
    tags['tickets:website'] ||
      tags['website:tickets'] ||
      tags['booking:website'] ||
      tags['reservation:website'] ||
      (tags.reservation && tags.reservation.startsWith('http') ? tags.reservation : null)
  )
  const phone = tags.phone || tags['contact:phone'] || tags['emergency:phone'] || null
  const openingHours = tags.opening_hours || null
  const cuisine = formatCuisine(tags.cuisine)
  const stars = tags.stars ? String(tags.stars).trim() : null
  const description = tags['description:en'] || tags.description || null
  const directImage = extractDirectImageUrl(tags)

  return {
    id: `${el.type}_${el.id}`,
    osmType: el.type,
    osmId: el.id,
    name,
    unnamed,
    category,
    group,
    lat,
    lon,
    distanceKm,
    address: address || null,
    website,
    ticketUrl,
    phone,
    email: tags.email || tags['contact:email'] || null,
    openingHours,
    cuisine,
    stars,
    fee: tags.fee || null,
    description,
    wikipedia: tags.wikipedia || null,
    wikimediaCommons: tags.wikimedia_commons || null,
    imageUrl: directImage,
    tags: {
      fee: tags.fee,
      charge: tags.charge || tags['fee:amount'] || null,
      'fee:amount': tags['fee:amount'] || null,
      'fee:conditional': tags['fee:conditional'] || null,
      'fee:description': tags['fee:description'] || null,
      ticket_url: ticketUrl || null,
      stars: tags.stars,
      religion: tags.religion,
      denomination: tags.denomination,
      historic: tags.historic,
      sport: tags.sport,
      wikidata: tags.wikidata,
      wikipedia: tags.wikipedia,
      wikimedia_commons: tags.wikimedia_commons,
      'diet:vegetarian': tags['diet:vegetarian'],
      'diet:vegan': tags['diet:vegan'],
      outdoor_seating: tags.outdoor_seating,
      takeaway: tags.takeaway,
      wheelchair: tags.wheelchair,
      internet_access: tags.internet_access,
      rooms: tags.rooms,
      city: tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || null,
      state: tags['addr:state'] || null,
    },
  }
}

function buildGroupedFilterBlocks(filterStrings, radiusMeters, lat, lon) {
  const byKey = new Map()
  for (const filterStr of filterStrings) {
    const [key, value] = filterStr.split('=')
    if (!key || !value) continue
    if (!byKey.has(key)) byKey.set(key, new Set())
    byKey.get(key).add(value)
  }

  const lines = []
  for (const [key, valueSet] of byKey.entries()) {
    const values = [...valueSet]
    if (values.length === 1) {
      lines.push(`  nwr["${key}"="${values[0]}"]["name"](around:${radiusMeters},${lat},${lon});`)
    } else {
      lines.push(`  nwr["${key}"~"^(${values.join('|')})$"]["name"](around:${radiusMeters},${lat},${lon});`)
    }
  }
  return lines.join('\n')
}

function buildPlacesQuery(lat, lon, radiusMeters, selectedCategory = 'all') {
  const cats =
    selectedCategory === 'all'
      ? PLACE_CATEGORIES
      : PLACE_CATEGORIES.filter((c) => c.id === selectedCategory)

  const blocks = buildGroupedFilterBlocks(
    cats.flatMap((c) => c.overpassFilters),
    radiusMeters,
    lat,
    lon
  )

  return `[out:json][timeout:18];
(
${blocks}
);
out center tags 140;`
}

function buildHotelsQuery(lat, lon, radiusMeters) {
  return `[out:json][timeout:18];
(
  nwr["tourism"~"^(hotel|hostel|guest_house|resort|bed_and_breakfast|chalet)$"]["name"](around:${radiusMeters},${lat},${lon});
);
out center tags 120;`
}

function buildRestaurantsQuery(lat, lon, radiusMeters) {
  return `[out:json][timeout:20];
(
  nwr["amenity"~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"]["name"](around:${radiusMeters},${lat},${lon});
  nwr["shop"~"^(bakery|pastry)$"]["name"](around:${radiusMeters},${lat},${lon});
);
out center tags 180;`
}

function buildEmergencyQuery(lat, lon, radiusMeters, kind = 'all') {
  const lines = []
  if (kind === 'all' || kind === 'police') {
    lines.push(`  nwr["amenity"="police"](around:${radiusMeters},${lat},${lon});`)
  }
  if (kind === 'all' || kind === 'hospital') {
    lines.push(`  nwr["amenity"~"^(hospital|clinic|doctors)$"](around:${radiusMeters},${lat},${lon});`)
  }
  return `[out:json][timeout:20];
(
${lines.join('\n')}
);
out center tags 100;`
}

function deduplicateAndSort(items) {
  const seen = new Set()
  const unique = []
  for (const item of items) {
    const key = `${item.name.toLowerCase()}_${item.category}_${roundCoord(item.lat, 3)}_${roundCoord(item.lon, 3)}`
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(item)
  }
  unique.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999))
  return unique
}

export async function fetchNearbyPlaces({
  lat,
  lon,
  radiusKm = 5,
  group = 'places',
  category = 'all',
  forceRefresh = false,
  signal,
}) {
  const radiusMeters = Math.min(Math.max(Math.round(radiusKm * 1000), 500), 25000)
  const cacheKey = `ovp3_${group}_${category}_${roundCoord(lat, 2)}_${roundCoord(lon, 2)}_${radiusMeters}`

  if (!forceRefresh) {
    const cached = getCached(cacheKey, 15 * 60 * 1000)
    if (Array.isArray(cached) && cached.length > 0) {
      // Recompute distances from exact current coords
      return cached
        .map((item) => ({
          ...item,
          distanceKm: haversineDistanceKm(lat, lon, item.lat, item.lon),
        }))
        .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999))
    }
    const emptyCached = getCached(cacheKey, 2 * 60 * 1000)
    if (Array.isArray(emptyCached)) {
      return emptyCached
    }
  }

  let query
  if (group === 'hotels') {
    query = buildHotelsQuery(lat, lon, radiusMeters)
  } else if (group === 'restaurants') {
    query = buildRestaurantsQuery(lat, lon, radiusMeters)
  } else if (group === 'emergency') {
    query = buildEmergencyQuery(lat, lon, radiusMeters, category)
  } else {
    query = buildPlacesQuery(lat, lon, radiusMeters, category)
  }

  const elements = await runOverpassQuery(query, signal)
  const normalized = elements
    .map((el) => normalizeElement(el, lat, lon, group))
    .filter(Boolean)

  const clean = deduplicateAndSort(normalized)
  setCached(cacheKey, clean)
  return clean
}
