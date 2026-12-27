import { STORAGE_KEYS } from '../utils/constants'
import { readStorage, writeStorage } from './storage'
import { fetchNearbyPlaces } from './overpassService'
import { haversineDistanceKm } from '../utils/geo'

/**
 * Loads cached emergency police stations and hospitals from localStorage
 * so the Emergency Help screen stays useful offline.
 */
export function loadCachedEmergencyData(userCoords = null) {
  const saved = readStorage(STORAGE_KEYS.EMERGENCY_CACHE, null)
  if (!saved || typeof saved !== 'object') {
    return { police: [], hospitals: [], updatedAt: null, radiusKm: 5, coords: null }
  }
  const recompute = (list) =>
    (Array.isArray(list) ? list : [])
      .map((item) =>
        userCoords && Number.isFinite(userCoords.lat) && Number.isFinite(userCoords.lon)
          ? { ...item, distanceKm: haversineDistanceKm(userCoords.lat, userCoords.lon, item.lat, item.lon) }
          : item
      )
      .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999))

  return {
    police: recompute(saved.police),
    hospitals: recompute(saved.hospitals),
    updatedAt: saved.updatedAt || null,
    radiusKm: saved.radiusKm || 5,
    coords: saved.coords || null,
  }
}

/**
 * Fetches real nearby police stations, hospitals, and medical clinics from OpenStreetMap Overpass API.
 * Saves results locally with a timestamp for offline access. Never invents facilities or phone numbers.
 */
export async function fetchEmergencyServices({ lat, lon, radiusKm = 5, forceRefresh = false, signal }) {
  const items = await fetchNearbyPlaces({
    lat,
    lon,
    radiusKm,
    group: 'emergency',
    category: 'all',
    forceRefresh,
    signal,
  })

  const police = items
    .filter((i) => i.category === 'police')
    .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999))

  const hospitals = items
    .filter((i) => i.category === 'hospital' || i.category === 'clinic')
    .sort((a, b) => {
      // Slightly prefer full hospitals over small clinics when distance is similar
      const rank = (x) => (x.category === 'hospital' ? 0 : 1)
      const diff = (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999)
      if (Math.abs(diff) < 0.25 && rank(a) !== rank(b)) return rank(a) - rank(b)
      return diff
    })

  const payload = {
    police,
    hospitals,
    updatedAt: Date.now(),
    radiusKm,
    coords: { lat, lon },
  }

  writeStorage(STORAGE_KEYS.EMERGENCY_CACHE, payload)
  return payload
}

export function loadEmergencyContacts() {
  const list = readStorage(STORAGE_KEYS.EMERGENCY_CONTACTS, [])
  return Array.isArray(list) ? list : []
}

export function saveEmergencyContacts(contacts) {
  writeStorage(STORAGE_KEYS.EMERGENCY_CONTACTS, Array.isArray(contacts) ? contacts : [])
}

export function loadLastKnownGps() {
  const saved = readStorage(STORAGE_KEYS.EMERGENCY_LAST_GPS, null)
  if (!saved || !Number.isFinite(Number(saved.lat)) || !Number.isFinite(Number(saved.lon))) {
    return null
  }
  return {
    lat: Number(saved.lat),
    lon: Number(saved.lon),
    accuracy: Number.isFinite(Number(saved.accuracy)) ? Number(saved.accuracy) : null,
    updatedAt: saved.updatedAt || null,
    country: saved.country || '',
  }
}

export function saveLastKnownGps(gps) {
  if (!gps || !Number.isFinite(Number(gps.lat)) || !Number.isFinite(Number(gps.lon))) return
  writeStorage(STORAGE_KEYS.EMERGENCY_LAST_GPS, {
    lat: Number(gps.lat),
    lon: Number(gps.lon),
    accuracy: Number.isFinite(Number(gps.accuracy)) ? Number(gps.accuracy) : null,
    updatedAt: gps.updatedAt || Date.now(),
    country: gps.country || '',
  })
}
