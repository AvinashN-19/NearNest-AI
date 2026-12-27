import { CORS_HEADERS } from './ticketCore.js'

export { CORS_HEADERS }

// Note: overpass-api.de WAF returns HTTP 406 for User-Agents containing "vercel.app"
const OSM_USER_AGENT =
  (process.env.OSM_USER_AGENT || '').trim() ||
  'NearNestAI/1.0 (https://github.com/AvinashN-19/NearNest-AI)'

const DEFAULT_ALLOWED_ORIGINS = [
  'https://nearnest-ai-khaki.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]

function getAllowedOrigins() {
  const extra = (process.env.OSM_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra])
}

/**
 * Returns CORS headers restricted to the production Vercel origin and local dev origins.
 */
export function getOsmCorsHeaders(req) {
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  }
  const origin = req?.headers?.origin
  if (typeof origin === 'string' && getAllowedOrigins().has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
  }
  return headers
}

/**
 * Extracts client IP safely behind Vercel edge proxy or local Node server.
 */
export function getClientIp(req) {
  const vercelFwd = req?.headers?.['x-vercel-forwarded-for']
  if (typeof vercelFwd === 'string' && vercelFwd.trim()) {
    return vercelFwd.split(',')[0].trim()
  }
  const fwd = req?.headers?.['x-forwarded-for']
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim()
  }
  return req?.socket?.remoteAddress || 'unknown'
}

const OVERPASS_ENDPOINTS = [
  { name: 'overpass-api.de', url: 'https://overpass-api.de/api/interpreter' },
  { name: 'lz4.overpass-api.de', url: 'https://lz4.overpass-api.de/api/interpreter' },
  { name: 'overpass.kumi.systems', url: 'https://overpass.kumi.systems/api/interpreter' },
  { name: 'overpass.private.coffee', url: 'https://overpass.private.coffee/api/interpreter' },
]

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org'
const PHOTON_BASE = 'https://photon.komoot.io'

const MAX_QUERY_LENGTH = 4000
const MAX_AROUND_RADIUS_METERS = 25000 // Matches overpassService.js max radius (25 km)
const MAX_QUERY_TIMEOUT_SEC = 25
const MAX_OUT_LIMIT = 500
const OVERPASS_PER_MIRROR_TIMEOUT_MS = 9000
const OVERPASS_TOTAL_BUDGET_MS = 24000 // Stays safely under Vercel maxDuration: 30s
const GEOCODE_TIMEOUT_MS = 6000

const OVERPASS_CACHE_TTL_MS = 10 * 60 * 1000 // 10 min
const GEOCODE_CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour

const overpassCache = new Map()
const geocodeCache = new Map()

// Simple per-IP sliding-window rate limiter (60 req / 5 min) with bounded cleanup
const rateBuckets = new Map()
const RATE_LIMIT_MAX = 60
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000
const RATE_LIMIT_MAX_IPS = 500

function pruneRateBuckets(now) {
  for (const [key, timestamps] of rateBuckets.entries()) {
    const active = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS)
    if (active.length === 0) {
      rateBuckets.delete(key)
    } else if (active.length !== timestamps.length) {
      rateBuckets.set(key, active)
    }
  }
  while (rateBuckets.size > RATE_LIMIT_MAX_IPS) {
    const oldestKey = rateBuckets.keys().next().value
    if (oldestKey === undefined) break
    rateBuckets.delete(oldestKey)
  }
}

function isRateLimited(ip) {
  const now = Date.now()
  if (rateBuckets.size > 100) {
    pruneRateBuckets(now)
  }
  const recent = (rateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS)
  if (recent.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, recent)
    return true
  }
  recent.push(now)
  rateBuckets.set(ip, recent)
  if (rateBuckets.size > RATE_LIMIT_MAX_IPS) {
    pruneRateBuckets(now)
  }
  return false
}

function getCache(map, key, ttlMs) {
  const hit = map.get(key)
  if (!hit) return null
  if (Date.now() - hit.timestamp > ttlMs) {
    map.delete(key)
    return null
  }
  return hit.data
}

function setCache(map, key, data, maxEntries = 200) {
  if (map.size >= maxEntries) {
    const oldestKey = map.keys().next().value
    if (oldestKey !== undefined) map.delete(oldestKey)
  }
  map.set(key, { timestamp: Date.now(), data })
}

/**
 * Validates that an incoming Overpass QL query is strictly read-only,
 * bounded in size, radius, timeout, and output count.
 */
