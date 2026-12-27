import { useState, useEffect, useCallback, useRef } from 'react'
import { fetchNearbyPlaces } from '../services/overpassService'
import { hasValidCoords } from '../utils/geo'

export function useNearbyPlaces({
  location,
  group = 'places',
  category = 'all',
  radiusKm = 5,
  enabled = true,
}) {
  const [places, setPlaces] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)
  const abortRef = useRef(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const validLocation = hasValidCoords(location)
  const lat = validLocation ? Number(location.lat) : null
  const lon = validLocation ? Number(location.lon) : null

  const load = useCallback(
    async (forceRefresh = false) => {
      if (!enabled || lat == null || lon == null) {
        if (mountedRef.current) {
          setPlaces([])
          setError(null)
          setLoading(false)
        }
        return
      }

      if (abortRef.current) {
        abortRef.current.abort()
      }
      const controller = new AbortController()
      abortRef.current = controller

      if (mountedRef.current) {
        setLoading(true)
        setError(null)
      }

      try {
        const data = await fetchNearbyPlaces({
          lat,
          lon,
          radiusKm,
          group,
          category,
          forceRefresh,
          signal: controller.signal,
        })
        if (mountedRef.current && !controller.signal.aborted) {
          setPlaces(Array.isArray(data) ? data.filter(Boolean) : [])
          setLastUpdated(Date.now())
        }
      } catch (err) {
        if (!mountedRef.current || controller.signal.aborted || err?.name === 'AbortError') return
        setError(
          err?.message ||
            'Unable to reach OpenStreetMap right now. Please try again in a moment.'
        )
      } finally {
        if (mountedRef.current && !controller.signal.aborted) {
          setLoading(false)
        }
      }
    },
    [enabled, lat, lon, radiusKm, group, category]
  )

  useEffect(() => {
    load(false)
    return () => {
      if (abortRef.current) abortRef.current.abort()
    }
  }, [load])

  return {
    places,
    loading,
    error,
    lastUpdated,
    retry: () => load(true),
  }
}
