import { CORS_HEADERS, getHealthPayload } from '../server/ticketCore.js'

/**
 * Vercel Serverless Function: GET /api/health
 */
export default function handler(req, res) {
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    res.setHeader(k, v)
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end()
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  return res.status(200).json(getHealthPayload())
}
