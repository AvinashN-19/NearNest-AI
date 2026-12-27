/**
 * Client-side IndexedDB store for Offline Return Navigation:
 * - Saved starting point (persists offline & across reloads)
 * - Breadcrumb travel path points
 * - Downloaded OpenStreetMap tile blobs & pack metadata
 *
 * Falls back gracefully to localStorage for starting point / trail if IndexedDB is blocked.
 * Never uploads location history to any server.
 */

const DB_NAME = 'nearnest_offline_return_v1'
const DB_VERSION = 1

const LS_START_KEY = 'nearnest_return_start_fallback_v1'
const LS_TRAIL_KEY = 'nearnest_return_trail_fallback_v1'

let dbPromise = null

function openDb() {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'))
  }
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' })
      }
      if (!db.objectStoreNames.contains('trail')) {
        db.createObjectStore('trail', { keyPath: 'id', autoIncrement: true })
      }
      if (!db.objectStoreNames.contains('tiles')) {
        const tiles = db.createObjectStore('tiles', { keyPath: 'key' })
        tiles.createIndex('packId', 'packId', { unique: false })
      }
      if (!db.objectStoreNames.contains('packs')) {
        db.createObjectStore('packs', { keyPath: 'id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      dbPromise = null
      reject(req.error)
    }
  })

  return dbPromise
}

function txPromise(storeName, mode, operation) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode)
        const store = tx.objectStore(storeName)
        const req = operation(store)
        if (req && 'onsuccess' in req) {
          req.onsuccess = () => resolve(req.result)
          req.onerror = () => reject(req.error)
        } else {
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        }
      })
  )
}

// ===== Starting Point =====

export async function saveStartingPoint(point) {
  try {
    localStorage.setItem(LS_START_KEY, JSON.stringify(point))
  } catch {
    // Ignore storage quota errors
  }
  try {
    await txPromise('meta', 'readwrite', (s) => s.put({ key: 'starting_point', value: point }))
  } catch {
    // Fallback already saved in localStorage
  }
  return point
}

export async function loadStartingPoint() {
  try {
    const rec = await txPromise('meta', 'readonly', (s) => s.get('starting_point'))
    if (rec?.value && Number.isFinite(rec.value.lat) && Number.isFinite(rec.value.lon)) {
      return rec.value
    }
  } catch {
    // Try localStorage fallback
  }
  try {
    const raw = localStorage.getItem(LS_START_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && Number.isFinite(parsed.lat) && Number.isFinite(parsed.lon)) {
        return parsed
      }
    }
  } catch {
    // Ignore corrupted JSON
  }
  return null
}

export async function deleteStartingPoint() {
  try {
    localStorage.removeItem(LS_START_KEY)
  } catch {}
  try {
    await txPromise('meta', 'readwrite', (s) => s.delete('starting_point'))
  } catch {}
}

// ===== Recording Meta =====

export async function saveRecordingState(state) {
  try {
    await txPromise('meta', 'readwrite', (s) => s.put({ key: 'recording_state', value: state }))
  } catch {}
}

export async function loadRecordingState() {
  try {
    const rec = await txPromise('meta', 'readonly', (s) => s.get('recording_state'))
    return rec?.value || { isRecording: false, startedAt: null, lastUpdate: null }
  } catch {
    return { isRecording: false, startedAt: null, lastUpdate: null }
  }
}

// ===== Breadcrumb Trail =====

export async function appendTrailPoint(point) {
  try {
    await txPromise('trail', 'readwrite', (s) => s.add(point))
  } catch {
    // Fallback to capped localStorage trail
    try {
      const existing = JSON.parse(localStorage.getItem(LS_TRAIL_KEY) || '[]')
      const next = [...existing.slice(-499), point]
      localStorage.setItem(LS_TRAIL_KEY, JSON.stringify(next))
    } catch {}
  }
}

export async function loadTrailPoints() {
  try {
    const list = await txPromise('trail', 'readonly', (s) => s.getAll())
    if (Array.isArray(list) && list.length > 0) {
      return list.filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon))
    }
  } catch {}
  try {
    const raw = JSON.parse(localStorage.getItem(LS_TRAIL_KEY) || '[]')
    return Array.isArray(raw) ? raw.filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon)) : []
  } catch {
    return []
  }
}

export async function clearTrailPoints() {
  try {
    localStorage.removeItem(LS_TRAIL_KEY)
  } catch {}
  try {
    await txPromise('trail', 'readwrite', (s) => s.clear())
  } catch {}
}

// ===== Offline Map Tiles & Packs =====

export async function saveTileBlob(key, packId, blob) {
  const sizeBytes = blob?.size || 0
  return txPromise('tiles', 'readwrite', (s) =>
    s.put({ key, packId, blob, sizeBytes, savedAt: Date.now() })
  )
}

export async function getTileBlob(key) {
  try {
    const rec = await txPromise('tiles', 'readonly', (s) => s.get(key))
    return rec?.blob || null
  } catch {
    return null
  }
}

export async function saveMapPack(pack) {
  return txPromise('packs', 'readwrite', (s) => s.put(pack))
}

export async function loadMapPacks() {
  try {
    const list = await txPromise('packs', 'readonly', (s) => s.getAll())
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export async function deleteMapPack(packId) {
  const db = await openDb()
  await new Promise((resolve, reject) => {
    const tx = db.transaction(['tiles', 'packs'], 'readwrite')
    const tilesStore = tx.objectStore('tiles')
    const idx = tilesStore.index('packId')
    const cursorReq = idx.openCursor(IDBKeyRange.only(packId))
    cursorReq.onsuccess = (e) => {
      const cursor = e.target.result
      if (cursor) {
        cursor.delete()
        cursor.continue()
      }
    }
    tx.objectStore('packs').delete(packId)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}
