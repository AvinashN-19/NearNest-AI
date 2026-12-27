import { getCached, setCached } from './storage'

const CLIENT_CACHE_TTL_MS = 24 * 60 * 60 * 1000 // 24 hours

function makeCacheKey(place, locationContext) {
  const city = place?.tags?.city || locationContext?.city || locationContext?.name || ''
  const state = place?.tags?.state || locationContext?.state || ''
  return `live_ticket_${place?.name || ''}_${city}_${state}`.toLowerCase()
}

export function getCachedTicketResult(place, locationContext) {
  if (!place?.name) return null
  return getCached(makeCacheKey(place, locationContext), CLIENT_CACHE_TTL_MS)
}

/**
 * Calls the secure backend `/api/tickets/search` endpoint (Tavily + optional Gemini).
 * API keys stay strictly on the server — NEVER in browser JavaScript.
 */
export async function searchLiveTicketPrice(
  place,
  { locationContext = null, officialWebsite = null, forceRefresh = false } = {}
) {
  const cacheKey = makeCacheKey(place, locationContext)
  if (!forceRefresh) {
    const cached = getCached(cacheKey, CLIENT_CACHE_TTL_MS)
    if (cached) return { ...cached, cached: true }
  }

  const city = place?.tags?.city || locationContext?.city || locationContext?.name || ''
  const state = place?.tags?.state || locationContext?.state || ''
  const country = place?.tags?.country || locationContext?.country || ''

  let res
  try {
    res = await fetch('/api/tickets/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: place?.name || '',
        city,
        state,
        country,
        officialWebsite: officialWebsite || place?.website || null,
        forceRefresh,
      }),
    })
  } catch {
    return {
      ok: false,
      offlineBackend: true,
      configured: true,
      error:
        'Live ticket search backend is not reachable. Start it with "npm run server" (or "npm run dev:full") and try again.',
    }
  }

  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }

  if (res.status === 503 && data?.configured === false) {
    return {
      ok: false,
      configured: false,
      setupUrl: data.setupUrl || 'https://app.tavily.com/',
      error:
        data.error ||
        'Live web search requires a free TAVILY_API_KEY in your .env file on the backend server.',
    }
  }

  if (!res.ok) {
    return {
      ok: false,
      configured: true,
      error: data?.error || `Ticket search failed (status ${res.status}). Please try again.`,
    }
  }

  const result = { ok: true, ...data }
  if (data?.found || (Array.isArray(data?.sources) && data.sources.length > 0)) {
    setCached(cacheKey, result)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('nearnest:ticket-updated'))
    }
  }
  return result
}
