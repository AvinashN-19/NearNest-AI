/**
 * Deterministic multi-source entry-ticket price extractor.
 * Strictly extracts prices explicitly present in retrieved web snippets —
 * NEVER guesses, estimates, or fabricates prices.
 */

const OFFICIAL_DOMAIN_PATTERN =
  /(\.gov(\.[a-z]{2})?|\.nic\.in|\.edu|toureiffel\.paris|palace|tourism|museum|nps\.gov|asi\.nic\.in|incredibleindia|karnatakatourism|keralatourism|delhitourism|tajmahal\.gov|tickets?\.)/i

const BOOKING_KEYWORD_PATTERN = /(book|ticket|reserve|e-?ticket|online\s*booking|buy\s*ticket|pass)/i

const CURRENCY_TOKEN = '(?:₹|rs\\.?|inr|\\$|usd|€|eur|£|gbp|¥|jpy|cad|aud)'
const AMOUNT_NUM = '\\d{1,5}(?:,\\d{3})*(?:\\.\\d{1,2})?'
const PRICE_EXPR = `(?:${CURRENCY_TOKEN}\\s*${AMOUNT_NUM}|${AMOUNT_NUM}\\s*(?:inr|usd|eur|gbp|rupees|rs\\.?))`

function normalizeCurrencyText(raw) {
  if (!raw) return ''
  let s = raw.trim().replace(/\s+/g, ' ')
  if (/\b(?:inr|rs\.?|rupees)\b/i.test(s) && !/₹/.test(s)) {
    const num = s.match(/\d{1,5}(?:,\d{3})*(?:\.\d{1,2})?/)
    if (num) return `₹${num[0]}`
  }
  s = s.replace(/\brs\.?\s*/i, '₹').replace(/\binr\s*/i, '₹').replace(/\s*rupees\b/i, '')
  s = s.replace(/₹\s+/, '₹')
  return s.trim()
}

function extractNumericValue(priceStr) {
  const m = String(priceStr || '').replace(/,/g, '').match(/(\d+(?:\.\d{1,2})?)/)
  return m ? Number(m[1]) : null
}

export function isOfficialSource(url, officialHintWebsite = null) {
  if (!url || typeof url !== 'string') return false
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase()
    if (officialHintWebsite) {
      try {
        const hintHost = new URL(officialHintWebsite).hostname.replace(/^www\./, '').toLowerCase()
        if (host === hintHost || host.endsWith(`.${hintHost}`)) return true
      } catch {
        // Ignore malformed hint URL
      }
    }
    if (/\.gov(\.[a-z]{2})?$|\.nic\.in$|\.museum$/i.test(host)) return true
    if (OFFICIAL_DOMAIN_PATTERN.test(host)) return true
    return false
  } catch {
    return false
  }
}

function findPriceNearKeyword(text, keywordRegex) {
  const results = []
  // Forward match: keyword followed by price (allows one markdown table cell separator "|")
  const forwardRe = new RegExp(
    `(?:${keywordRegex.source})[^.;\\n|]{0,36}(?:\\|[^|\\n]{0,10})?(${PRICE_EXPR})`,
    'gi'
  )
  let match
  while ((match = forwardRe.exec(text)) !== null) {
    const raw = match[1]
    if (!raw) continue
    const clean = normalizeCurrencyText(raw)
    const num = extractNumericValue(clean)
    if (num == null || num === 0 || num > 25000) continue
    if (!/[₹$€£¥]|usd|eur|gbp|cad|aud/i.test(clean)) continue
    results.push(clean)
  }

  // Backward match only if forward found nothing (stays within the same clause/cell)
  if (results.length === 0) {
    const backwardRe = new RegExp(
      `(${PRICE_EXPR})[^.;\\n|]{0,22}?(?:${keywordRegex.source})`,
      'gi'
    )
    while ((match = backwardRe.exec(text)) !== null) {
      const raw = match[1]
      if (!raw) continue
      const clean = normalizeCurrencyText(raw)
      const num = extractNumericValue(clean)
      if (num == null || num === 0 || num > 25000) continue
      if (!/[₹$€£¥]|usd|eur|gbp|cad|aud/i.test(clean)) continue
      results.push(clean)
    }
  }
  return results
}

