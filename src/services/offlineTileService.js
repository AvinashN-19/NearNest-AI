import { saveTileBlob, saveMapPack, loadMapPacks, deleteMapPack } from './offlineReturnStore'

/**
 * Computes slippy-map tile coordinates (x, y) for a lat/lon at zoom z.
 */
function latLonToTile(lat, lon, zoom) {
  const n = 2 ** zoom
  const x = Math.floor(((lon + 180) / 360) * n)
  const latRad = (lat * Math.PI) / 180
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  )
  return { x, y }
}

function degOffsetsForRadiusKm(lat, radiusKm) {
  const dLat = radiusKm / 111.32
  const cosLat = Math.max(0.15, Math.cos((lat * Math.PI) / 180))
  const dLon = radiusKm / (111.32 * cosLat)
  return { dLat, dLon }
}

const MAX_TILES_PER_PACK = 180 // Respects OpenStreetMap public tile usage policy

export function estimateTilePack({ lat, lon, radiusKm = 1.5, minZoom = 13, maxZoom = 15 }) {
  const { dLat, dLon } = degOffsetsForRadiusKm(lat, radiusKm)
  const tiles = []

  for (let z = minZoom; z <= maxZoom; z++) {
    const nw = latLonToTile(lat + dLat, lon - dLon, z)
    const se = latLonToTile(lat - dLat, lon + dLon, z)
    const minX = Math.max(0, Math.min(nw.x, se.x))
    const maxX = Math.min(2 ** z - 1, Math.max(nw.x, se.x))
    const minY = Math.max(0, Math.min(nw.y, se.y))
    const maxY = Math.min(2 ** z - 1, Math.max(nw.y, se.y))

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        tiles.push({ z, x, y, key: `${z}/${x}/${y}` })
        if (tiles.length >= MAX_TILES_PER_PACK) {
          return { tiles, capped: true, estimatedBytes: tiles.length * 18000 }
        }
      }
    }
  }

  return { tiles, capped: false, estimatedBytes: tiles.length * 18000 }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

/**
 * Politely downloads OpenStreetMap tiles for a small hiking/exploration area
 * (max 180 tiles, low concurrency, small delay) into IndexedDB for offline use.
 */
export async function downloadOfflineMapPack({
  name,
  lat,
  lon,
  radiusKm = 1.5,
  minZoom = 13,
  maxZoom = 15,
  onProgress,
  signal,
}) {
  if (!navigator.onLine) {
    throw new Error('Internet is required to download an offline map before your trip.')
  }

  const { tiles, capped } = estimateTilePack({ lat, lon, radiusKm, minZoom, maxZoom })
  if (tiles.length === 0) {
    throw new Error('Could not calculate map tiles for this area.')
  }

  const packId = `pack_${Date.now()}`
  let completed = 0
  let succeeded = 0
  let totalBytes = 0

  // Polite small batch size (2 tiles at a time with gentle pacing)
  const BATCH_SIZE = 2
  for (let i = 0; i < tiles.length; i += BATCH_SIZE) {
    if (signal?.aborted) {
      throw new DOMException('Download cancelled', 'AbortError')
    }

    const batch = tiles.slice(i, i + BATCH_SIZE)
    await Promise.all(
      batch.map(async (tile) => {
        try {
          const url = `https://tile.openstreetmap.org/${tile.z}/${tile.x}/${tile.y}.png`
          const res = await fetch(url, { signal })
          if (res.ok) {
            const blob = await res.blob()
            if (blob && blob.size > 0) {
              await saveTileBlob(tile.key, packId, blob)
              succeeded++
              totalBytes += blob.size
            }
          }
        } catch (err) {
          if (signal?.aborted) throw err
          // Skip transient single-tile error and continue
        } finally {
          completed++
          onProgress?.({
            done: completed,
            total: tiles.length,
            succeeded,
            bytes: totalBytes,
            percent: Math.round((completed / tiles.length) * 100),
          })
        }
      })
    )

    if (i + BATCH_SIZE < tiles.length) {
      await sleep(160)
    }
  }

  if (succeeded === 0) {
    throw new Error(
      'Map tiles could not be downloaded right now. The tile server may be busy or blocking requests.'
    )
  }

  const pack = {
    id: packId,
    name: name || `Saved Area (${radiusKm} km)`,
    centerLat: lat,
    centerLon: lon,
    radiusKm,
    minZoom,
    maxZoom,
    tileCount: succeeded,
    totalRequested: tiles.length,
    capped,
    sizeBytes: totalBytes,
    createdAt: Date.now(),
  }

  await saveMapPack(pack)
  return pack
}

export { loadMapPacks, deleteMapPack }
