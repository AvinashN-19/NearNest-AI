import { haversineDistanceKm } from './geo.js'

const CARDINALS = [
  'North',
  'North-East',
  'East',
  'South-East',
  'South',
  'South-West',
  'West',
  'North-West',
]

/**
 * Calculates initial forward compass bearing (0°–360°) from point A to point B.
 * 0° = North, 90° = East, 180° = South, 270° = West.
 * Note: This is the target bearing — distinct from the phone's own compass heading.
 */
export function calculateBearingDeg(lat1, lon1, lat2, lon2) {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2)
  ) {
    return null
  }
  const toRad = (d) => (d * Math.PI) / 180
  const toDeg = (r) => (r * 180) / Math.PI

  const φ1 = toRad(lat1)
  const φ2 = toRad(lat2)
  const Δλ = toRad(lon2 - lon1)

  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  const θ = Math.atan2(y, x)
  return (toDeg(θ) + 360) % 360
}

export function bearingToCardinal(deg) {
  if (!Number.isFinite(deg)) return 'Unknown'
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8
  return CARDINALS[idx]
}

export function formatDistanceReturn(km) {
  if (!Number.isFinite(km)) return 'Unknown'
  if (km < 1) {
    const metres = Math.max(0, Math.round(km * 1000))
    return `${metres} ${metres === 1 ? 'metre' : 'metres'}`
  }
  if (km < 10) return `${km.toFixed(2)} km`
  return `${km.toFixed(1)} km`
}

export function computePathDistanceKm(points) {
  if (!Array.isArray(points) || points.length < 2) return 0
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const d = haversineDistanceKm(points[i - 1].lat, points[i - 1].lon, points[i].lat, points[i].lon)
    if (Number.isFinite(d)) total += d
  }
  return total
}

/**
 * Reverses the recorded breadcrumb trail and determines the next waypoint
 * the traveller should head toward on the way back to the starting point.
 */
export function getNextRetraceWaypoint(trail, currentCoords, reachedThresholdKm = 0.03) {
  if (!Array.isArray(trail) || trail.length === 0) {
    return {
      reversedTrail: [],
      nextWaypoint: null,
      nextIndex: -1,
      distanceToNextKm: null,
      bearingToNextDeg: null,
      remainingCount: 0,
      arrivedAtStart: false,
    }
  }

  const reversedTrail = [...trail].reverse()

  if (!currentCoords || !Number.isFinite(currentCoords.lat) || !Number.isFinite(currentCoords.lon)) {
    return {
      reversedTrail,
      nextWaypoint: reversedTrail[0],
      nextIndex: 0,
      distanceToNextKm: null,
      bearingToNextDeg: null,
      remainingCount: reversedTrail.length,
      arrivedAtStart: false,
    }
  }

  // Find closest point on reversed trail so we guide forward toward the start (last index)
  let closestIdx = 0
  let closestDist = Infinity
  for (let i = 0; i < reversedTrail.length; i++) {
    const d = haversineDistanceKm(
      currentCoords.lat,
      currentCoords.lon,
      reversedTrail[i].lat,
      reversedTrail[i].lon
    )
    if (Number.isFinite(d) && d < closestDist) {
      closestDist = d
      closestIdx = i
    }
  }

  // If already within threshold of closest waypoint, aim for the next one toward start
  let nextIndex = closestIdx
  if (closestDist <= reachedThresholdKm && closestIdx < reversedTrail.length - 1) {
    nextIndex = closestIdx + 1
  }

  const lastIdx = reversedTrail.length - 1
  const distToStart = haversineDistanceKm(
    currentCoords.lat,
    currentCoords.lon,
    reversedTrail[lastIdx].lat,
    reversedTrail[lastIdx].lon
  )
  const arrivedAtStart = Number.isFinite(distToStart) && distToStart <= reachedThresholdKm

  const nextWaypoint = reversedTrail[nextIndex]
  const distanceToNextKm = haversineDistanceKm(
    currentCoords.lat,
    currentCoords.lon,
    nextWaypoint.lat,
    nextWaypoint.lon
  )
  const bearingToNextDeg = calculateBearingDeg(
    currentCoords.lat,
    currentCoords.lon,
    nextWaypoint.lat,
    nextWaypoint.lon
  )

  return {
    reversedTrail,
    nextWaypoint,
    nextIndex,
    distanceToNextKm,
    bearingToNextDeg,
    remainingCount: Math.max(0, reversedTrail.length - nextIndex),
    arrivedAtStart,
  }
}

/**
 * Compares previous vs current distance to starting point.
 * Uses an 8-metre deadzone to avoid noisy GPS jitter flipping the label.
 */
export function getProgressTrend(prevDistKm, currDistKm) {
  if (!Number.isFinite(prevDistKm) || !Number.isFinite(currDistKm)) return null
  const deltaMeters = (currDistKm - prevDistKm) * 1000
  if (deltaMeters <= -8) return 'closer'
  if (deltaMeters >= 8) return 'away'
  return null
}

export function formatElapsedTime(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '0 sec'
  const totalSec = Math.floor(ms / 1000)
  const hrs = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  if (hrs > 0) return `${hrs} hr ${mins} min`
  if (mins > 0) return `${mins} min ${secs} sec`
  return `${secs} sec`
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