export function validateOverpassQuery(rawQuery) {
  if (typeof rawQuery !== 'string') {
    return { ok: false, error: 'Overpass query must be a string.' }
  }
  const query = rawQuery.trim()
  if (query.length < 15 || query.length > MAX_QUERY_LENGTH) {
    return { ok: false, error: 'Overpass query length is out of allowed bounds.' }
  }
  if (!/\[out:json\]/i.test(query)) {
    return { ok: false, error: 'Only [out:json] read-only Overpass queries are allowed.' }
  }
  if (!/\bout\b[^;]*;\s*$/i.test(query)) {
    return { ok: false, error: 'Query must end with a valid Overpass out statement.' }
  }
  if (/https?:\/\//i.test(query)) {
    return { ok: false, error: 'External URLs are not permitted inside queries.' }
  }

  // Enforce upper limit on [timeout:N]
  const timeoutMatches = [...query.matchAll(/\[timeout\s*:\s*(-?\d+(?:\.\d+)?)\]/gi)]
  for (const m of timeoutMatches) {
    const val = Number(m[1])
    if (!Number.isFinite(val) || val <= 0 || val > MAX_QUERY_TIMEOUT_SEC) {
      return {
        ok: false,
        error: `Query timeout must be between 1 and ${MAX_QUERY_TIMEOUT_SEC} seconds.`,
      }
    }
  }

  // Enforce upper limit on around:RADIUS filters
  const aroundMatches = [...query.matchAll(/around\s*:\s*(-?\d+(?:\.\d+)?)/gi)]
  for (const m of aroundMatches) {
    const radius = Number(m[1])
    if (!Number.isFinite(radius) || radius <= 0 || radius > MAX_AROUND_RADIUS_METERS) {
      return {
        ok: false,
        error: `Search radius must be between 1 and ${MAX_AROUND_RADIUS_METERS} metres.`,
      }
    }
  }

  // Enforce upper limit on numeric `out ... LIMIT;` count when specified
  const outMatch = query.match(/\bout\b[^;]*?\s+(\d+)\s*;\s*$/i)
  if (outMatch) {
    const limit = Number(outMatch[1])
    if (!Number.isFinite(limit) || limit <= 0 || limit > MAX_OUT_LIMIT) {
      return {
        ok: false,
        error: `Query output limit must be between 1 and ${MAX_OUT_LIMIT}.`,
      }
    }
  }

  return { ok: true, query }
}

/**
 * Shared server-side Overpass proxy handler (used by Vercel & local server).
 * Sends a compliant User-Agent header, enforces bounded timeouts, caches results,
 * and reports real mirror errors instead of hiding 406/429 behind "timed out".
 */
export async function performOverpassProxy(body, { ip = 'local' } = {}) {
  const safeBody = body && typeof body === 'object' ? body : {}
  const check = validateOverpassQuery(safeBody.query)
  if (!check.ok) {
    return { status: 400, payload: { error: check.error } }
  }

  const query = check.query
  const cacheKey = query.replace(/\s+/g, ' ').trim()

  if (!safeBody.forceRefresh) {
    const cached = getCache(overpassCache, cacheKey, OVERPASS_CACHE_TTL_MS)
    if (cached) {
      return { status: 200, payload: { ...cached, cached: true } }
    }
  }

  if (isRateLimited(ip)) {
    return {
      status: 429,
      payload: {
        error: 'Too many OpenStreetMap requests from your network. Please wait a moment and try again.',
      },
    }
  }

  const startedAt = Date.now()
  const encoded = encodeURIComponent(query)
  const useGet = encoded.length < 1800
  const failures = []

  for (const mirror of OVERPASS_ENDPOINTS) {
    const remainingBudgetMs = OVERPASS_TOTAL_BUDGET_MS - (Date.now() - startedAt)
    if (remainingBudgetMs < 1500) {
      failures.push(`${mirror.name}: skipped (total timeout budget reached)`)
      break
    }

    const timeoutMs = Math.min(OVERPASS_PER_MIRROR_TIMEOUT_MS, remainingBudgetMs)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)

    try {
      // Do NOT send Accept: application/json — overpass-api.de nginx returns HTTP 406
      const res = useGet
        ? await fetch(`${mirror.url}?data=${encoded}`, {
            method: 'GET',
            headers: {
              'User-Agent': OSM_USER_AGENT,
            },
            signal: controller.signal,
          })
        : await fetch(mirror.url, {
            method: 'POST',
            headers: {
              'User-Agent': OSM_USER_AGENT,
              'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
            },
            body: `data=${encoded}`,
            signal: controller.signal,
          })

      if (!res.ok) {
        failures.push(`${mirror.name}: HTTP ${res.status}`)
        continue
      }

      const rawText = await res.text()
      let json
      try {
        json = JSON.parse(rawText)
      } catch {
        failures.push(`${mirror.name}: invalid JSON response`)
        continue
      }

      if (json && Array.isArray(json.elements)) {
        const result = {
          elements: json.elements,
          source: mirror.name,
          cached: false,
        }
        if (json.elements.length > 0) {
          setCache(overpassCache, cacheKey, result)
        }
        return { status: 200, payload: result }
      }

      failures.push(`${mirror.name}: missing elements array`)
    } catch (err) {
      failures.push(
        err?.name === 'AbortError'
          ? `${mirror.name}: timed out after ${Math.round(timeoutMs / 1000)}s`
          : `${mirror.name}: ${err?.message || 'network error'}`
      )
    } finally {
      clearTimeout(timer)
    }
  }

  const allTimedOut = failures.length > 0 && failures.every((f) => f.includes('timed out') || f.includes('budget'))
  return {
    status: allTimedOut ? 504 : 502,
    payload: {
      error: allTimedOut
        ? 'OpenStreetMap servers timed out. Please try again or use a smaller radius.'
        : `OpenStreetMap servers are temporarily unavailable (${failures.join('; ')}). Please try again shortly.`,
      details: failures,
    },
  }
}

