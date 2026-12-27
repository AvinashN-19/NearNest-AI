import {
  extractTicketInfoFromSources,
  extractTicketInfoWithGemini,
  isOfficialSource,
} from './priceExtractor.js'

const PLACEHOLDER_KEY_PATTERNS = [
  /^MY_NEW_TAVILY_KEY$/i,
  /^your_/i,
  /^<.*>$/,
  /^replace_/i,
  /^tvly-your/i,
]

export function isConfiguredKey(value) {
  if (!value || typeof value !== 'string') return false
  const trimmed = value.trim()
  if (trimmed.length < 8) return false
  return !PLACEHOLDER_KEY_PATTERNS.some((re) => re.test(trimmed))
}

function getEnvKeys() {
  return {
    tavilyKey: (process.env.TAVILY_API_KEY || '').trim(),
    geminiKey: (process.env.GEMINI_API_KEY || '').trim(),
  }
}

export function getHealthPayload() {
  const { tavilyKey, geminiKey } = getEnvKeys()
  return {
    ok: true,
    tavilyConfigured: isConfiguredKey(tavilyKey),
    geminiConfigured: isConfiguredKey(geminiKey),
  }
}

// In-memory 24h cache & per-IP rate limiter (persists while local server or warm serverless instance stays alive)
const cache = new Map()
const CACHE_TTL_MS = 24 * 60 * 60 * 1000

const rateBuckets = new Map()
const RATE_LIMIT_MAX = 20
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000

function isRateLimited(ip) {
  const now = Date.now()
  const recent = (rateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS)
  if (recent.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, recent)
    return true
  }
  recent.push(now)
  rateBuckets.set(ip, recent)
  return false
}

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

async function runTavilySearch(tavilyKey, query, { searchDepth = 'advanced', maxResults = 8 } = {}) {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tavilyKey}`,
    },
    body: JSON.stringify({
      query,
      topic: 'general',
      search_depth: searchDepth,
      max_results: maxResults,
      include_answer: false,
    }),
    signal: AbortSignal.timeout(20000),
  })

  if (res.status === 401 || res.status === 403) {
    const err = new Error(
      `Your TAVILY_API_KEY was rejected by Tavily (HTTP ${res.status}). Check the key in your environment variables (.env locally or Vercel Project Settings) and redeploy/restart.`
    )
    err.status = 502
    throw err
  }

  if (res.status === 429 || res.status === 432) {
    const err = new Error(
      `Tavily search quota or rate limit reached (HTTP ${res.status}). Please wait a moment or check your usage at app.tavily.com.`
    )
    err.status = 429
    throw err
  }

  if (!res.ok) {
    const err = new Error(`Tavily search failed (HTTP ${res.status}). Please try again shortly.`)
    err.status = 502
    throw err
  }

  const data = await res.json()
  return Array.isArray(data?.results) ? data.results : []
}

/**
 * Shared handler core used by both:
 * - Local Node.js server (`server/index.js`)
 * - Vercel Serverless Function (`api/tickets/search.js`)
 * Returns `{ status, payload }`.
 */
export async function performTicketSearch(body, { ip = 'local' } = {}) {
  const { tavilyKey, geminiKey } = getEnvKeys()

  if (!isConfiguredKey(tavilyKey)) {
    return {
      status: 503,
      payload: {
        configured: false,
        error:
          'Live web search is not configured yet. Add TAVILY_API_KEY in your local .env file (or Vercel Project Settings -> Environment Variables) and restart/redeploy.',
        setupUrl: 'https://app.tavily.com/',
      },
    }
  }

  const safeBody = body && typeof body === 'object' ? body : {}
  const name = String(safeBody.name || '').trim()
  const city = String(safeBody.city || '').trim()
  const state = String(safeBody.state || '').trim()
  const country = String(safeBody.country || '').trim()
  const officialWebsite = safeBody.officialWebsite ? String(safeBody.officialWebsite).trim() : null
  const forceRefresh = Boolean(safeBody.forceRefresh)

  if (name.length < 2) {
    return { status: 400, payload: { error: 'Attraction name is required.' } }
  }

  const locationLabel = [city, state, country].filter(Boolean).join(', ')
  const cacheKey = `${name}|${locationLabel}`.toLowerCase()

  if (!forceRefresh) {
    const hit = cache.get(cacheKey)
    if (hit && Date.now() - hit.timestamp < CACHE_TTL_MS) {
      return { status: 200, payload: { ...hit.data, cached: true } }
    }
  }

  if (isRateLimited(ip)) {
    return {
      status: 429,
      payload: {
        error: 'Too many ticket searches in a short time. Please wait a few minutes and try again.',
      },
    }
  }

  try {
    const year = new Date().getFullYear()
    const mainQuery = `${name} ${city} ${state} ${country} entry fee ticket price adult child foreign camera official booking ${year}`
      .replace(/\s+/g, ' ')
      .trim()

    let results = await runTavilySearch(tavilyKey, mainQuery, {
      searchDepth: 'advanced',
      maxResults: 8,
    })

    // If no official/government domain appeared in top results, run one lightweight follow-up search
    const hasOfficial = results.some((r) => isOfficialSource(r?.url, officialWebsite))
    if (!hasOfficial) {
      try {
        const officialQuery = `${name} ${city} official ticket booking website`
          .replace(/\s+/g, ' ')
          .trim()
        const extra = await runTavilySearch(tavilyKey, officialQuery, {
          searchDepth: 'basic',
          maxResults: 5,
        })
        const seen = new Set(results.map((r) => r?.url))
        for (const item of extra) {
          if (item?.url && !seen.has(item.url)) {
            seen.add(item.url)
            results.push(item)
          }
        }
      } catch {
        // Keep primary search results if follow-up fails
      }
    }

    let extracted = null
    if (isConfiguredKey(geminiKey) && results.length > 0) {
      try {
        extracted = await extractTicketInfoWithGemini(geminiKey, results, name, locationLabel)
      } catch {
        extracted = null
      }
    }

    if (!extracted) {
      extracted = extractTicketInfoFromSources(results, name, officialWebsite)
    }

    const payload = {
      configured: true,
      cached: false,
      query: mainQuery,
      ...extracted,
    }

    if (payload.found || payload.sources.length > 0) {
      cache.set(cacheKey, { timestamp: Date.now(), data: payload })
    }

    return { status: 200, payload }
  } catch (err) {
    const status = err?.status === 429 ? 429 : 502
    return {
      status,
      payload: {
        configured: true,
        error: err?.message || 'Live ticket search failed. Please try again shortly.',
      },
    }
  }
}
