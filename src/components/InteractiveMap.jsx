import { useEffect, useMemo } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import { Navigation, Plus, Check, ExternalLink, Info, Phone } from 'lucide-react'
import { ALL_CATEGORY_META } from '../utils/constants'
import { buildGoogleMapsDirectionsUrl, formatDistance, hasValidCoords } from '../utils/geo'
import { sanitizePhoneForTel } from '../utils/emergencyNumbers'
import { useApp } from '../context/AppContext'

function getCategoryGlyphSvg(category) {
  switch (category) {
    case 'park':
      return '<path d="M12 3l-5 7h3l-4 7h12l-4-7h3z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 17v4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>'
    case 'historic':
      return '<path d="M3 20h18M5 20V10l7-5 7 5v10M9 20v-5h6v5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>'
    case 'worship':
      return '<path d="M12 3v5M9.5 5.5h5M6 21v-9l6-4 6 4v9z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>'
    case 'museum':
      return '<path d="M3 9l9-5 9 5H3zm2 3v6m4.5-6v6m5-6v6M19 12v6M3 20h18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    case 'waterfall':
      return '<path d="M12 3s6 6.2 6 11a6 6 0 0 1-12 0c0-4.8 6-11 6-11z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>'
    case 'viewpoint':
      return '<path d="M3 19l6-10 4 6 3-4 5 8H3z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>'
    case 'adventure':
      return '<path d="M4 20l8-15 8 15H4zm8-15v15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>'
    case 'hotel':
    case 'hostel':
    case 'guest_house':
    case 'resort':
      return '<path d="M3 17V9m0 5h18v3m-18-3V7h6v7m0-4h9a3 3 0 0 1 3 3v1" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'
    case 'restaurant':
    case 'fast_food':
    case 'food_court':
      return '<path d="M7 3v18M4 3v6a3 3 0 0 0 6 0V3M17 3v18m0-18c2 2 3 5 3 8h-3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'
    case 'cafe':
      return '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9zm12 1h2a2.5 2.5 0 0 1 0 5h-2M8 5v2m4-2v2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    case 'bakery':
      return '<path d="M4 15c0-3.5 3.5-6 8-6s8 2.5 8 6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm5-5.5L8 17m7-7.5L16 17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    case 'police':
      return '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'
    case 'hospital':
    case 'clinic':
      return '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5V4z" fill="currentColor"/>'
    default:
      return '<circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M15 9l-2 4-4 2 2-4 4-2z" fill="currentColor"/>'
  }
}

const iconCache = new Map()