// ===== Geocoding (Nominatim + automatic Photon fallback) =====

function normalizeNominatimSearchItem(item) {
  const addr = item.address || {}
  const shortName =
    item.name ||
    addr.city ||
    addr.town ||
    addr.village ||
    addr.county ||
    String(item.display_name || '').split(',')[0]
  const subParts = [addr.state || addr.region, addr.country].filter(Boolean)
  return {
    id: `${item.osm_type || 'p'}_${item.osm_id || item.place_id}`,
    name: shortName,
    subtitle: subParts.join(', ') || item.display_name || shortName,
    displayName: item.display_name || shortName,
    city: addr.city || addr.town || addr.village || addr.state_district || addr.county || shortName,
    state: addr.state || addr.region || '',
    country: addr.country || '',
    lat: parseFloat(item.lat),
    lon: parseFloat(item.lon),
    type: item.type || 'place',
  }
}

function normalizePhotonFeature(feature) {
  const props = feature?.properties || {}
  const coords = feature?.geometry?.coordinates || []
  const lon = Number(coords[0])
  const lat = Number(coords[1])
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null

  const shortName =
    props.name || props.city || props.town || props.village || props.county || props.state || 'Location'
  const city = props.city || props.town || props.village || props.county || shortName
  const state = props.state || ''
  const country = props.country || ''
  const displayParts = [shortName, city !== shortName ? city : '', state, country].filter(Boolean)
  const subParts = [state, country].filter(Boolean)

  return {
    id: `${props.osm_type || 'ph'}_${props.osm_id || `${lat}_${lon}`}`,
    name: shortName,
    subtitle: subParts.join(', ') || displayParts.join(', '),
    displayName: displayParts.join(', '),
    city,
    state,
    country,
    lat,
    lon,
    type: props.osm_value || props.type || 'place',
  }
}

