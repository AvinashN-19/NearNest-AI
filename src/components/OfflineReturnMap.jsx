import { useEffect, useMemo } from 'react'
import { MapContainer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import { getTileBlob } from '../services/offlineReturnStore'
import { hasValidCoords } from '../utils/geo'

/**
 * Custom Leaflet GridLayer that serves downloaded OpenStreetMap tiles from IndexedDB
 * (works 100% offline!) and falls back to live OSM tiles when online.
 */
function OfflineAwareTileLayer() {
  const map = useMap()

  useEffect(() => {
    const OfflineLayer = L.TileLayer.extend({
      createTile(coords, done) {
        const img = document.createElement('img')
        img.alt = ''
        img.setAttribute('role', 'presentation')

        const key = `${coords.z}/${coords.x}/${coords.y}`
        let objectUrl = null

        img.onload = () => {
          if (objectUrl) URL.revokeObjectURL(objectUrl)
          done(null, img)
        }
        img.onerror = () => {
          if (objectUrl) URL.revokeObjectURL(objectUrl)
          done(null, img)
        }

        getTileBlob(key)
          .then((blob) => {
            if (blob) {
              objectUrl = URL.createObjectURL(blob)
              img.src = objectUrl
            } else if (navigator.onLine) {
              img.src = `https://tile.openstreetmap.org/${coords.z}/${coords.x}/${coords.y}.png`
            } else {
              // Transparent placeholder when offline and tile not cached
              img.src =
                'data:image/svg+xml;charset=UTF-8,' +
                encodeURIComponent(
                  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#EFEADF"/><text x="128" y="132" text-anchor="middle" fill="#8C8370" font-family="sans-serif" font-size="11">Offline tile</text></svg>'
                )
            }
          })
          .catch(() => {
            if (navigator.onLine) {
              img.src = `https://tile.openstreetmap.org/${coords.z}/${coords.x}/${coords.y}.png`
            } else {
              done(null, img)
            }
          })

        return img
      },
    })

    const layer = new OfflineLayer('', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors',
    })
    layer.addTo(map)
    return () => {
      map.removeLayer(layer)
    }
  }, [map])

  return null
}

function FitMapController({ center }) {
  const map = useMap()
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        map.invalidateSize()
      } catch {}
    }, 120)
    return () => clearTimeout(t)
  }, [map])

  useEffect(() => {
    if (hasValidCoords(center)) {
      try {
        map.setView([Number(center.lat), Number(center.lon)], Math.max(map.getZoom(), 14), {
          animate: true,
        })
      } catch {}
    }
  }, [center?.lat, center?.lon, map])

  return null
}

const startIcon = L.divIcon({
  className: 'nearnest-start-marker',
  html: `<div style="width:34px;height:34px;border-radius:999px;background:#15803D;border:3px solid #FFFFFF;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:900;font-size:13px;box-shadow:0 6px 16px rgba(21,128,61,0.45);">S</div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  popupAnchor: [0, -14],
})

const userIcon = L.divIcon({
  className: 'nearnest-return-user-marker',
  html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
    <span style="position:absolute;inset:0;border-radius:999px;background:rgba(37,99,235,0.35);"></span>
    <span style="position:relative;width:14px;height:14px;border-radius:999px;background:#2563EB;border:3px solid #fff;box-shadow:0 0 8px rgba(37,99,235,0.6);"></span>
  </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
})

const waypointIcon = L.divIcon({
  className: 'nearnest-waypoint-marker',
  html: `<div style="width:26px;height:26px;border-radius:999px;background:#F59E0B;border:3px solid #10251F;display:flex;align-items:center;justify-content:center;color:#10251F;font-weight:900;font-size:11px;box-shadow:0 4px 12px rgba(245,158,11,0.5);">W</div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
})

export default function OfflineReturnMap({
  startPoint,
  currentGps,
  trail = [],
  nextWaypoint = null,
  retracing = false,
  heightClass = 'h-[360px]',
}) {
  const center = useMemo(() => {
    if (hasValidCoords(currentGps)) return currentGps
    if (hasValidCoords(startPoint)) return startPoint
    if (trail.length > 0 && hasValidCoords(trail[trail.length - 1])) {
      return trail[trail.length - 1]
    }
    return { lat: 12.9716, lon: 77.5946 }
  }, [currentGps, startPoint, trail])

  const pathPositions = useMemo(
    () =>
      (Array.isArray(trail) ? trail : [])
        .filter(hasValidCoords)
        .map((p) => [Number(p.lat), Number(p.lon)]),
    [trail]
  )

  const directLine = useMemo(() => {
    if (hasValidCoords(currentGps) && hasValidCoords(startPoint)) {
      return [
        [Number(currentGps.lat), Number(currentGps.lon)],
        [Number(startPoint.lat), Number(startPoint.lon)],
      ]
    }
    return []
  }, [currentGps, startPoint])

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-[#DFD4BC] bg-[#EFEADF] shadow-sm ${heightClass}`}
    >
      <MapContainer
        center={[Number(center.lat), Number(center.lon)]}
        zoom={14}
        scrollWheelZoom
        className="h-full w-full z-10"
      >
        <OfflineAwareTileLayer />
        <FitMapController center={currentGps || startPoint} />

        {/* Recorded breadcrumb trail */}
        {pathPositions.length >= 2 && (
          <Polyline
            positions={pathPositions}
            pathOptions={{
              color: retracing ? '#15803D' : '#D97706',
              weight: retracing ? 5 : 4,
              opacity: 0.9,
              dashArray: retracing ? undefined : '6 6',
            }}
          />
        )}

        {/* Straight-line compass reference (clearly dashed) */}
        {directLine.length === 2 && (
          <Polyline
            positions={directLine}
            pathOptions={{
              color: '#DC2626',
              weight: 2.5,
              opacity: 0.7,
              dashArray: '4 8',
            }}
          />
        )}

        {hasValidCoords(startPoint) && (
          <Marker position={[Number(startPoint.lat), Number(startPoint.lon)]} icon={startIcon}>
            <Popup>
              <strong>Starting Point</strong>
              <br />
              {startPoint.name || `${startPoint.lat.toFixed(5)}, ${startPoint.lon.toFixed(5)}`}
            </Popup>
          </Marker>
        )}

        {hasValidCoords(nextWaypoint) && retracing && (
          <Marker position={[Number(nextWaypoint.lat), Number(nextWaypoint.lon)]} icon={waypointIcon}>
            <Popup>
              <strong>Next Recorded Waypoint</strong>
            </Popup>
          </Marker>
        )}

        {hasValidCoords(currentGps) && (
          <Marker position={[Number(currentGps.lat), Number(currentGps.lon)]} icon={userIcon}>
            <Popup>
              <strong>You Are Here</strong>
              <br />
              {currentGps.lat.toFixed(5)}, {currentGps.lon.toFixed(5)}
            </Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  )
}