function getPlaceIcon(category, isSelected = false, orderNumber = null) {
  const cacheKey = `${category}_${isSelected}_${orderNumber ?? ''}`
  if (iconCache.has(cacheKey)) return iconCache.get(cacheKey)

  const size = isSelected ? 40 : category === 'police' || category === 'hospital' ? 36 : 34
  const bg =
    orderNumber != null
      ? '#C69B60'
      : isSelected
      ? '#C69B60'
      : category === 'police'
      ? '#1D4ED8'
      : category === 'hospital'
      ? '#DC2626'
      : category === 'clinic'
      ? '#B91C1C'
      : '#10251F'
  const fg = orderNumber != null || isSelected ? '#10251F' : '#FFFFFF'
  const border =
    orderNumber != null || isSelected
      ? '#10251F'
      : category === 'police' || category === 'hospital' || category === 'clinic'
      ? '#FFFFFF'
      : '#E9DFC9'
  const shadow = isSelected
    ? 'box-shadow:0 0 0 5px rgba(198,155,96,0.34),0 10px 22px rgba(16,37,31,0.35);'
    : 'box-shadow:0 5px 14px rgba(16,37,31,0.28);'

  const inner =
    orderNumber != null
      ? `<span style="font-weight:700;font-size:13px;color:${fg};">${orderNumber}</span>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" style="color:${fg}">${getCategoryGlyphSvg(category)}</svg>`

  const icon = L.divIcon({
    className: 'nearnest-custom-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:999px;background:${bg};border:2px solid ${border};display:flex;align-items:center;justify-content:center;${shadow}transition:transform .2s ease;">${inner}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  })

  iconCache.set(cacheKey, icon)
  return icon
}

const userIcon = L.divIcon({
  className: 'nearnest-user-marker',
  html: `<div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;">
    <span class="user-marker-pulse" style="position:absolute;inset:0;border-radius:999px;background:rgba(198,155,96,0.5);"></span>
    <span style="position:relative;width:15px;height:15px;border-radius:999px;background:#1E4034;border:3px solid #F6F3EB;box-shadow:0 0 12px rgba(16,37,31,0.6);"></span>
  </div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
  popupAnchor: [0, -12],
})

function MapController({ center, selectedPlace, places }) {
  const map = useMap()

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        map.invalidateSize()
      } catch {
        // Ignore if map was unmounted
      }
    }, 120)
    return () => clearTimeout(t)
  }, [map])

  useEffect(() => {
    if (hasValidCoords(selectedPlace)) {
      try {
        map.flyTo(
          [Number(selectedPlace.lat), Number(selectedPlace.lon)],
          Math.max(map.getZoom(), 15),
          { duration: 0.7 }
        )
      } catch {
        // Ignore invalid coordinate transitions
      }
    }
  }, [selectedPlace, map])

  useEffect(() => {
    if (!selectedPlace && hasValidCoords(center)) {
      try {
        map.setView([Number(center.lat), Number(center.lon)], places.length > 0 ? 13 : 12, {
          animate: true,
        })
      } catch {
        // Ignore invalid coordinate transitions
      }
    }
  }, [center?.lat, center?.lon, selectedPlace, map])

  return null
}

export default function InteractiveMap({
  center,
  places = [],
  selectedPlace = null,
  onSelectPlace,
  showRouteLine = false,
  routeCoords = null,
  numberedStops = false,
  heightClass = 'h-[480px] lg:h-[620px]',
}) {
  const { isInTrip, addToTrip, removeFromTrip, openPlaceDetails, travelMode } = useApp()

  const validPlaces = useMemo(
    () => (Array.isArray(places) ? places.filter(hasValidCoords) : []),
    [places]
  )

  const mapCenter = useMemo(() => {
    if (hasValidCoords(center)) return [Number(center.lat), Number(center.lon)]
    if (validPlaces.length > 0) return [Number(validPlaces[0].lat), Number(validPlaces[0].lon)]
    return [20.5937, 78.9629]
  }, [center, validPlaces])

  const routePositions = useMemo(() => {
    if (Array.isArray(routeCoords) && routeCoords.length >= 2) {
      return routeCoords.filter(
        (pair) => Array.isArray(pair) && Number.isFinite(pair[0]) && Number.isFinite(pair[1])
      )
    }
    if (!showRouteLine || validPlaces.length < 2) return []
    return validPlaces.map((p) => [Number(p.lat), Number(p.lon)])
  }, [showRouteLine, routeCoords, validPlaces])

  const isRealRoadRoute = Array.isArray(routeCoords) && routeCoords.length >= 2

  return (
    <div
      className={`nearnest-map relative overflow-hidden rounded-2xl border border-[#DFD4BC] bg-[#EFEADF] shadow-[0_14px_38px_rgba(16,37,31,0.12)] ${heightClass}`}
    >
      <MapContainer
        center={mapCenter}
        zoom={13}
        scrollWheelZoom={true}
        className="h-full w-full z-10"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        <MapController
          center={center}
          selectedPlace={selectedPlace}
          places={validPlaces}
        />

        {hasValidCoords(center) && (
          <Marker position={[Number(center.lat), Number(center.lon)]} icon={userIcon}>
            <Popup>
              <div className="min-w-[160px] p-1">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[#C69B60]">
                  {center.source === 'gps' ? 'Your Location' : 'Selected Location'}
                </p>
                <p className="mt-0.5 font-display text-sm font-bold text-[#10251F]">
                  {center.name}
                </p>
                {center.subtitle && (
                  <p className="text-xs text-[#5E6B65]">{center.subtitle}</p>
                )}
              </div>
            </Popup>
          </Marker>
        )}

        {routePositions.length > 1 && (
          <Polyline
            positions={routePositions}
            pathOptions={{
              color: '#1E4034',
              weight: isRealRoadRoute ? 4 : 3.5,
              opacity: isRealRoadRoute ? 0.9 : 0.8,
              dashArray: isRealRoadRoute ? undefined : '8 8',
            }}
          />
        )}

        {validPlaces.map((place, index) => {
          const meta = ALL_CATEGORY_META[place.category] || {
            label: 'Place',
            shortLabel: 'Place',
          }
          const inTrip = isInTrip(place.id)
          const selected = selectedPlace?.id === place.id
          return (
            <Marker
              key={place.id || `${place.lat}_${place.lon}_${index}`}
              position={[Number(place.lat), Number(place.lon)]}
              icon={getPlaceIcon(
                place.category,
                selected,
                numberedStops ? index + 1 : null
              )}
              eventHandlers={{
                click: () => onSelectPlace?.(place),
              }}
            >
              <Popup>
                <div className="min-w-[220px] max-w-[255px] p-1">
                  <span className="inline-block rounded-full bg-[#E9DFC9] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#10251F]">
                    {numberedStops ? `Stop ${index + 1} · ` : ''}
                    {meta.shortLabel || meta.label}
                  </span>
                  <h4 className="mt-2 font-display text-[15px] font-bold text-[#10251F] leading-snug">
                    {place.name}
                  </h4>
                  {place.distanceKm != null && (
                    <p className="mt-0.5 text-xs font-medium text-[#1E4034]">
                      {formatDistance(place.distanceKm)} away
                    </p>
                  )}
                  {place.address && (
                    <p className="mt-1 text-xs text-[#616E67] leading-snug">
                      {place.address}
                    </p>
                  )}
                  {place.openingHours && (
                    <p className="mt-1 text-[11px] text-[#35403B]">
                      Hours: {place.openingHours}
                    </p>
                  )}
                  {place.group === 'emergency' ? (
                    <div className="mt-3 flex items-center gap-1.5">
                      {sanitizePhoneForTel(place.phone) && (
                        <a
                          href={`tel:${sanitizePhoneForTel(place.phone)}`}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#DC2626] px-2.5 py-1.5 text-[11px] font-bold !text-white hover:bg-[#B91C1C] transition"
                        >
                          <Phone className="h-3 w-3" />
                          Call
                        </a>
                      )}
                      <a
                        href={buildGoogleMapsDirectionsUrl(place, {
                          travelMode: 'driving',
                          navigate: true,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#10251F] px-2.5 py-1.5 text-[11px] font-semibold !text-[#F6F3EB] hover:bg-[#1E4034] transition"
                      >
                        <Navigation className="h-3 w-3" />
                        Directions
                      </a>
                    </div>
                  ) : (
                    <div className="mt-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openPlaceDetails(place)}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-full border border-[#D8CCB2] bg-[#F6F3EB] px-2.5 py-1.5 text-[11px] font-semibold !text-[#10251F] hover:bg-[#E9DFC9] transition"
                      >
                        <Info className="h-3 w-3" />
                        Details
                      </button>
                      <a
                        href={buildGoogleMapsDirectionsUrl(place, {
                          travelMode,
                          navigate: true,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#10251F] px-2.5 py-1.5 text-[11px] font-semibold !text-[#F6F3EB] hover:bg-[#1E4034] transition"
                      >
                        <Navigation className="h-3 w-3" />
                        Navigate
                      </a>
                      <button
                        type="button"
                        onClick={() => (inTrip ? removeFromTrip(place.id) : addToTrip(place))}
                        title={inTrip ? 'Remove from trip' : 'Add to trip'}
                        className={`inline-flex items-center justify-center rounded-full border p-1.5 transition ${
                          inTrip
                            ? 'border-[#1E4034] bg-[#1E4034] text-[#F6F3EB]'
                            : 'border-[#D8CCB2] bg-[#F6F3EB] text-[#10251F] hover:bg-[#E9DFC9]'
                        }`}
                      >
                        {inTrip ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                      </button>
                    </div>
                  )}
                  {place.website && (
                    <a
                      href={place.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium !text-[#1E4034] hover:underline"
                    >
                      Official website
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                </div>
              </Popup>
            </Marker>
          )
        })}
      </MapContainer>

      <div className="pointer-events-none absolute top-3 right-3 z-20 rounded-full border border-[#DFD4BC] bg-[#FFFDFA]/94 px-3.5 py-1 text-[11px] font-semibold text-[#10251F] backdrop-blur-sm shadow-sm">
        {validPlaces.length} {validPlaces.length === 1 ? 'destination' : 'destinations'} on map
      </div>
    </div>
  )
}