const CATEGORY_PATTERNS = {
  adult: /\b(?:adults?|indian\s*adults?|indians?|domestic\s*visitors?|general\s*entry|entry\s*fee|ticket\s*price|per\s*person)\b/i,
  child: /\b(?:children|child|kids?|students?|below\s*\d+\s*years?)\b/i,
  foreign: /\b(?:foreign(?:er|ers|\s*visitors?|\s*tourists?|\s*nationals?)?|international\s*visitors?|non-?indian|overseas)\b/i,
  senior: /\b(?:senior\s*citizens?|seniors?|elderly|65\+|60\+)\b/i,
  camera: /\b(?:still\s*camera|video\s*camera|cameras?|photography|videography)\b/i,
  other: /\b(?:audio\s*guide|parking|cloak\s*room|battery\s*car|golf\s*cart|mausoleum|light\s*(?:and|&)\s*sound)\b/i,
}

function pickBestValue(candidates) {
  if (!candidates || candidates.length === 0) return { best: null, conflict: null }

  // Prefer official sources first
  const official = candidates.filter((c) => c.isOfficial)
  const pool = official.length > 0 ? official : candidates

  const byNorm = new Map()
  for (const c of pool) {
    const num = extractNumericValue(c.value)
    if (num == null) continue
    if (!byNorm.has(num)) {
      byNorm.set(num, { value: c.value, count: 0, sources: [] })
    }
    const entry = byNorm.get(num)
    entry.count++
    if (!entry.sources.includes(c.sourceTitle)) entry.sources.push(c.sourceTitle)
  }

  const ranked = [...byNorm.entries()].sort((a, b) => b[1].count - a[1].count)
  if (ranked.length === 0) return { best: null, conflict: null }

  const best = ranked[0][1]
  let conflict = null
  if (ranked.length >= 2) {
    const values = ranked.slice(0, 3).map(([, info]) => info.value)
    conflict = {
      values,
      note: `Sources list different prices (${values.join(' vs ')}). Please confirm on the official website.`,
    }
  }

  return {
    best: {
      value: best.value,
      sourceTitle: best.sources[0],
      isOfficial: official.length > 0,
    },
    conflict,
  }
}

const SOCIAL_NOISE_HOST = /(?:instagram\.com|facebook\.com|pinterest\.|youtube\.com|tiktok\.com|twitter\.com|x\.com)/i

export function extractTicketInfoFromSources(sources, attractionName, officialWebsite = null) {
  const filtered = (Array.isArray(sources) ? sources : []).filter((s) => {
    try {
      const host = new URL(s.url).hostname.toLowerCase()
      return !SOCIAL_NOISE_HOST.test(host)
    } catch {
      return false
    }
  })

  const safeSources = (filtered.length > 0 ? filtered : Array.isArray(sources) ? sources : []).map((s) => ({
    title: s.title || s.url,
    url: s.url,
    content: s.content || '',
    isOfficial: isOfficialSource(s.url, officialWebsite),
  }))

  const byCategory = {
    adult: [],
    child: [],
    foreign: [],
    senior: [],
    camera: [],
    other: [],
  }

  let freeMentionsOfficial = 0
  let freeMentionsAny = 0

  for (const src of safeSources) {
    const text = src.content
    if (!text) continue

    if (/\b(?:free\s*entry|free\s*admission|no\s*entry\s*fee|entry\s*is\s*free|admission\s*is\s*free)\b/i.test(text)) {
      freeMentionsAny++
      if (src.isOfficial) freeMentionsOfficial++
    }

    for (const [cat, regex] of Object.entries(CATEGORY_PATTERNS)) {
      const hits = findPriceNearKeyword(text, regex)
      for (const h of hits) {
        byCategory[cat].push({
          value: h,
          isOfficial: src.isOfficial,
          sourceTitle: src.title,
          sourceUrl: src.url,
        })
      }
    }
  }

  const prices = {}
  const conflicts = []
  let foundAnyPrice = false

  for (const [cat, list] of Object.entries(byCategory)) {
    const { best, conflict } = pickBestValue(list)
    if (best) {
      prices[cat] = best
      foundAnyPrice = true
    }
    if (conflict) {
      conflicts.push({ category: cat, ...conflict })
    }
  }

  const freeEntryConfirmed =
    !foundAnyPrice && (freeMentionsOfficial >= 1 || freeMentionsAny >= 2)

  // Pick best official booking URL from real retrieved links only
  const bookingCandidate = safeSources.find(
    (s) => s.isOfficial && BOOKING_KEYWORD_PATTERN.test(`${s.url} ${s.title}`)
  )
  const officialSiteCandidate = safeSources.find((s) => s.isOfficial)

  const officialBookingUrl =
    bookingCandidate?.url || officialSiteCandidate?.url || officialWebsite || null

  const sortedSources = [...safeSources].sort((a, b) => Number(b.isOfficial) - Number(a.isOfficial))

  return {
    attraction: attractionName,
    found: foundAnyPrice || freeEntryConfirmed,
    freeEntry: freeEntryConfirmed,
    prices,
    conflicts,
    officialBookingUrl,
    sources: sortedSources.slice(0, 6).map(({ title, url, isOfficial, content }) => ({
      title,
      url,
      isOfficial,
      snippet: content.slice(0, 180),
    })),
    extractionMethod: 'rule-based',
    lastChecked: new Date().toISOString(),
  }
}

