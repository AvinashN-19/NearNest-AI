import { getCached, setCached } from './storage'
import { hasValidCoords, haversineDistanceKm, roundCoord } from '../utils/geo'

const ROUTE_TTL_MS = 60 * 60 * 1000 // 1 hour
const OSRM_TIMEOUT_MS = 9000

function getOsrmProfile(travelMode) {
  if (travelMode === 'walking') return 'foot'
  if (travelMode === 'bicycling') return 'bike'
  return 'driving'
}

/**
 * Estimates leg duration conservatively when OSRM is unavailable (clearly flagged as approx).
 */
export function estimateFallbackLeg(from, to, travelMode = 'driving') {
  const straightKm = haversineDistanceKm(from.lat, from.lon, to.lat, to.lon) ?? 1
  const roadKm = Math.max(0.2, straightKm * 1.28)
  const speedsKmh = {
    driving: 28,
    'two-wheeler': 26,
    transit: 20,
    bicycling: 13,
    walking: 4.5,
  }
  const speed = speedsKmh[travelMode] || 25
  const minutes = Math.max(3, Math.round((roadKm / speed) * 60))
  return {
    distanceKm: Number(roadKm.toFixed(2)),
    durationMin: minutes,
    isEstimate: true,
  }
}

/**
 * Fetches a real road route polyline and leg times from the free OSRM public server.
 * Falls back transparently to straight-line estimates if OSRM is unavailable or offline.
 */
export async function fetchDayRoute(stops, travelMode = 'driving') {
  const validStops = (Array.isArray(stops) ? stops : []).filter(hasValidCoords)
  if (validStops.length < 2) {
    return {
      coordinates: validStops.map((s) => [Number(s.lat), Number(s.lon)]),
      legs: [],
      totalDistanceKm: 0,
      totalDurationMin: 0,
      source: 'none',
    }
  }

  const profile = getOsrmProfile(travelMode)
  const coordKey = validStops.map((s) => `${roundCoord(s.lat, 3)},${roundCoord(s.lon, 3)}`).join(';')
  const cacheKey = `osrm_${profile}_${coordKey}`

  const cached = getCached(cacheKey, ROUTE_TTL_MS)
  if (cached) return cached

  const coordsParam = validStops.map((s) => `${Number(s.lon)},${Number(s.lat)}`).join(';')
  const url = `https://router.project-osrm.org/route/v1/${profile}/${coordsParam}?overview=full&geometries=geojson&steps=false`

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS)

  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) throw new Error(`OSRM status ${res.status}`)
    const data = await res.json()
    const route = data?.routes?.[0]
    if (!route) throw new Error('No OSRM route returned')

    const coordinates = (route.geometry?.coordinates || []).map(([lon, lat]) => [lat, lon])
    const legs = (route.legs || []).map((leg) => {
      const distKm = Number(((leg.distance || 0) / 1000).toFixed(2))
      // Adjust OSRM driving duration slightly for transit/two-wheeler honesty
      let durMin = Math.max(2, Math.round((leg.duration || 0) / 60))
      if (travelMode === 'transit') durMin = Math.round(durMin * 1.4)
      return {
        distanceKm: distKm,
        durationMin: durMin,
        isEstimate: travelMode === 'transit',
      }
    })

    const totalDistanceKm = Number(
      legs.reduce((sum, l) => sum + l.distanceKm, 0).toFixed(2)
    )
    const totalDurationMin = legs.reduce((sum, l) => sum + l.durationMin, 0)

    const result = {
      coordinates,
      legs,
      totalDistanceKm,
      totalDurationMin,
      source: 'osrm',
    }
    setCached(cacheKey, result)
    return result
  } catch {
    // Graceful honest fallback
    const legs = []
    for (let i = 1; i < validStops.length; i++) {
      legs.push(estimateFallbackLeg(validStops[i - 1], validStops[i], travelMode))
    }
    const result = {
      coordinates: validStops.map((s) => [Number(s.lat), Number(s.lon)]),
      legs,
      totalDistanceKm: Number(legs.reduce((s, l) => s + l.distanceKm, 0).toFixed(2)),
      totalDurationMin: legs.reduce((s, l) => s + l.durationMin, 0),
      source: 'estimate',
    }
    return result
  } finally {
    clearTimeout(timeout)
  }
}
