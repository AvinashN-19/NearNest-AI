import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { CORS_HEADERS, getHealthPayload, performTicketSearch } from './ticketCore.js'
import {
  getClientIp,
  getOsmCorsHeaders,
  performGeocodeReverse,
  performGeocodeSearch,
  performOverpassProxy,
} from './osmCore.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

// Minimal zero-dependency .env loader for local development (never exposes keys to browser!)
function loadEnvFile(filename) {
  const fullPath = path.join(ROOT, filename)
  if (!fs.existsSync(fullPath)) return
  const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx === -1) continue
    const key = trimmed.slice(0, eqIdx).trim()
    const value = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '')
    if (key && !process.env[key]) {
      process.env[key] = value
    }
  }
}

loadEnvFile('.env.local')
loadEnvFile('.env')

const PORT = Number(process.env.PORT) || 3001

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...CORS_HEADERS,
  })
  res.end(JSON.stringify(payload))
}

function readJsonBody(req) {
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

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`)

  if (req.method === 'OPTIONS') {
    const cors = reqUrl.pathname.startsWith('/api/osm/') ? getOsmCorsHeaders(req) : CORS_HEADERS
    res.writeHead(204, cors)
    res.end()
    return
  }

  if (req.method === 'GET' && reqUrl.pathname === '/api/health') {
    sendJson(res, 200, getHealthPayload())
    return
  }

  if (req.method === 'POST' && reqUrl.pathname === '/api/tickets/search') {
    let body
    try {
      body = await readJsonBody(req)
    } catch (err) {
      sendJson(res, 400, { error: err.message })
      return
    }

    const ip =
      String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket.remoteAddress ||
      'local'

    const { status, payload } = await performTicketSearch(body, { ip })
    sendJson(res, status, payload)
    return
  }

  if (req.method === 'POST' && reqUrl.pathname === '/api/osm/overpass') {
    const osmCors = getOsmCorsHeaders(req)
    let body
    try {
      body = await readJsonBody(req)
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8', ...osmCors })
      res.end(JSON.stringify({ error: err.message }))
      return
    }

    const { status, payload } = await performOverpassProxy(body, { ip: getClientIp(req) })
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...osmCors })
    res.end(JSON.stringify(payload))
    return
  }

  if (req.method === 'GET' && reqUrl.pathname === '/api/osm/geocode') {
    const osmCors = getOsmCorsHeaders(req)
    const ip = getClientIp(req)

    const lat = reqUrl.searchParams.get('lat')
    const lon = reqUrl.searchParams.get('lon')
    const q = reqUrl.searchParams.get('q')

    if (lat != null && lon != null && lat !== '' && lon !== '') {
      const { status, payload } = await performGeocodeReverse(lat, lon, { ip })
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...osmCors })
      res.end(JSON.stringify(payload))
      return
    }

    if (q != null && q.trim() !== '') {
      const { status, payload } = await performGeocodeSearch(q, { ip })
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...osmCors })
      res.end(JSON.stringify(payload))
      return
    }

    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8', ...osmCors })
    res.end(JSON.stringify({ error: 'Provide either ?q=<place> or ?lat=<lat>&lon=<lon>.' }))
    return
  }

  sendJson(res, 404, { error: 'Not found' })
})

server.listen(PORT, () => {
  const health = getHealthPayload()
  console.log(
    `[NearNest AI Ticket API] http://localhost:${PORT} | Tavily: ${
      health.tavilyConfigured ? 'configured' : 'MISSING TAVILY_API_KEY (update .env)'
    } | Gemini: ${health.geminiConfigured ? 'configured' : 'optional (rule extractor active)'}`
  )
})