/**
 * Optional Gemini structured extraction strictly grounded on retrieved Tavily snippets.
 * Never allows inventing prices absent from the source text.
 */
export async function extractTicketInfoWithGemini(
  geminiApiKey,
  sources,
  attractionName,
  locationLabel
) {
  if (!geminiApiKey || !Array.isArray(sources) || sources.length === 0) return null

  const compactSources = sources.slice(0, 6).map((s, i) => ({
    index: i + 1,
    title: s.title,
    url: s.url,
    text: (s.content || '').slice(0, 1400),
  }))

  const prompt = `You are a strict fact-extraction assistant.
Extract ONLY entry ticket prices EXPLICITLY stated in the web search results below for "${attractionName}" (${locationLabel}).

STRICT RULES:
1. NEVER guess, invent, or use prior memory for any price.
2. If a category price is NOT explicitly stated in the provided results, return null for it.
3. Prefer official government/tourism/attraction websites over third-party sites.
4. If multiple sources disagree on a price, record the conflict.
5. Return ONLY valid JSON matching this exact schema:
{
  "freeEntry": boolean,
  "adult": { "value": string, "sourceIndex": number } | null,
  "child": { "value": string, "sourceIndex": number } | null,
  "foreign": { "value": string, "sourceIndex": number } | null,
  "senior": { "value": string, "sourceIndex": number } | null,
  "camera": { "value": string, "sourceIndex": number } | null,
  "other": { "value": string, "sourceIndex": number } | null,
  "officialBookingIndex": number | null,
  "conflicts": [{ "category": string, "values": string[], "note": string }]
}

Sources:
${JSON.stringify(compactSources, null, 2)}`

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
    geminiApiKey
  )}`

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
      },
    }),
  })

  if (!res.ok) return null
  const json = await res.json()
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text
  if (!rawText) return null

  const parsed = JSON.parse(rawText)
  const safeSources = sources.slice(0, 6).map((s) => ({
    title: s.title || s.url,
    url: s.url,
    isOfficial: isOfficialSource(s.url),
    snippet: (s.content || '').slice(0, 180),
  }))

  const prices = {}
  let foundAny = false
  for (const key of ['adult', 'child', 'foreign', 'senior', 'camera', 'other']) {
    const item = parsed?.[key]
    if (item && typeof item.value === 'string' && item.value.trim()) {
      const src = safeSources[(item.sourceIndex || 1) - 1] || safeSources[0]
      prices[key] = {
        value: item.value.trim(),
        sourceTitle: src?.title || 'Web source',
        isOfficial: Boolean(src?.isOfficial),
      }
      foundAny = true
    }
  }

  const bookingSrc =
    parsed?.officialBookingIndex != null
      ? safeSources[parsed.officialBookingIndex - 1]
      : safeSources.find((s) => s.isOfficial)

  return {
    attraction: attractionName,
    found: foundAny || Boolean(parsed?.freeEntry),
    freeEntry: Boolean(parsed?.freeEntry && !foundAny),
    prices,
    conflicts: Array.isArray(parsed?.conflicts) ? parsed.conflicts : [],
    officialBookingUrl: bookingSrc?.url || null,
    sources: safeSources.sort((a, b) => Number(b.isOfficial) - Number(a.isOfficial)),
    extractionMethod: 'gemini-grounded',
    lastChecked: new Date().toISOString(),
  }
}
