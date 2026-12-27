export function hasValidCoords(point) {
  if (!point || point.lat == null || point.lon == null) return false
  const lat = Number(point.lat)
  const lon = Number(point.lon)
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  )
}

export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  if (
    lat1 == null ||
    lon1 == null ||
    lat2 == null ||
    lon2 == null ||
    Number.isNaN(lat1) ||
    Number.isNaN(lon1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lon2)
  ) {
    return null
  }
  const R = 6371
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

export function formatDistance(km) {
  if (km == null || Number.isNaN(km)) return 'Distance unavailable'
  if (km < 1) {
    return `${Math.round(km * 1000)} m`
  }
  if (km < 10) {
    return `${km.toFixed(1)} km`
  }
  return `${Math.round(km)} km`
}

export function estimateTravelTimeLabel(km) {
  if (km == null || Number.isNaN(km)) return ''
  if (km <= 1.8) {
    const mins = Math.max(2, Math.round((km / 4.8) * 60))
    return `~${mins} min walk`
  }
  const driveMins = Math.max(3, Math.round((km / 28) * 60))
  return `~${driveMins} min drive`
}

const VALID_TRAVEL_MODES = new Set([
  'driving',
  'walking',
  'two-wheeler',
  'transit',
  'bicycling',
])

export function formatGoogleDestination(place) {
  if (!place) return ''
  const lat = Number(place.lat)
  const lon = Number(place.lon)
  if (
    place.lat != null &&
    place.lon != null &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  ) {
    return `${lat},${lon}`
  }
  const textDest = [place.name, place.address].filter(Boolean).join(', ')
  return encodeURIComponent(textDest.trim())
}

/**
 * Builds a Google Maps Directions URL (no API key or billing required).
 * Omits `origin` by default so Google Maps uses the device's current GPS location.
 */
export function buildGoogleMapsDirectionsUrl(
  place,
  { travelMode = 'driving', navigate = false, origin = null } = {}
) {
  const destination = formatGoogleDestination(place)
  const mode = VALID_TRAVEL_MODES.has(travelMode) ? travelMode : 'driving'

  const parts = [`api=1`, `destination=${destination}`, `travelmode=${encodeURIComponent(mode)}`]

  if (origin) {
    if (typeof origin === 'string' && origin.trim()) {
      parts.push(`origin=${encodeURIComponent(origin.trim())}`)
    } else if (
      typeof origin === 'object' &&
      origin.lat != null &&
      origin.lon != null &&
      Number.isFinite(Number(origin.lat)) &&
      Number.isFinite(Number(origin.lon))
    ) {
      parts.push(`origin=${Number(origin.lat)},${Number(origin.lon)}`)
    }
  }

  if (navigate) {
    parts.push('dir_action=navigate')
  }

  return `https://www.google.com/maps/dir/?${parts.join('&')}`
}

/**
 * Builds a Google Maps Search/Place URL to view the destination directly.
 */
export function buildGoogleMapsPlaceUrl(place) {
  const query = formatGoogleDestination(place)
  return `https://www.google.com/maps/search/?api=1&query=${query}`
}

export function buildOsmDirectionsUrl(userLocation, place) {
  if (userLocation?.lat != null && userLocation?.lon != null) {
    return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${userLocation.lat}%2C${userLocation.lon}%3B${place.lat}%2C${place.lon}`
  }
  return `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=16/${place.lat}/${place.lon}`
}

export function buildOsmPlaceUrl(place) {
  if (place.osmType && place.osmId) {
    return `https://www.openstreetmap.org/${place.osmType}/${place.osmId}`
  }
  return `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=17/${place.lat}/${place.lon}`
}

export function formatAddress(tags = {}) {
  if (!tags || typeof tags !== 'object') return ''
  const parts = []
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ')
  if (street) parts.push(street)
  if (tags['addr:suburb'] || tags['addr:neighbourhood']) {
    parts.push(tags['addr:suburb'] || tags['addr:neighbourhood'])
  }
  if (tags['addr:city'] || tags['addr:town'] || tags['addr:village']) {
    parts.push(tags['addr:city'] || tags['addr:town'] || tags['addr:village'])
  }
  if (tags['addr:state']) parts.push(tags['addr:state'])
  if (tags['addr:postcode']) parts.push(tags['addr:postcode'])
  return parts.join(', ')
}

export function formatCuisine(cuisineStr) {
  if (!cuisineStr || typeof cuisineStr !== 'string') return null
  return cuisineStr
    .split(';')
    .map((c) => c.trim().replace(/_/g, ' '))
    .filter(Boolean)
    .slice(0, 3)
    .map((c) => c.charAt(0).toUpperCase() + c.slice(1))
    .join(', ')
}

export function normalizeUrl(url) {
  if (!url || typeof url !== 'string') return null
  const trimmed = url.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed
  }
  if (trimmed.includes('.')) {
    return `https://${trimmed}`
  }
  return null
}

export function roundCoord(val, decimals = 2) {
  return Number(val).toFixed(decimals)
}

export function getDietaryBadges(tags = {}) {
  const badges = []
  if (tags['diet:vegetarian'] === 'yes' || tags['diet:vegetarian'] === 'only') {
    badges.push(tags['diet:vegetarian'] === 'only' ? 'Pure Veg' : 'Vegetarian')
  }
  if (tags['diet:vegan'] === 'yes' || tags['diet:vegan'] === 'only') {
    badges.push('Vegan Options')
  }
  if (tags['outdoor_seating'] === 'yes') {
    badges.push('Outdoor Seating')
  }
  if (tags['takeaway'] === 'yes' || tags['takeaway'] === 'only') {
    badges.push('Takeaway')
  }
  if (tags['wheelchair'] === 'yes') {
    badges.push('Wheelchair Access')
  }
  if (tags['internet_access'] === 'wlan' || tags['internet_access'] === 'yes') {
    badges.push('Wi-Fi')
  }
  return badges.slice(0, 3)
}

export function optimizeRouteOrder(stops, startLocation) {
  if (!Array.isArray(stops) || stops.length <= 2) return stops
  const remaining = [...stops]
  const ordered = []

  let currentPoint = startLocation
    ? { lat: startLocation.lat, lon: startLocation.lon }
    : { lat: remaining[0].lat, lon: remaining[0].lon }

  if (!startLocation) {
    ordered.push(remaining.shift())
  }

  while (remaining.length > 0) {
    let bestIdx = 0
    let bestDist = Infinity
    for (let i = 0; i < remaining.length; i++) {
      const d = haversineDistanceKm(
        currentPoint.lat,
        currentPoint.lon,
        remaining[i].lat,
        remaining[i].lon
      )
      if (d != null && d < bestDist) {
        bestDist = d
        bestIdx = i
      }
    }
    const next = remaining.splice(bestIdx, 1)[0]
    ordered.push(next)
    currentPoint = { lat: next.lat, lon: next.lon }
  }

  return ordered
}