async function fetchJsonWithTimeout(url, timeoutMs = GEOCODE_TIMEOUT_MS) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': OSM_USER_AGENT,
        Accept: 'application/json',
        'Accept-Language': 'en',
      },
      signal: controller.signal,
    })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`)
    }
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

export async function performGeocodeSearch(rawQuery, { ip = 'local' } = {}) {
  const query = String(rawQuery || '').trim()
  if (query.length < 2) {
    return { status: 200, payload: { results: [], source: 'none' } }
  }
  if (query.length > 160) {
    return { status: 400, payload: { error: 'Search query is too long.' } }
  }

  const cacheKey = `s:${query.toLowerCase()}`
  const cached = getCache(geocodeCache, cacheKey, GEOCODE_CACHE_TTL_MS)
  if (cached) {
    return { status: 200, payload: { ...cached, cached: true } }
  }

  if (isRateLimited(ip)) {
    return {
      status: 429,
      payload: { error: 'Too many location searches. Please wait a moment and try again.' },
    }
  }

  const failures = []

  // Primary: Nominatim (with compliant User-Agent)
  try {
    const params = new URLSearchParams({
      q: query,
      format: 'jsonv2',
      addressdetails: '1',
      limit: '6',
      'accept-language': 'en',
    })
    const data = await fetchJsonWithTimeout(`${NOMINATIM_BASE}/search?${params.toString()}`)
    if (Array.isArray(data)) {
      const results = data
        .map(normalizeNominatimSearchItem)
        .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lon))
      const payload = { results, source: 'nominatim', cached: false }
      setCache(geocodeCache, cacheKey, payload)
      return { status: 200, payload }
    }
    failures.push('nominatim: invalid format')
  } catch (err) {
    failures.push(`nominatim: ${err?.name === 'AbortError' ? 'timeout' : err?.message}`)
  }

  // Fallback: Photon (free OSM-based geocoder)
  try {
    const params = new URLSearchParams({
      q: query,
      limit: '6',
      lang: 'en',
    })
    const data = await fetchJsonWithTimeout(`${PHOTON_BASE}/api/?${params.toString()}`)
    const features = Array.isArray(data?.features) ? data.features : []
    const results = features.map(normalizePhotonFeature).filter(Boolean)
    const payload = { results, source: 'photon', cached: false }
    setCache(geocodeCache, cacheKey, payload)
    return { status: 200, payload }
  } catch (err) {
    failures.push(`photon: ${err?.name === 'AbortError' ? 'timeout' : err?.message}`)
  }

  return {
    status: 502,
    payload: {
      error: `Location search service is temporarily unavailable (${failures.join('; ')}). Please try again shortly.`,
      details: failures,
    },
  }
}

export async function performGeocodeReverse(rawLat, rawLon, { ip = 'local' } = {}) {
  const lat = Number(rawLat)
  const lon = Number(rawLon)
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return { status: 400, payload: { error: 'Valid latitude and longitude are required.' } }
  }

  const cacheKey = `r:${lat.toFixed(3)}_${lon.toFixed(3)}`
  const cached = getCache(geocodeCache, cacheKey, GEOCODE_CACHE_TTL_MS)
  if (cached) {
    return { status: 200, payload: { ...cached, cached: true } }
  }

  if (isRateLimited(ip)) {
    return {
      status: 429,
      payload: { error: 'Too many reverse geocoding requests. Please wait a moment.' },
    }
  }

  const failures = []

  // Primary: Nominatim reverse
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lon),
      format: 'jsonv2',
      addressdetails: '1',
      zoom: '14',
      'accept-language': 'en',
    })
    const data = await fetchJsonWithTimeout(`${NOMINATIM_BASE}/reverse?${params.toString()}`)
    const addr = data?.address || {}
    const locality =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.suburb ||
      addr.neighbourhood ||
      addr.county ||
      addr.state ||
      'Current Location'
    const region = [addr.state, addr.country].filter(Boolean).join(', ')
    const result = {
      name: locality,
      subtitle: region || data?.display_name || `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
      displayName: data?.display_name || locality,
      city: addr.city || addr.town || addr.village || addr.state_district || addr.county || locality,
      state: addr.state || addr.region || '',
      country: addr.country || '',
      lat,
      lon,
    }
    const payload = { result, source: 'nominatim', cached: false }
    setCache(geocodeCache, cacheKey, payload)
    return { status: 200, payload }
  } catch (err) {
    failures.push(`nominatim: ${err?.name === 'AbortError' ? 'timeout' : err?.message}`)
  }

  // Fallback: Photon reverse
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lon),
      lang: 'en',
    })
    const data = await fetchJsonWithTimeout(`${PHOTON_BASE}/reverse?${params.toString()}`)
    const first = Array.isArray(data?.features) ? normalizePhotonFeature(data.features[0]) : null
    if (first) {
      const result = {
        name: first.name,
        subtitle: first.subtitle,
        displayName: first.displayName,
        city: first.city,
        state: first.state,
        country: first.country,
        lat,
        lon,
      }
      const payload = { result, source: 'photon', cached: false }
      setCache(geocodeCache, cacheKey, payload)
      return { status: 200, payload }
    }
    failures.push('photon: no reverse result')
  } catch (err) {
    failures.push(`photon: ${err?.name === 'AbortError' ? 'timeout' : err?.message}`)
  }

  return {
    status: 502,
    payload: {
      error: `Could not resolve address for these coordinates (${failures.join('; ')}).`,
      details: failures,
    },
  }
}
