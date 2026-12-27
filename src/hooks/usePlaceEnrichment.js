import { useState, useEffect, useRef } from 'react'
import { enrichPlace } from '../services/placeEnrichmentService'

/**
 * Lazily enriches a place with verified Wikipedia/Wikimedia photos & description.
 * When `eager` is false, waits until the attached `targetRef` approaches viewport.
 */
export function usePlaceEnrichment(place, { locationContext = null, includeGallery = false, eager = false } = {}) {
  const targetRef = useRef(null)
  const [inView, setInView] = useState(eager)
  const [data, setData] = useState(() =>
    place?.imageUrl
      ? {
          images: [
            {
              url: place.imageUrl,
              fullUrl: place.imageUrl,
              title: place.name,
              credit: 'OpenStreetMap contributor link',
              license: null,
              sourceName: 'OpenStreetMap',
              sourceUrl: place.imageUrl,
            },
          ],
          description: place.description || null,
          fullDescription: place.description || null,
          sourceLabel: place.description ? 'OpenStreetMap' : null,
          sourceUrl: null,
          wikidataId: place.tags?.wikidata || null,
        }
      : null
  )
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (eager) {
      setInView(true)
      return
    }
    const el = targetRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '260px 0px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [eager, place?.id])

  useEffect(() => {
    if (!place || !inView) return

    let active = true
    setLoading(true)

    enrichPlace(place, {
      locationContext,
      includeGallery,
    })
      .then((res) => {
        if (active) setData(res)
      })
      .catch(() => {
        // Keep whatever partial data we already have
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [place?.id, inView, includeGallery, locationContext?.name])

  return { targetRef, data, loading }
}
