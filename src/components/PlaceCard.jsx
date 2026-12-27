import { useState, useEffect } from 'react'
import {
  Heart,
  MapPin,
  Navigation,
  Plus,
  Check,
  Clock,
  Sparkles,
  UtensilsCrossed,
  Star,
  Map,
  Camera,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react'
import CategoryIcon from './CategoryIcon'
import { EntryTicketCardStrip } from './EntryFeeInfo'
import { isTicketRelevantPlace } from '../utils/entryFee'
import { ALL_CATEGORY_META } from '../utils/constants'
import { buildGoogleMapsDirectionsUrl, formatDistance, hasValidCoords } from '../utils/geo'
import { useApp } from '../context/AppContext'
import { usePlaceEnrichment } from '../hooks/usePlaceEnrichment'

export default function PlaceCard({
  place,
  onViewOnMap,
  isSelected = false,
  showMatchInfo = false,
}) {
  const {
    location,
    isFavourite,
    toggleFavourite,
    isVisited,
    toggleVisited,
    isInTrip,
    addToTrip,
    removeFromTrip,
    openPlaceDetails,
    travelMode,
  } = useApp()

  const { targetRef, data: enriched, loading } = usePlaceEnrichment(place, {
    locationContext: location,
    includeGallery: false,
    eager: false,
  })

  const [imgIndex, setImgIndex] = useState(0)
  const [imgLoaded, setImgLoaded] = useState(false)

  useEffect(() => {
    setImgIndex(0)
    setImgLoaded(false)
  }, [place?.id, enriched?.images?.length])

  if (!place || typeof place !== 'object') return null

  const placeName = typeof place.name === 'string' && place.name.trim() ? place.name : 'Unnamed Place'
  const validCoords = hasValidCoords(place)
  const meta = ALL_CATEGORY_META[place.category] || {
    label: 'Place',
    shortLabel: 'Place',
  }

  const images = enriched?.images || []
  const currentImg = images[imgIndex] || null
  const showPlaceholder = !currentImg && !loading

  const fav = isFavourite(place.id)
  const inTrip = isInTrip(place.id)
  const directionsUrl = buildGoogleMapsDirectionsUrl(place, {
    travelMode,
    navigate: false,
  })
  const description = enriched?.description || place.description || null

  const handleImageError = () => {
    setImgLoaded(false)
    setImgIndex((prev) => prev + 1)
  }

  const handleTripToggle = (e) => {
    e.stopPropagation()
    if (inTrip) removeFromTrip(place.id)
    else addToTrip(place)
  }

  return (
    <article
      ref={targetRef}
      className={`surface-card surface-card-hover group flex flex-col overflow-hidden rounded-2xl ${
        isSelected
          ? 'border-[#C69B60] ring-2 ring-[#C69B60]/35 shadow-[0_20px_48px_rgba(16,37,31,0.16)]'
          : ''
      }`}
    >
      {/* Large editorial 4:3 photograph */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => openPlaceDetails(place)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            openPlaceDetails(place)
          }
        }}
        aria-label={`View details for ${place.name}`}
        className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden bg-[#EFEADF] focus:outline-none"
      >
        {(loading || (currentImg && !imgLoaded)) && (
          <div className="absolute inset-0 skeleton-cream" />
        )}

        {currentImg ? (
          <img
            key={currentImg.url}
            src={currentImg.url}
            alt={place.name}
            loading="lazy"
            decoding="async"
            onLoad={() => setImgLoaded(true)}
            onError={handleImageError}
            className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ) : showPlaceholder ? (
          <div className="relative flex h-full w-full flex-col items-center justify-center gap-2.5 bg-gradient-to-br from-[#1E4034] via-[#153027] to-[#10251F] text-[#E9DFC9]">
            <div
              className="absolute inset-0 opacity-10"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 1px 1px, #E9DFC9 1px, transparent 0)',
                backgroundSize: '22px 22px',
              }}
            />
            <span className="relative flex h-14 w-14 items-center justify-center rounded-full border border-[#C69B60]/45 bg-[#10251F]/60 text-[#C69B60] shadow-md transition-transform duration-500 group-hover:scale-110">
              <CategoryIcon category={place.category} className="h-6.5 w-6.5" />
            </span>
            <span className="relative text-[10.5px] font-medium uppercase tracking-[0.16em] text-[#E9DFC9]/75">
              {meta.shortLabel || meta.label}
            </span>
          </div>
        ) : null}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#10251F]/65 via-[#10251F]/20 to-transparent" />

        {/* Category pill */}
        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#F6F3EB]/92 px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#10251F] backdrop-blur-sm shadow-sm">
          <CategoryIcon category={place.category} className="h-3 w-3 text-[#1E4034]" />
          {meta.shortLabel || meta.label}
        </span>

        {/* Favourite Heart */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            toggleFavourite(place)
          }}
          aria-label={fav ? `Remove ${place.name} from favourites` : `Save ${place.name} to favourites`}
          className={`absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-sm shadow-sm transition ${
            fav
              ? 'border-[#C69B60] bg-[#10251F] text-[#E9DFC9]'
              : 'border-white/30 bg-[#10251F]/55 text-[#F6F3EB] hover:bg-[#10251F]'
          }`}
        >
          <Heart className={`h-4 w-4 ${fav ? 'fill-[#C69B60] text-[#C69B60]' : ''}`} />
        </button>

        {/* Distance pill */}
        {place.distanceKm != null && (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#10251F]/82 px-2.5 py-1 text-[11px] font-medium text-[#F6F3EB] backdrop-blur-sm">
            <MapPin className="h-3 w-3 text-[#C69B60]" />
            {formatDistance(place.distanceKm)}
          </span>
        )}

        {/* Match score or attribution link */}
        {showMatchInfo && place.matchScore != null ? (
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#C69B60] px-2.5 py-1 text-[11px] font-bold text-[#10251F] shadow-sm">
            <Sparkles className="h-3 w-3" />
            {place.matchScore}% match
          </span>
        ) : currentImg && imgLoaded ? (
          <a
            href={currentImg.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            title={`${currentImg.credit ? `Photo by ${currentImg.credit}` : currentImg.sourceName}${currentImg.license ? ` (${currentImg.license})` : ''}`}
            className="absolute bottom-3 right-3 inline-flex max-w-[56%] items-center gap-1 rounded-full bg-[#10251F]/78 px-2.5 py-0.5 text-[10px] text-[#E9DFC9] backdrop-blur-sm hover:bg-[#10251F] transition"
          >
            <Camera className="h-2.5 w-2.5 shrink-0 text-[#C69B60]" />
            <span className="truncate">{currentImg.sourceName}</span>
          </a>
        ) : null}
      </div>

      {/* Editorial card body */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => openPlaceDetails(place)}
            className="text-left focus:outline-none"
          >
            <h3 className="font-display text-[20px] font-bold leading-snug text-[#10251F] line-clamp-2 group-hover:text-[#1E4034] transition">
              {placeName}
            </h3>
          </button>
          {place.stars && (
            <span
              title="Star rating listed on OpenStreetMap"
              className="shrink-0 inline-flex items-center gap-0.5 rounded-full bg-[#E9DFC9] px-2 py-0.5 text-[11px] font-semibold text-[#10251F]"
            >
              <Star className="h-3 w-3 fill-[#C69B60] text-[#C69B60]" />
              {place.stars}
            </span>
          )}
        </div>

        {/* Description */}
        <div className="mt-2.5">
          {loading && !description ? (
            <div className="space-y-1.5">
              <div className="h-3 w-full rounded skeleton-cream" />
              <div className="h-3 w-11/12 rounded skeleton-cream" />
              <div className="h-3 w-2/3 rounded skeleton-cream" />
            </div>
          ) : description ? (
            <p className="text-[13px] leading-relaxed text-[#4C5852] line-clamp-3">
              {description}
            </p>
          ) : (
            <p className="text-[12.5px] italic leading-relaxed text-[#7A847E]">
              Detailed background notes are not yet available from open sources for this place.
            </p>
          )}
        </div>

        {/* Metadata row */}
        <div className="mt-3.5 space-y-1 text-xs text-[#64706A]">
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C69B60]" />
            <span className="truncate">
              {place.address ||
                (validCoords
                  ? `Near ${Number(place.lat).toFixed(4)}, ${Number(place.lon).toFixed(4)}`
                  : 'Location address unavailable')}
            </span>
          </p>
          {typeof place.cuisine === 'string' && place.cuisine.trim() && (
            <p className="flex items-center gap-1.5">
              <UtensilsCrossed className="h-3.5 w-3.5 shrink-0 text-[#1E4034]" />
              <span className="truncate">{place.cuisine}</span>
            </p>
          )}
          {place.openingHours && (
            <p className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#1E4034]" />
              <span className="truncate">{place.openingHours}</span>
            </p>
          )}
        </div>

        {showMatchInfo && place.matchReasons?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {place.matchReasons.map((reason, idx) => (
              <span
                key={idx}
                className="rounded-full border border-[#DFD4BC] bg-[#E9DFC9]/55 px-2.5 py-0.5 text-[10.5px] font-medium text-[#10251F]"
              >
                {reason}
              </span>
            ))}
          </div>
        )}

        {isTicketRelevantPlace(place) && (
          <EntryTicketCardStrip
            place={place}
            onViewTicketDetails={(p) => openPlaceDetails(p, 'tickets-search')}
          />
        )}

        {/* Action Footer */}
        <div className="mt-auto pt-5 border-t border-[#ECE4D3] flex items-center gap-2">
          <button
            type="button"
            onClick={() => openPlaceDetails(place)}
            className="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2.5 text-xs font-semibold"
          >
            View Details
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            title={`Open ${travelMode} directions in Google Maps`}
            className="btn-secondary-cream inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2.5 text-xs font-semibold"
          >
            <Navigation className="h-3.5 w-3.5 text-[#1E4034]" />
            <span className="hidden sm:inline">Directions</span>
          </a>

          {onViewOnMap && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onViewOnMap(place)
              }}
              aria-label="View on map"
              title="View on Map"
              className="btn-secondary-cream inline-flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full"
            >
              <Map className="h-3.5 w-3.5 text-[#1E4034]" />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              toggleVisited(place)
            }}
            aria-label={isVisited(place.id) ? 'Marked as visited' : 'Mark as visited'}
            title={isVisited(place.id) ? 'Visited (click to undo)' : 'Mark as Visited'}
            className={`inline-flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full border transition ${
              isVisited(place.id)
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-[#D8CCB2] bg-[#F6F3EB] text-[#10251F] hover:border-emerald-600 hover:bg-emerald-50'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleTripToggle}
            aria-label={inTrip ? 'Remove from trip' : 'Add to trip'}
            title={inTrip ? 'In Trip Planner' : 'Add to Trip Planner'}
            className={`inline-flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full border transition ${
              inTrip
                ? 'border-[#1E4034] bg-[#1E4034] text-[#F6F3EB]'
                : 'border-[#D8CCB2] bg-[#F6F3EB] text-[#10251F] hover:border-[#C69B60] hover:bg-[#E9DFC9]'
            }`}
          >
            {inTrip ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </article>
  )
}
