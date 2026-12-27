import { useState, useMemo, useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import {
  Map,
  LayoutGrid,
  Columns2,
  RefreshCw,
  Search,
  Sparkles,
  MapPin,
} from 'lucide-react'
import LocationSearchBar from '../components/LocationSearchBar'
import PlaceCard from '../components/PlaceCard'
import InteractiveMap from '../components/InteractiveMap'
import CategoryIcon from '../components/CategoryIcon'
import TravelModeBar from '../components/TravelModeBar'
import {
  EmptyState,
  ErrorState,
  NoLocationState,
  PlaceCardSkeleton,
} from '../components/StateViews'
import { useApp } from '../context/AppContext'
import { useNearbyPlaces } from '../hooks/useNearbyPlaces'
import { DISTANCE_OPTIONS, PLACE_CATEGORIES } from '../utils/constants'

export default function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { location, setLocation } = useApp()

  const initialCat = searchParams.get('category') || 'all'
  const [category, setCategory] = useState(initialCat)
  const [radiusKm, setRadiusKm] = useState(5)
  const [viewMode, setViewMode] = useState('split')
  const [filterText, setFilterText] = useState('')
  const [selectedPlace, setSelectedPlace] = useState(null)

  useEffect(() => {
    const paramCat = searchParams.get('category') || 'all'
    if (paramCat !== category) setCategory(paramCat)
  }, [searchParams])

  const handleCategoryChange = (nextCat) => {
    setCategory(nextCat)
    setSelectedPlace(null)
    if (nextCat === 'all') setSearchParams({})
    else setSearchParams({ category: nextCat })
  }

  const { places, loading, error, retry } = useNearbyPlaces({
    location,
    group: 'places',
    category,
    radiusKm,
    enabled: Boolean(location),
  })

  const filteredPlaces = useMemo(() => {
    const q = filterText.trim().toLowerCase()
    if (!q) return places
    return places.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.address && p.address.toLowerCase().includes(q)) ||
        p.category.toLowerCase().includes(q)
    )
  }, [places, filterText])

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
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between border-b border-[#DFD4BC] pb-7">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C69B60]">
            Live Destination Explorer
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold text-[#10251F] sm:text-5xl">
            Explore Nearby Places
          </h1>
          {location ? (
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-[#58655E]">
              <MapPin className="h-4 w-4 text-[#C69B60]" />
              Showing live results within {radiusKm} km of{' '}
              <span className="font-semibold text-[#10251F]">{location.name}</span>
              {location.subtitle ? ` (${location.subtitle})` : ''}
            </p>
          ) : (
            <p className="mt-2 text-sm text-[#58655E]">
              Detect your location or search a destination to explore attractions nearby.
            </p>
          )}
        </div>

        <Link
          to="/planner?tab=smart"
          className="inline-flex w-fit items-center gap-2 rounded-full border border-[#C69B60]/50 bg-[#EFEADF] px-5 py-2.5 text-xs font-semibold text-[#10251F] hover:bg-[#E9DFC9] transition"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#C69B60]" />
          Smart Recommendations
        </Link>
      </div>

      {location && (
        <div className="mt-6">
          <LocationSearchBar compact />
        </div>
      )}

      {!location ? (
        <div className="mt-10">
          <NoLocationState onQuickCity={setLocation} />
        </div>
      ) : (
        <>
          {/* Category Chips */}
          <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
            <button
              type="button"
              onClick={() => handleCategoryChange('all')}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold border transition ${
                category === 'all'
                  ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB] shadow-sm'
                  : 'border-[#DFD4BC] bg-[#FFFDFA] text-[#35403B] hover:border-[#C69B60] hover:bg-[#EFEADF]'
              }`}
            >
              All Categories
            </button>
            {PLACE_CATEGORIES.map((cat) => {
              const active = category === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold border transition ${
                    active
                      ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB] shadow-sm'
                      : 'border-[#DFD4BC] bg-[#FFFDFA] text-[#35403B] hover:border-[#C69B60] hover:bg-[#EFEADF]'
                  }`}
                >
                  <CategoryIcon
                    category={cat.id}
                    className={`h-3.5 w-3.5 ${active ? 'text-[#C69B60]' : 'text-[#1E4034]'}`}
                  />
                  {cat.shortLabel}
                </button>
              )
            })}
          </div>

          {/* Toolbar */}
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#DFD4BC] bg-[#FFFDFA] p-3.5 shadow-[0_6px_22px_rgba(16,37,31,0.05)]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[180px] max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7771]" />
                  <input
                    type="text"
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    placeholder="Filter loaded places..."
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
                  {loading ? 'Loading...' : `${filteredPlaces.length} results`}
                </span>
                <div className="inline-flex rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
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
                    aria-label="Split view"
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
                    aria-label="Map view"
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

            <div className="flex flex-wrap items-center gap-2 border-t border-[#ECE4D3] pt-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E7A74]">
                Travel mode:
              </span>
              <TravelModeBar compact />
            </div>
          </div>

          {/* Results Area */}
          <div className="mt-8">
            {error && !loading ? (
              <ErrorState message={error} onRetry={retry} />
            ) : loading ? (
              <PlaceCardSkeleton count={6} />
            ) : filteredPlaces.length === 0 ? (
              <EmptyState
                title="No matching places in this area"
                description={`Try expanding your search radius beyond ${radiusKm} km or switching to All Categories.`}
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    {radiusKm < 20 && (
                      <button
                        type="button"
                        onClick={() => setRadiusKm(Math.min(20, radiusKm * 2))}
                        className="btn-primary rounded-full px-5 py-2.5 text-xs font-semibold"
                      >
                        Expand to {Math.min(20, radiusKm * 2)} km
                      </button>
                    )}
                    {category !== 'all' && (
                      <button
                        type="button"
                        onClick={() => handleCategoryChange('all')}
                        className="btn-secondary-cream rounded-full px-5 py-2.5 text-xs font-semibold"
                      >
                        Show All Categories
                      </button>
                    )}
                  </div>
                }
              />
            ) : viewMode === 'map' ? (
              <InteractiveMap
                center={location}
                places={filteredPlaces}
                selectedPlace={selectedPlace}
                onSelectPlace={setSelectedPlace}
                heightClass="h-[600px] lg:h-[680px]"
              />
            ) : viewMode === 'split' ? (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <div className="grid gap-5 sm:grid-cols-2">
                    {filteredPlaces.map((place) => (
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
                      places={filteredPlaces}
                      selectedPlace={selectedPlace}
                      onSelectPlace={setSelectedPlace}
                      heightClass="h-[calc(100vh-120px)] min-h-[500px]"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredPlaces.map((place) => (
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
