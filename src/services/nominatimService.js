import { getCached, setCached } from './storage'
import { roundCoord } from '../utils/geo'

const GEOCODE_ENDPOINT = '/api/osm/geocode'
const GEOCODE_TIMEOUT_MS = 14000
let lastRequestAt = 0
const MIN_INTERVAL_MS = 500

async function waitForRateLimit() {
  const elapsed = Date.now() - lastRequestAt
  if (elapsed < MIN_INTERVAL_MS) {
    await new Promise((resolve) => setTimeout(resolve, MIN_INTERVAL_MS - elapsed))
  }
  lastRequestAt = Date.now()
}

/**
 * Searches locations via NearNest AI's server-side proxy (/api/osm/geocode),
 * which sends a compliant User-Agent to Nominatim and automatically falls back
 * to Photon (photon.komoot.io) when Nominatim rate-limits or rejects.
 */
export async function searchLocations(query, signal) {
  const trimmed = (query || '').trim()
  if (trimmed.length < 2) return []

  const cacheKey = `nom_search_${trimmed.toLowerCase()}`
  const cached = getCached(cacheKey, 24 * 60 * 60 * 1000)
  if (cached) return cached

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('You appear to be offline. Connect to the internet to search new locations.')
  }

  await waitForRateLimit()

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS)
  const onExternalAbort = () => controller.abort()
  signal?.addEventListener('abort', onExternalAbort, { once: true })

  try {
    const params = new URLSearchParams({ q: trimmed })
    const res = await fetch(`${GEOCODE_ENDPOINT}?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })

    let data = null
    try {
      data = await res.json()
    } catch {
      data = null
    }

    if (!res.ok) {
      throw new Error(data?.error || `Location search failed (${res.status}). Please try again shortly.`)
    }

    const results = Array.isArray(data?.results) ? data.results : []
    setCached(cacheKey, results)
    return results
  } catch (err) {
    if (signal?.aborted) throw err
    if (err?.name === 'AbortError') {
      throw new Error('Location search timed out. Please try again.')
    }
    throw err
  } finally {
    clearTimeout(timeoutId)
    signal?.removeEventListener('abort', onExternalAbort)
  }
}

export async function reverseGeocode(lat, lon, signal) {
  const cacheKey = `nom_rev_${roundCoord(lat, 3)}_${roundCoord(lon, 3)}`
  const cached = getCached(cacheKey, 60 * 60 * 1000)
  if (cached) return cached

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Offline — cannot resolve street address right now.')
  }

  await waitForRateLimit()

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS)
  const onExternalAbort = () => controller.abort()
  signal?.addEventListener('abort', onExternalAbort, { once: true })

  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lon),
    })
    const res = await fetch(`${GEOCODE_ENDPOINT}?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })

    let data = null
    try {
      data = await res.json()
    } catch {
      data = null
    }

    if (!res.ok || !data?.result) {
      throw new Error(data?.error || 'Could not resolve address for these coordinates.')
    }

    setCached(cacheKey, data.result)
    return data.result
  } catch (err) {
    if (signal?.aborted) throw err
    if (err?.name === 'AbortError') {
      throw new Error('Address lookup timed out. Please try again.')
    }
    throw err
  } finally {
    clearTimeout(timeoutId)
    signal?.removeEventListener('abort', onExternalAbort)
  }
}
