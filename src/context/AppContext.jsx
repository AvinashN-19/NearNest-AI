import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { DEFAULT_PREFERENCES, STORAGE_KEYS } from '../utils/constants'
import { readStorage, writeStorage } from '../services/storage'
import { reverseGeocode } from '../services/nominatimService'
import { haversineDistanceKm } from '../utils/geo'
import { useAuth } from './AuthContext'
import {
  fetchCloudFavourites,
  upsertCloudFavourite,
  removeCloudFavourite,
  clearCloudFavourites,
  fetchVisitedPlaces,
  upsertVisitedPlace,
  removeVisitedPlace,
  recordSearchHistory,
} from '../services/userDataService'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const { user, isAuthenticated, isConfigured: isSupabaseConfigured } = useAuth()
  const syncedUserIdRef = useRef(null)

  const [location, setLocationState] = useState(() =>
    readStorage(STORAGE_KEYS.LOCATION, null)
  )
  const [locationLoading, setLocationLoading] = useState(false)
  const [locationError, setLocationError] = useState(null)

  const [favourites, setFavourites] = useState(() =>
    readStorage(STORAGE_KEYS.FAVOURITES, [])
  )
  const [visitedPlaces, setVisitedPlaces] = useState(() =>
    readStorage(STORAGE_KEYS.VISITED, [])
  )
  const [tripStops, setTripStops] = useState(() =>
    readStorage(STORAGE_KEYS.TRIP, [])
  )
  const [tripMeta, setTripMeta] = useState(() =>
    readStorage(STORAGE_KEYS.TRIP_META, { title: 'My NearNest Itinerary', notes: '' })
  )
  const [preferences, setPreferences] = useState(() =>
    readStorage(STORAGE_KEYS.PREFERENCES, DEFAULT_PREFERENCES)
  )
  const [travelMode, setTravelModeState] = useState(() =>
    readStorage(STORAGE_KEYS.TRAVEL_MODE, 'driving')
  )

  const [toast, setToast] = useState(null)
  const [detailPlace, setDetailPlace] = useState(null)
  const [detailFocusSection, setDetailFocusSection] = useState(null)

  const openPlaceDetails = useCallback((place, focusSection = null) => {
    setDetailPlace(place)
    setDetailFocusSection(focusSection)
  }, [])

  const closePlaceDetails = useCallback(() => {
    setDetailPlace(null)
    setDetailFocusSection(null)
  }, [])

  const showToast = useCallback((message, tone = 'success') => {
    const id = Date.now()
    setToast({ id, message, tone })
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev))
    }, 3000)
  }, [])

  useEffect(() => {
    writeStorage(STORAGE_KEYS.LOCATION, location)
  }, [location])

  useEffect(() => {
    writeStorage(STORAGE_KEYS.FAVOURITES, favourites)
  }, [favourites])

  useEffect(() => {
    writeStorage(STORAGE_KEYS.VISITED, visitedPlaces)
  }, [visitedPlaces])

  // Sync saved & visited places from Supabase when a user logs in
  useEffect(() => {
    if (!isAuthenticated || !isSupabaseConfigured || !user?.id) {
      syncedUserIdRef.current = null
      return
    }
    if (syncedUserIdRef.current === user.id) return
    syncedUserIdRef.current = user.id

    let active = true
    Promise.all([fetchCloudFavourites(user.id), fetchVisitedPlaces(user.id)])
      .then(([cloudFavs, cloudVisited]) => {
        if (!active) return
        setFavourites((localFavs) => {
          if (cloudFavs.length > 0) return cloudFavs
          return localFavs
        })
        setVisitedPlaces(cloudVisited)
      })
      .catch(() => {
        // Gracefully keep local data if migration isn't applied yet or offline
      })

    return () => {
      active = false
    }
  }, [isAuthenticated, isSupabaseConfigured, user?.id])

  const logSearchToCloud = useCallback(
    (loc, searchType = 'city_search') => {
      if (!isAuthenticated || !isSupabaseConfigured || !user?.id || !loc?.name) return
      recordSearchHistory(user.id, {
        queryText: loc.displayName || loc.name,
        searchType,
        city: loc.city || loc.name,
        state: loc.state || null,
        country: loc.country || null,
        lat: loc.lat,
        lon: loc.lon,
        placeMeta: { source: loc.source || searchType },
      }).catch(() => {
        // Non-blocking — never interrupts guest or logged-in browsing
      })
    },
    [isAuthenticated, isSupabaseConfigured, user?.id]
  )

  useEffect(() => {
    writeStorage(STORAGE_KEYS.TRIP, tripStops)
  }, [tripStops])

  useEffect(() => {
    writeStorage(STORAGE_KEYS.TRIP_META, tripMeta)
  }, [tripMeta])

  useEffect(() => {
    writeStorage(STORAGE_KEYS.PREFERENCES, preferences)
  }, [preferences])

  useEffect(() => {
    writeStorage(STORAGE_KEYS.TRAVEL_MODE, travelMode)
  }, [travelMode])

  const setTravelMode = useCallback((mode) => {
    setTravelModeState(mode || 'driving')
  }, [])

  const setLocation = useCallback(
    (loc) => {
      setLocationError(null)
      const next = loc ? { ...loc, updatedAt: Date.now() } : null
      setLocationState(next)
      if (next && (next.source === 'search' || next.source === 'gps')) {
        logSearchToCloud(next, next.source === 'gps' ? 'gps_detect' : 'city_search')
      }
    },
    [logSearchToCloud]
  )

  const detectCurrentLocation = useCallback(async () => {
    if (!navigator.geolocation) {
      setLocationError(
        'Geolocation is not supported by your browser. Please search for a city manually.'
      )
      return { ok: false, reason: 'unsupported' }
    }

    setLocationLoading(true)
    setLocationError(null)

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 60000,
        })
      })

      const lat = position.coords.latitude
      const lon = position.coords.longitude

      // Only call Nominatim reverse geocoding when coordinates moved > 500m from cached location
      const movedFar =
        !location ||
        location.source !== 'gps' ||
        haversineDistanceKm(location.lat, location.lon, lat, lon) > 0.5

      let resolvedName = location?.name || 'Current Location'
      let resolvedSubtitle =
        location?.subtitle || `${lat.toFixed(4)}, ${lon.toFixed(4)}`
      let displayName = location?.displayName || resolvedName
      let resolvedCity = location?.city || ''
      let resolvedState = location?.state || ''
      let resolvedCountry = location?.country || ''

      if (movedFar) {
        try {
          const geo = await reverseGeocode(lat, lon)
          resolvedName = geo.name
          resolvedSubtitle = geo.subtitle
          displayName = geo.displayName
          resolvedCity = geo.city || geo.name
          resolvedState = geo.state || ''
          resolvedCountry = geo.country || ''
        } catch {
          // Still succeed with honest raw coordinates rather than faking an address
          resolvedName = 'Detected Location'
          resolvedSubtitle = `${lat.toFixed(4)}, ${lon.toFixed(4)}`
          displayName = `${lat.toFixed(4)}, ${lon.toFixed(4)}`
          resolvedCity = ''
          resolvedState = ''
          resolvedCountry = ''
        }
      }

      const nextLoc = {
        name: resolvedName,
        subtitle: resolvedSubtitle,
        displayName,
        city: resolvedCity,
        state: resolvedState,
        country: resolvedCountry,
        lat,
        lon,
        source: 'gps',
        updatedAt: Date.now(),
      }
      setLocationState(nextLoc)
      logSearchToCloud(nextLoc, 'gps_detect')
      showToast(`Location detected: ${resolvedName}`)
      return { ok: true, location: nextLoc }
    } catch (err) {
      let message =
        'Unable to detect your location. Please enter a city or place manually.'
      if (err?.code === 1) {
        message =
          'Location access was denied. Enable browser location permission or search manually below.'
      } else if (err?.code === 2) {
        message =
          'Your position is currently unavailable. Please try again or search manually.'
      } else if (err?.code === 3) {
        message =
          'Location detection timed out. Please try again or search manually.'
      }
      setLocationError(message)
      return { ok: false, reason: 'error', message }
    } finally {
      setLocationLoading(false)
    }
  }, [location, showToast])

  const isFavourite = useCallback(
    (placeId) => favourites.some((item) => item.id === placeId),
    [favourites]
  )

  const toggleFavourite = useCallback(
    (place) => {
      setFavourites((prev) => {
        const exists = prev.some((item) => item.id === place.id)
        if (exists) {
          showToast(`Removed "${place.name}" from favourites`, 'neutral')
          if (isAuthenticated && user?.id) {
            removeCloudFavourite(user.id, place.id).catch(() => {})
          }
          return prev.filter((item) => item.id !== place.id)
        }
        showToast(`Saved "${place.name}" to favourites`)
        if (isAuthenticated && user?.id) {
          upsertCloudFavourite(user.id, place).catch(() => {})
        }
        return [{ ...place, savedAt: Date.now() }, ...prev]
      })
    },
    [showToast, isAuthenticated, user?.id]
  )

  const removeFavourite = useCallback(
    (placeId) => {
      setFavourites((prev) => prev.filter((item) => item.id !== placeId))
      if (isAuthenticated && user?.id) {
        removeCloudFavourite(user.id, placeId).catch(() => {})
      }
      showToast('Removed from favourites', 'neutral')
    },
    [showToast, isAuthenticated, user?.id]
  )

  const clearFavourites = useCallback(() => {
    setFavourites([])
    if (isAuthenticated && user?.id) {
      clearCloudFavourites(user.id).catch(() => {})
    }
    showToast('Cleared all favourites', 'neutral')
  }, [showToast, isAuthenticated, user?.id])

  // Visited places — strictly updated only by explicit user action (never from searches)
  const isVisited = useCallback(
    (placeId) => visitedPlaces.some((item) => item.id === placeId),
    [visitedPlaces]
  )

  const toggleVisited = useCallback(
    (place) => {
      setVisitedPlaces((prev) => {
        const exists = prev.some((item) => item.id === place.id)
        if (exists) {
          showToast(`Removed "${place.name}" from visited places`, 'neutral')
          if (isAuthenticated && user?.id) {
            removeVisitedPlace(user.id, place.id).catch(() => {})
          }
          return prev.filter((item) => item.id !== place.id)
        }
        showToast(`Marked "${place.name}" as visited!`)
        if (isAuthenticated && user?.id) {
          upsertVisitedPlace(user.id, place).catch(() => {})
        }
        return [{ ...place, visitedAt: Date.now() }, ...prev]
      })
    },
    [showToast, isAuthenticated, user?.id]
  )

  const removeVisited = useCallback(
    (placeId) => {
      setVisitedPlaces((prev) => prev.filter((item) => item.id !== placeId))
      if (isAuthenticated && user?.id) {
        removeVisitedPlace(user.id, placeId).catch(() => {})
      }
      showToast('Removed from visited places', 'neutral')
    },
    [showToast, isAuthenticated, user?.id]
  )

  const isInTrip = useCallback(
    (placeId) => tripStops.some((item) => item.id === placeId),
    [tripStops]
  )

  const addToTrip = useCallback(
    (place) => {
      setTripStops((prev) => {
        if (prev.some((item) => item.id === place.id)) {
          showToast(`"${place.name}" is already in your trip`, 'neutral')
          return prev
        }
        showToast(`Added "${place.name}" to trip planner`)
        return [...prev, { ...place, note: '', addedAt: Date.now() }]
      })
    },
    [showToast]
  )

  const removeFromTrip = useCallback(
    (placeId) => {
      setTripStops((prev) => prev.filter((item) => item.id !== placeId))
      showToast('Removed stop from trip', 'neutral')
    },
    [showToast]
  )

  const updateTripNote = useCallback((placeId, note) => {
    setTripStops((prev) =>
      prev.map((item) => (item.id === placeId ? { ...item, note } : item))
    )
  }, [])

  const reorderTripStops = useCallback((newOrder) => {
    setTripStops(newOrder)
  }, [])

  const clearTrip = useCallback(() => {
    setTripStops([])
    showToast('Cleared trip itinerary', 'neutral')
  }, [showToast])

  const updatePreferences = useCallback((partial) => {
    setPreferences((prev) => ({ ...prev, ...partial }))
  }, [])

  return (
    <AppContext.Provider
      value={{
        location,
        locationLoading,
        locationError,
        setLocationError,
        setLocation,
        detectCurrentLocation,
        favourites,
        isFavourite,
        toggleFavourite,
        removeFavourite,
        clearFavourites,
        visitedPlaces,
        isVisited,
        toggleVisited,
        removeVisited,
        tripStops,
        tripMeta,
        setTripMeta,
        isInTrip,
        addToTrip,
        removeFromTrip,
        updateTripNote,
        reorderTripStops,
        clearTrip,
        preferences,
        updatePreferences,
        travelMode,
        setTravelMode,
        toast,
        showToast,
        detailPlace,
        detailFocusSection,
        openPlaceDetails,
        closePlaceDetails,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
