import { getCached, setCached } from './storage'
import { normalizeUrl } from '../utils/geo'

const WIKIDATA_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

/**
 * Resolves the official website URL (P856) from Wikidata when OSM lacks one.
 * Free, zero API key, works worldwide across cities, states & countries.
 */
export async function fetchOfficialWebsiteFromWikidata(wikidataId) {
  if (!wikidataId || typeof wikidataId !== 'string' || !/^Q\d+$/i.test(wikidataId)) {
    return null
  }
  const cacheKey = `wd_p856_${wikidataId}`
  const cached = getCached(cacheKey, WIKIDATA_TTL_MS)
  if (cached !== null) return cached || null

  try {
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
      wikidataId
    )}&props=claims&format=json&origin=*`
    const res = await fetch(url)
    if (!res.ok) return null
    const data = await res.json()
    const raw = data?.entities?.[wikidataId]?.claims?.P856?.[0]?.mainsnak?.datavalue?.value
    const normalized = normalizeUrl(typeof raw === 'string' ? raw : null) || ''
    setCached(cacheKey, normalized)
    return normalized || null
  } catch {
    return null
  }
}
