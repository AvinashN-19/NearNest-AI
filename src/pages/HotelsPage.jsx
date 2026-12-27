import { useState, useMemo } from 'react'
import {
  Map,
  LayoutGrid,
  Columns2,
  RefreshCw,
  Search,
  Info,
  MapPin,
  BedDouble,
} from 'lucide-react'
import LocationSearchBar from '../components/LocationSearchBar'
import PlaceCard from '../components/PlaceCard'
import InteractiveMap from '../components/InteractiveMap'
import CategoryIcon from '../components/CategoryIcon'
import {
  EmptyState,
  ErrorState,
  NoLocationState,
  PlaceCardSkeleton,
} from '../components/StateViews'
import { useApp } from '../context/AppContext'
import { useNearbyPlaces } from '../hooks/useNearbyPlaces'
import { DISTANCE_OPTIONS, HOTEL_CATEGORIES } from '../utils/constants'

export default function HotelsPage() {
  const { location, setLocation } = useApp()
  const [selectedType, setSelectedType] = useState('all')
  const [radiusKm, setRadiusKm] = useState(5)
  const [viewMode, setViewMode] = useState('split')
  const [filterText, setFilterText] = useState('')
  const [selectedPlace, setSelectedPlace] = useState(null)

  const { places, loading, error, retry } = useNearbyPlaces({
    location,
    group: 'hotels',
    radiusKm,
    enabled: Boolean(location),
  })

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase()
    return places.filter((p) => {
      if (selectedType !== 'all' && p.category !== selectedType) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        (p.address && p.address.toLowerCase().includes(q))
      )
    })
  }, [places, selectedType, filterText])

  const handleViewOnMap = (place) => {
    setSelectedPlace(place)
    if (viewMode === 'list') setViewMode('split')
    if (window.innerWidth < 1024) {
      setViewMode('map')
      window.scrollTo({ top: 180, behavior: 'smooth' })
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pt-26 pb-20 sm:px-6 lg:px-8">
      <div className="border-b border-[#DFD4BC] pb-7">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C69B60]">
          Stays & Retreats
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold text-[#10251F] sm:text-5xl">
          Hotels & Places to Stay
        </h1>
        {location && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-[#58655E]">
            <MapPin className="h-4 w-4 text-[#C69B60]" />
            Showing accommodation mapped on OpenStreetMap within {radiusKm} km of{' '}
            <span className="font-semibold text-[#10251F]">{location.name}</span>
          </p>
        )}
      </div>

      <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#DFD4BC] bg-[#EFEADF] px-4 py-3 text-xs text-[#4C5852]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E4034]" />
        <p>
          NearNest AI is a discovery guide, not a booking platform. Rates, reviews, and
          availability are never fabricated — open each property’s official website or map
          link to verify details directly.
        </p>
      </div>

      {location && (
        <div className="mt-5">
          <LocationSearchBar compact />
        </div>
      )}

      {!location ? (
        <div className="mt-10">
          <NoLocationState
            title="Discover hotels, hostels & retreats"
            description="Set a destination to browse real accommodation mapped on OpenStreetMap."
            onQuickCity={setLocation}
          />
        </div>
      ) : (
        <>
          <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedType('all')}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold border transition ${
                selectedType === 'all'
                  ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                  : 'border-[#DFD4BC] bg-[#FFFDFA] text-[#35403B] hover:border-[#C69B60]'
              }`}
            >
              All Stays
            </button>
            {HOTEL_CATEGORIES.map((cat) => {
              const active = selectedType === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedType(cat.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold border transition ${
                    active
                      ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                      : 'border-[#DFD4BC] bg-[#FFFDFA] text-[#35403B] hover:border-[#C69B60]'
                  }`}
                >
                  <CategoryIcon
                    category={cat.id}
                    className={`h-3.5 w-3.5 ${active ? 'text-[#C69B60]' : 'text-[#1E4034]'}`}
                  />
                  {cat.label}
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#DFD4BC] bg-[#FFFDFA] p-3.5 sm:flex-row sm:items-center sm:justify-between shadow-[0_6px_22px_rgba(16,37,31,0.05)]">
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7771]" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter by name or street..."
                  className="w-full rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] py-2 pl-8.5 pr-3 text-xs text-[#242A27] placeholder:text-[#7A847E] focus:border-[#1E4034] focus:outline-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#55615B]">
                <span>Radius</span>
                <select
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-2.5 py-2 text-xs font-semibold text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                >
                  {DISTANCE_OPTIONS.map((km) => (
                    <option key={km} value={km}>
                      {km} km
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={retry}
                disabled={loading}
                className="btn-secondary-cream inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <span className="text-xs font-medium text-[#58655E]">
                {loading ? 'Loading...' : `${filtered.length} stays`}
              </span>
              <div className="inline-flex rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 transition ${
                    viewMode === 'list' ? 'bg-[#10251F] text-[#F6F3EB]' : 'text-[#55615B] hover:text-[#10251F]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">List</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('split')}
                  className={`hidden lg:inline-flex rounded-lg px-2.5 py-1.5 text-xs font-semibold items-center gap-1 transition ${
                    viewMode === 'split' ? 'bg-[#10251F] text-[#F6F3EB]' : 'text-[#55615B] hover:text-[#10251F]'
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  <span>Split</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('map')}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 transition ${
                    viewMode === 'map' ? 'bg-[#10251F] text-[#F6F3EB]' : 'text-[#55615B] hover:text-[#10251F]'
                  }`}
                >
                  <Map className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Map</span>
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8">
            {error && !loading ? (
              <ErrorState message={error} onRetry={retry} />
            ) : loading ? (
              <PlaceCardSkeleton count={6} />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={BedDouble}
                title="No accommodation found for this filter"
                description="Try expanding the radius or viewing All Stays."
              />
            ) : viewMode === 'map' ? (
              <InteractiveMap
                center={location}
                places={filtered}
                selectedPlace={selectedPlace}
                onSelectPlace={setSelectedPlace}
                heightClass="h-[600px] lg:h-[680px]"
              />
            ) : viewMode === 'split' ? (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <div className="grid gap-5 sm:grid-cols-2">
                    {filtered.map((place) => (
                      <PlaceCard
                        key={place.id}
                        place={place}
                        onViewOnMap={handleViewOnMap}
                        isSelected={selectedPlace?.id === place.id}
                      />
                    ))}
                  </div>
                </div>
                <div className="hidden lg:block lg:col-span-5">
                  <div className="sticky top-24">
                    <InteractiveMap
                      center={location}
                      places={filtered}
                      selectedPlace={selectedPlace}
                      onSelectPlace={setSelectedPlace}
                      heightClass="h-[calc(100vh-120px)] min-h-[500px]"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((place) => (
                  <PlaceCard
                    key={place.id}
                    place={place}
                    onViewOnMap={handleViewOnMap}
                    isSelected={selectedPlace?.id === place.id}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
