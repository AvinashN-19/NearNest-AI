import { useState, useEffect } from 'react'
import {
  X,
  Heart,
  Navigation,
  Plus,
  Check,
  MapPin,
  Clock,
  Phone,
  Mail,
  Globe,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Camera,
  Star,
  UtensilsCrossed,
  Info,
  BookOpen,
  CheckCircle2,
} from 'lucide-react'
import CategoryIcon from './CategoryIcon'
import InteractiveMap from './InteractiveMap'
import TravelModeBar from './TravelModeBar'
import { EntryFeeSection } from './EntryFeeInfo'
import { isTicketRelevantPlace } from '../utils/entryFee'
import { ALL_CATEGORY_META } from '../utils/constants'
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPlaceUrl,
  buildOsmPlaceUrl,
  estimateTravelTimeLabel,
  formatDistance,
  getDietaryBadges,
  hasValidCoords,
} from '../utils/geo'
import { useApp } from '../context/AppContext'
import { usePlaceEnrichment } from '../hooks/usePlaceEnrichment'

export default function PlaceDetailModal() {
  const {
    detailPlace: place,
    detailFocusSection,
    closePlaceDetails,
    location,
    locationError,
    isFavourite,
    toggleFavourite,
    isVisited,
    toggleVisited,
    isInTrip,
    addToTrip,
    removeFromTrip,
    travelMode,
  } = useApp()

  const { data: enriched, loading } = usePlaceEnrichment(place, {
    locationContext: location,
    includeGallery: true,
    eager: Boolean(place),
  })

  const [activeIdx, setActiveIdx] = useState(0)
  const [failedUrls, setFailedUrls] = useState(() => new Set())
  const [imgLoaded, setImgLoaded] = useState(false)
  const [customOrigin, setCustomOrigin] = useState('')

  useEffect(() => {
    setActiveIdx(0)
    setFailedUrls(new Set())
    setImgLoaded(false)
  }, [place?.id])

  // Auto-scroll to Entry Ticket & Booking when opened via "View Ticket Details"
  useEffect(() => {
    if (!place || (detailFocusSection !== 'tickets' && detailFocusSection !== 'tickets-search')) return
    const timer = setTimeout(() => {
      const el = document.getElementById('entry-ticket-section')
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 180)
    return () => clearTimeout(timer)
  }, [place?.id, detailFocusSection])

  useEffect(() => {
    if (!place) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') closePlaceDetails()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [place, closePlaceDetails])

  if (!place) return null

  const meta = ALL_CATEGORY_META[place.category] || {
    label: 'Place',
    shortLabel: 'Place',
  }

  const validImages = (enriched?.images || []).filter((img) => !failedUrls.has(img.url))
  const safeIdx = activeIdx >= validImages.length ? 0 : activeIdx
  const activeImg = validImages[safeIdx] || null

  const description =
    enriched?.fullDescription || enriched?.description || place.description || null
  const fav = isFavourite(place.id)
  const inTrip = isInTrip(place.id)
  const originOverride = customOrigin.trim() || null
  const directionsUrl = buildGoogleMapsDirectionsUrl(place, {
    travelMode,
    navigate: false,
    origin: originOverride,
  })
  const navigateUrl = buildGoogleMapsDirectionsUrl(place, {
    travelMode,
    navigate: true,
    origin: originOverride,
  })
  const googlePlaceUrl = buildGoogleMapsPlaceUrl(place)
  const osmUrl = buildOsmPlaceUrl(place)
  const badges = getDietaryBadges(place.tags)

  const handleImgError = (url) => {
    setImgLoaded(false)
    setFailedUrls((prev) => {
      const next = new Set(prev)
      next.add(url)
      return next
    })
  }

  const selectPhoto = (idx) => {
    setImgLoaded(false)
    setActiveIdx(idx)
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="place-detail-title"
    >
      <div
        className="absolute inset-0 bg-[#10251F]/70 backdrop-blur-sm"
        onClick={closePlaceDetails}
      />

      {/* Editorial cream sheet */}
      <div className="relative z-10 flex max-h-[93vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-[#DFD4BC] bg-[#F6F3EB] shadow-[0_32px_90px_rgba(16,37,31,0.4)] animate-fade-up">
        <button
          type="button"
          onClick={closePlaceDetails}
          aria-label="Close destination details"
          className="absolute top-4 right-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-[#10251F]/75 text-[#F6F3EB] backdrop-blur-md hover:bg-[#10251F] transition"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="overflow-y-auto">
          {/* Large scenic photo stage */}
          <div className="relative h-68 sm:h-92 w-full bg-[#10251F] overflow-hidden">
            {(loading || (activeImg && !imgLoaded)) && (
              <div className="absolute inset-0 skeleton-cream opacity-40" />
            )}

            {activeImg ? (
              <img
                key={activeImg.url}
                src={activeImg.url}
                alt={activeImg.title || place.name}
                onLoad={() => setImgLoaded(true)}
                onError={() => handleImgError(activeImg.url)}
                className={`h-full w-full object-cover transition-opacity duration-300 ${
                  imgLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ) : !loading ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#1E4034] to-[#10251F] text-[#E9DFC9]">
                <span className="flex h-18 w-18 items-center justify-center rounded-full border border-[#C69B60]/50 bg-[#10251F]/60 text-[#C69B60]">
                  <CategoryIcon category={place.category} className="h-9 w-9" />
                </span>
                <p className="text-xs text-[#E9DFC9]/75">
                  No verified photograph found on open sources for this destination.
                </p>
              </div>
            ) : null}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#10251F]/80 via-[#10251F]/30 to-transparent" />

            {validImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    selectPhoto((safeIdx - 1 + validImages.length) % validImages.length)
                  }
                  aria-label="Previous photo"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#10251F]/65 text-[#F6F3EB] backdrop-blur-md hover:bg-[#10251F] transition"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => selectPhoto((safeIdx + 1) % validImages.length)}
                  aria-label="Next photo"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#10251F]/65 text-[#F6F3EB] backdrop-blur-md hover:bg-[#10251F] transition"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            <div className="absolute top-4 left-4 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F3EB]/92 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#10251F] backdrop-blur-sm">
                <CategoryIcon category={place.category} className="h-3.5 w-3.5 text-[#1E4034]" />
                {meta.label || meta.shortLabel}
              </span>
              {validImages.length > 1 && (
                <span className="rounded-full bg-[#10251F]/78 px-2.5 py-1 text-[11px] font-medium text-[#F6F3EB] backdrop-blur-sm">
                  {safeIdx + 1} / {validImages.length}
                </span>
              )}
            </div>

            {activeImg && (
              <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between">
                <a
                  href={activeImg.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#10251F]/78 px-3 py-1 text-[11px] text-[#E9DFC9] backdrop-blur-sm hover:bg-[#10251F] transition"
                >
                  <Camera className="h-3 w-3 text-[#C69B60]" />
                  <span className="truncate max-w-[260px]">
                    {activeImg.credit ? `${activeImg.credit} · ` : ''}
                    {activeImg.sourceName}
                    {activeImg.license ? ` (${activeImg.license})` : ''}
                  </span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" />
                </a>
              </div>
            )}
          </div>

          {/* Photo gallery strip */}
          {validImages.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto border-b border-[#E4DAC4] bg-[#EFEADF] px-6 py-3 no-scrollbar">
              {validImages.map((img, i) => (
                <button
                  key={img.url}
                  type="button"
                  onClick={() => selectPhoto(i)}
                  className={`relative h-14 w-22 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    i === safeIdx
                      ? 'border-[#C69B60] shadow-md'
                      : 'border-transparent opacity-65 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={img.title || `${place.name} photo ${i + 1}`}
                    loading="lazy"
                    onError={() => handleImgError(img.url)}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Editorial content */}
          <div className="p-6 sm:p-9 space-y-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between border-b border-[#E4DAC4] pb-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C69B60]">
                  Destination Guide
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                  <h2
                    id="place-detail-title"
                    className="font-display text-3xl sm:text-4xl font-bold text-[#10251F] leading-tight"
                  >
                    {place.name}
                  </h2>
                  {place.stars && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E9DFC9] px-2.5 py-0.5 text-xs font-semibold text-[#10251F]">
                      <Star className="h-3.5 w-3.5 fill-[#C69B60] text-[#C69B60]" />
                      {place.stars}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[#58655E]">
                  {place.distanceKm != null && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E4034]">
                      <MapPin className="h-4 w-4 text-[#C69B60]" />
                      {formatDistance(place.distanceKm)} away
                      {estimateTravelTimeLabel(place.distanceKm)
                        ? ` · ${estimateTravelTimeLabel(place.distanceKm)}`
                        : ''}
                    </span>
                  )}
                  {place.address && <span>{place.address}</span>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleFavourite(place)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-semibold transition ${
                    fav
                      ? 'border-[#10251F] bg-[#10251F] text-[#E9DFC9]'
                      : 'border-[#D8CCB2] bg-[#FFFDFA] text-[#10251F] hover:border-[#C69B60]'
                  }`}
                >
                  <Heart className={`h-3.5 w-3.5 ${fav ? 'fill-[#C69B60] text-[#C69B60]' : ''}`} />
                  {fav ? 'Saved to Favourites' : 'Add to Favourites'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleVisited(place)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-semibold transition ${
                    isVisited(place.id)
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-[#D8CCB2] bg-[#FFFDFA] text-[#10251F] hover:border-emerald-600 hover:bg-emerald-50'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isVisited(place.id) ? 'Visited' : 'Mark Visited'}
                </button>
                <button
                  type="button"
                  onClick={() => (inTrip ? removeFromTrip(place.id) : addToTrip(place))}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-semibold transition ${
                    inTrip
                      ? 'border-[#1E4034] bg-[#1E4034] text-[#F6F3EB]'
                      : 'border-[#D8CCB2] bg-[#E9DFC9]/70 text-[#10251F] hover:bg-[#E9DFC9]'
                  }`}
                >
                  {inTrip ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {inTrip ? 'In Trip Planner' : 'Add to Trip'}
                </button>
              </div>
            </div>

            {/* Editorial description */}
            <div className="rounded-2xl border border-[#E4DAC4] bg-[#FFFDFA] p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-2 font-display text-xl font-bold text-[#10251F]">
                  <BookOpen className="h-4.5 w-4.5 text-[#C69B60]" />
                  About This Destination
                </h3>
                {enriched?.sourceLabel && enriched?.sourceUrl && (
                  <a
                    href={enriched.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E4034] hover:underline"
                  >
                    Source: {enriched.sourceLabel}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {loading && !description ? (
                <div className="mt-4 space-y-2.5">
                  <div className="h-3.5 w-full rounded skeleton-cream" />
                  <div className="h-3.5 w-11/12 rounded skeleton-cream" />
                  <div className="h-3.5 w-4/5 rounded skeleton-cream" />
                </div>
              ) : description ? (
                <p className="mt-3.5 text-[15px] leading-[1.8] text-[#35403B]">
                  {description}
                </p>
              ) : (
                <p className="mt-3 flex items-start gap-2 text-sm text-[#6E7A74] italic">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9AA59F]" />
                  <span>
                    Detailed background information is not currently available from open
                    sources for this location.
                  </span>
                </p>
              )}
            </div>

            {/* Entry Ticket & Booking Section for Tourist Attractions */}
            {isTicketRelevantPlace(place) && (
              <EntryFeeSection
                place={place}
                highlighted={detailFocusSection === 'tickets' || detailFocusSection === 'tickets-search'}
                autoSearch={detailFocusSection === 'tickets-search'}
              />
            )}

            {/* Visitor info + Google Maps navigation */}
            <div className="grid gap-5 md:grid-cols-2">
              <div className="rounded-2xl border border-[#E4DAC4] bg-[#FFFDFA] p-5 space-y-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C69B60]">
                  Visitor Information
                </h3>
                <div className="space-y-2.5 text-sm text-[#39453F]">
                  <p className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1E4034]" />
                    <span>
                      {place.address ||
                        (hasValidCoords(place)
                          ? `Coordinates: ${Number(place.lat).toFixed(5)}, ${Number(place.lon).toFixed(5)}`
                          : 'Coordinates unavailable')}
                    </span>
                  </p>
                  {place.openingHours && (
                    <p className="flex items-start gap-2.5">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#1E4034]" />
                      <span>{place.openingHours}</span>
                    </p>
                  )}
                  {place.cuisine && (
                    <p className="flex items-start gap-2.5">
                      <UtensilsCrossed className="mt-0.5 h-4 w-4 shrink-0 text-[#C69B60]" />
                      <span>Cuisine: {place.cuisine}</span>
                    </p>
                  )}
                  {place.fee && (
                    <p className="flex items-start gap-2.5">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#C69B60]" />
                      <span>
                        Entry fee (OSM):{' '}
                        {place.fee === 'no'
                          ? 'Free access'
                          : place.fee === 'yes'
                          ? 'Paid entry'
                          : place.fee}
                      </span>
                    </p>
                  )}
                  {place.phone && (
                    <a
                      href={`tel:${place.phone}`}
                      className="flex items-center gap-2.5 hover:text-[#10251F] transition"
                    >
                      <Phone className="h-4 w-4 shrink-0 text-[#1E4034]" />
                      <span>{place.phone}</span>
                    </a>
                  )}
                  {place.email && (
                    <a
                      href={`mailto:${place.email}`}
                      className="flex items-center gap-2.5 hover:text-[#10251F] transition"
                    >
                      <Mail className="h-4 w-4 shrink-0 text-[#1E4034]" />
                      <span className="truncate">{place.email}</span>
                    </a>
                  )}
                  {place.website && (
                    <a
                      href={place.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2.5 font-medium text-[#1E4034] hover:underline"
                    >
                      <Globe className="h-4 w-4 shrink-0" />
                      <span className="truncate">Official Website</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  )}
                </div>

                {badges.length > 0 && (
                  <div className="pt-3 flex flex-wrap gap-1.5 border-t border-[#ECE4D3]">
                    {badges.map((badge) => (
                      <span
                        key={badge}
                        className="rounded-full bg-[#EFEADF] px-2.5 py-0.5 text-[11px] font-medium text-[#242A27]"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-[#DFD4BC] bg-[#EFEADF]/80 p-5 gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#10251F]">
                      Plan Your Journey
                    </h3>
                    <span className="font-mono text-[10.5px] text-[#5C6862]">
                      {hasValidCoords(place)
                        ? `${Number(place.lat).toFixed(4)}, ${Number(place.lon).toFixed(4)}`
                        : 'Coords N/A'}
                    </span>
                  </div>

                  <div>
                    <p className="mb-1.5 text-xs text-[#55615B]">Travel mode:</p>
                    <TravelModeBar compact />
                  </div>

                  <div>
                    <label
                      htmlFor="custom-origin-input"
                      className="block text-xs text-[#55615B]"
                    >
                      {locationError
                        ? 'GPS denied — enter a starting location:'
                        : 'Starting point (optional — defaults to live GPS):'}
                    </label>
                    <input
                      id="custom-origin-input"
                      type="text"
                      value={customOrigin}
                      onChange={(e) => setCustomOrigin(e.target.value)}
                      placeholder="Current GPS location"
                      className="mt-1 w-full rounded-xl border border-[#D8CCB2] bg-[#FFFDFA] px-3 py-2 text-xs text-[#242A27] placeholder:text-[#7D8781] focus:border-[#1E4034] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <a
                    href={navigateUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold"
                  >
                    <Navigation className="h-4 w-4 text-[#C69B60]" />
                    Start Navigation
                  </a>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary-cream flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold"
                    >
                      <Navigation className="h-3.5 w-3.5 text-[#1E4034]" />
                      Get Directions
                    </a>
                    <a
                      href={googlePlaceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary-cream flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold"
                    >
                      View on Google Maps
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>
                  <a
                    href={osmUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-1 pt-1 text-[11px] text-[#64706A] hover:text-[#10251F] transition"
                  >
                    Verify source on OpenStreetMap
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
              </div>
            </div>

            {/* Interactive Mini Map */}
            <div>
              <h3 className="mb-3 font-display text-xl font-bold text-[#10251F]">
                Location on Map
              </h3>
              <InteractiveMap
                center={{
                  lat: place.lat,
                  lon: place.lon,
                  name: place.name,
                  subtitle: place.address,
                }}
                places={[place]}
                selectedPlace={place}
                heightClass="h-[260px] sm:h-[310px]"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
