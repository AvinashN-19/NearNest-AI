import { useState, useEffect } from 'react'
import { resolveLegitImage } from '../services/wikipediaService'

export function usePlaceImage(place) {
  const [imageUrl, setImageUrl] = useState(place?.imageUrl || null)

  useEffect(() => {
    if (!place) {
      setImageUrl(null)
      return
    }
    if (place.imageUrl) {
      setImageUrl(place.imageUrl)
      return
    }
    if (!place.wikipedia && !place.tags?.wikipedia) {
      setImageUrl(null)
      return
    }

    const controller = new AbortController()
    let active = true

    resolveLegitImage(place, controller.signal).then((url) => {
      if (active) setImageUrl(url || null)
    })

    return () => {
      active = false
      controller.abort()
    }
  }, [place])

  return imageUrl
}
