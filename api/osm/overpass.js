import { getClientIp, getOsmCorsHeaders, performOverpassProxy } from '../../server/osmCore.js'

function readRawJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 32 * 1024) {
        reject(new Error('Request body too large'))
        req.destroy()
      }
    })
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {})
      } catch {
        reject(new Error('Invalid JSON body'))
      }
    })
    req.on('error', reject)
  })
}

/**
 * Vercel Serverless Function: POST /api/osm/overpass
 */
export default async function handler(req, res) {
  for (const [k, v] of Object.entries(getOsmCorsHeaders(req))) {
    res.setHeader(k, v)
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end()
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  let body = req.body
  if (body == null) {
    try {
      body = await readRawJsonBody(req)
    } catch (err) {
      return res.status(400).json({ error: err.message })
    }
  } else if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body' })
    }
  }

  const ip = getClientIp(req)
  const { status, payload } = await performOverpassProxy(body, { ip })
  return res.status(status).json(payload)
}
