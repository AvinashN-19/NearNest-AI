import { getCached, setCached } from './storage'

/**
 * Fetches a legitimate thumbnail ONLY when OpenStreetMap links to a real
 * Wikipedia article or Wikimedia Commons file. Never fabricates images.
 */
export async function resolveLegitImage(place, signal) {
  if (!place) return null
  if (place.imageUrl) return place.imageUrl

  const wikiTag = place.wikipedia || place.tags?.wikipedia
  if (!wikiTag || typeof wikiTag !== 'string' || !wikiTag.includes(':')) {
    return null
  }

  const [lang, ...rest] = wikiTag.split(':')
  const title = rest.join(':').trim()
  if (!lang || !title || !/^[a-z]{2,3}$/i.test(lang)) return null

  const cacheKey = `wiki_img_${lang}_${title}`
  const cached = getCached(cacheKey, 7 * 24 * 60 * 60 * 1000)
  if (cached !== null) {
    return cached || null
  }

  try {
    const encoded = encodeURIComponent(title.replace(/ /g, '_'))
    const url = `https://${lang.toLowerCase()}.wikipedia.org/api/rest_v1/page/summary/${encoded}`
    const res = await fetch(url, { signal })
    if (!res.ok) {
      setCached(cacheKey, '')
      return null
    }
    const data = await res.json()
    const thumb = data?.thumbnail?.source || data?.originalimage?.source || ''
    setCached(cacheKey, thumb)
    return thumb || null
  } catch {
    return null
  }
}
