import { getCached, setCached } from './storage'
import { roundCoord } from '../utils/geo'

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org'
let lastRequestAt = 0
const MIN_INTERVAL_MS = 1100 // Respect Nominatim 1 req/sec public usage policy

async function waitForRateLimit() {
  const elapsed = Date.now() - lastRequestAt
  if (elapsed < MIN_INTERVAL_MS) {
    await new Promise((resolve) => setTimeout(resolve, MIN_INTERVAL_MS - elapsed))
  }
  lastRequestAt = Date.now()
}

export async function searchLocations(query, signal) {
  const trimmed = (query || '').trim()
  if (trimmed.length < 2) return []

  const cacheKey = `nom_search_${trimmed.toLowerCase()}`
  const cached = getCached(cacheKey, 24 * 60 * 60 * 1000)
  if (cached) return cached

  await waitForRateLimit()

  const params = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
    'accept-language': 'en',
  })

  const res = await fetch(`${NOMINATIM_BASE}/search?${params.toString()}`, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  })

  if (!res.ok) {
    throw new Error(`Location search failed (${res.status}). Please try again shortly.`)
  }

  const data = await res.json()
  const results = (Array.isArray(data) ? data : []).map((item) => {
    const addr = item.address || {}
    const shortName =
      item.name ||
      addr.city ||
      addr.town ||
      addr.village ||
      addr.county ||
      item.display_name.split(',')[0]
    const subParts = [addr.state || addr.region, addr.country].filter(Boolean)
    return {
      id: `${item.osm_type || 'p'}_${item.osm_id || item.place_id}`,
      name: shortName,
      subtitle: subParts.join(', ') || item.display_name,
      displayName: item.display_name,
      city: addr.city || addr.town || addr.village || addr.state_district || addr.county || shortName,
      state: addr.state || addr.region || '',
      country: addr.country || '',
      lat: parseFloat(item.lat),
      lon: parseFloat(item.lon),
      type: item.type,
    }
  })

  setCached(cacheKey, results)
  return results
}

export async function reverseGeocode(lat, lon, signal) {
  const cacheKey = `nom_rev_${roundCoord(lat, 3)}_${roundCoord(lon, 3)}`
  const cached = getCached(cacheKey, 60 * 60 * 1000)
  if (cached) return cached

  await waitForRateLimit()

  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    format: 'jsonv2',
    addressdetails: '1',
    zoom: '14',
    'accept-language': 'en',
  })

  const res = await fetch(`${NOMINATIM_BASE}/reverse?${params.toString()}`, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  })

  if (!res.ok) {
    throw new Error('Could not resolve address for these coordinates.')
  }

  const data = await res.json()
  const addr = data.address || {}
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
    subtitle: region || data.display_name || `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
    displayName: data.display_name || locality,
    city: addr.city || addr.town || addr.village || addr.state_district || addr.county || locality,
    state: addr.state || addr.region || '',
    country: addr.country || '',
    lat,
    lon,
  }

  setCached(cacheKey, result)
  return result
}
