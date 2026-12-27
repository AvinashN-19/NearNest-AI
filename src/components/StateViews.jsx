import { Compass, RefreshCw, AlertTriangle, MapPinOff } from 'lucide-react'
import LocationSearchBar from './LocationSearchBar'

export function PlaceCardSkeleton({ count = 6 }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="surface-card overflow-hidden rounded-2xl"
        >
          <div className="h-56 w-full skeleton-cream" />
          <div className="p-5 space-y-3">
            <div className="h-5 w-3/4 rounded-md skeleton-cream" />
            <div className="h-3 w-full rounded-md skeleton-cream" />
            <div className="h-3 w-11/12 rounded-md skeleton-cream" />
            <div className="h-3 w-2/3 rounded-md skeleton-cream" />
            <div className="pt-3 flex gap-2">
              <div className="h-9 flex-1 rounded-full skeleton-cream" />
              <div className="h-9 flex-1 rounded-full skeleton-cream" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="surface-card flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#C69B60]/40 bg-[#FAF1E2] text-[#9E6E2E]">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h3 className="mt-5 font-display text-2xl font-bold text-[#10251F]">
        Couldn’t load OpenStreetMap data
      </h3>
      <p className="mt-2 max-w-md text-sm text-[#58655E]">
        {message ||
          'The public Overpass API may be temporarily busy. Please wait a moment and try again.'}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn-primary mt-6 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
        >
          <RefreshCw className="h-4 w-4" />
          Retry Request
        </button>
      )}
    </div>
  )
}

export function EmptyState({
  icon: Icon = Compass,
  title = 'No places found nearby',
  description = 'Try expanding the search radius or choosing a different category.',
  action,
}) {
  return (
    <div className="surface-card flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#DFD4BC] bg-[#E9DFC9]/65 text-[#10251F]">
        <Icon className="h-7 w-7" />
      </div>
      <h3 className="mt-5 font-display text-2xl font-bold text-[#10251F]">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-[#58655E]">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function NoLocationState({ title, description, onQuickCity }) {
  const quickCities = [
    { name: 'Kyoto', country: 'Japan', city: 'Kyoto', state: 'Kyoto', lat: 35.0116, lon: 135.7681 },
    { name: 'Lisbon', country: 'Portugal', city: 'Lisbon', state: 'Lisbon', lat: 38.7223, lon: -9.1393 },
    { name: 'Banff', country: 'Canada', city: 'Banff', state: 'Alberta', lat: 51.1784, lon: -115.5708 },
    { name: 'Munnar', country: 'India', city: 'Munnar', state: 'Kerala', lat: 10.0889, lon: 77.0595 },
  ]

  return (
    <div className="surface-card rounded-3xl px-6 py-14 sm:px-10 text-center">
      <div className="mx-auto flex h-15 w-15 items-center justify-center rounded-full border border-[#C69B60]/40 bg-[#E9DFC9]/70 text-[#10251F]">
        <MapPinOff className="h-7 w-7" />
      </div>
      <h2 className="mt-5 font-display text-3xl font-bold text-[#10251F]">
        {title || 'Set a destination to begin'}
      </h2>
      <p className="mx-auto mt-2 max-w-lg text-sm text-[#58655E]">
        {description ||
          'Detect your current location or search any city below to uncover real places, stays, and experiences.'}
      </p>

      <div className="mx-auto mt-8 max-w-2xl">
        <LocationSearchBar compact />
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-2 text-xs text-[#64706A]">
        <span>Featured destinations:</span>
        {quickCities.map((city) => (
          <button
            key={city.name}
            type="button"
            onClick={() =>
              onQuickCity?.({
                name: city.name,
                subtitle: city.country,
                displayName: `${city.name}, ${city.country}`,
                city: city.city,
                state: city.state,
                country: city.country,
                lat: city.lat,
                lon: city.lon,
                source: 'preset',
              })
            }
            className="rounded-full border border-[#D8CCB2] bg-[#F6F3EB] px-3.5 py-1.5 font-medium text-[#10251F] hover:border-[#C69B60] hover:bg-[#E9DFC9] transition"
          >
            {city.name}
          </button>
        ))}
      </div>
    </div>
  )
}
