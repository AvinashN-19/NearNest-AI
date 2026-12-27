import {
  getClientIp,
  getOsmCorsHeaders,
  performGeocodeReverse,
  performGeocodeSearch,
} from '../../server/osmCore.js'

/**
 * Vercel Serverless Function: GET /api/osm/geocode
 * Supports:
 * - ?q=<place name>        (forward geocoding)
 * - ?lat=<lat>&lon=<lon>   (reverse geocoding)
 */
export default async function handler(req, res) {
  for (const [k, v] of Object.entries(getOsmCorsHeaders(req))) {
    res.setHeader(k, v)
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end()
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const reqUrl = new URL(req.url || '/api/osm/geocode', 'http://localhost')
  const q = req.query?.q ?? reqUrl.searchParams.get('q')
  const lat = req.query?.lat ?? reqUrl.searchParams.get('lat')
  const lon = req.query?.lon ?? reqUrl.searchParams.get('lon')

  const ip = getClientIp(req)

  if (lat != null && lon != null && lat !== '' && lon !== '') {
    const { status, payload } = await performGeocodeReverse(lat, lon, { ip })
    return res.status(status).json(payload)
  }

  if (q != null && String(q).trim() !== '') {
    const { status, payload } = await performGeocodeSearch(q, { ip })
    return res.status(status).json(payload)
  }

  return res.status(400).json({ error: 'Provide either ?q=<place> or ?lat=<lat>&lon=<lon>.' })
}
