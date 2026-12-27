import { useState, useMemo, useEffect } from 'react'
import {
  Map as MapIcon,
  LayoutGrid,
  Columns2,
  RefreshCw,
  Search,
  MapPin,
  Utensils,
} from 'lucide-react'
import LocationSearchBar from '../components/LocationSearchBar'
import PlaceCard from '../components/PlaceCard'
import InteractiveMap from '../components/InteractiveMap'
import CategoryIcon from '../components/CategoryIcon'
import TravelModeBar from '../components/TravelModeBar'
import ErrorBoundary from '../components/ErrorBoundary'
import {
  EmptyState,
  ErrorState,
  NoLocationState,
  PlaceCardSkeleton,
} from '../components/StateViews'
import { useApp } from '../context/AppContext'
import { useNearbyPlaces } from '../hooks/useNearbyPlaces'
import { DISTANCE_OPTIONS, FOOD_CATEGORIES } from '../utils/constants'
import { hasValidCoords } from '../utils/geo'

export default function RestaurantsPage() {
  const { location, setLocation } = useApp()
  const validLocation = hasValidCoords(location) ? location : null
  const [selectedType, setSelectedType] = useState('all')
  const [cuisineFilter, setCuisineFilter] = useState('all')
  const [radiusKm, setRadiusKm] = useState(3)
  const [viewMode, setViewMode] = useState('split')
  const [filterText, setFilterText] = useState('')
  const [selectedPlace, setSelectedPlace] = useState(null)

  useEffect(() => {
    setSelectedPlace(null)
    setCuisineFilter('all')
  }, [validLocation?.lat, validLocation?.lon])

  const { places, loading, error, retry } = useNearbyPlaces({
    location: validLocation,
    group: 'restaurants',
    radiusKm,
    enabled: Boolean(validLocation),
  })

  const safePlaces = useMemo(() => {
    if (!Array.isArray(places)) return []
    return places.filter(
      (p) =>
        p &&
        typeof p === 'object' &&
        typeof p.name === 'string' &&
        p.name.trim().length > 0 &&
        hasValidCoords(p)
    )
  }, [places])

  const categoryCounts = useMemo(() => {
    const counts = { all: safePlaces.length }
    safePlaces.forEach((p) => {
      const cat = typeof p.category === 'string' ? p.category : 'restaurant'
      counts[cat] = (counts[cat] || 0) + 1
    })
    return counts
  }, [safePlaces])

  const availableCuisines = useMemo(() => {
    const counts = new Map()
    safePlaces.forEach((p) => {
      if (typeof p.cuisine !== 'string' || !p.cuisine.trim()) return
      p.cuisine.split(',').forEach((raw) => {
        const c = raw.trim()
        if (c) counts.set(c, (counts.get(c) || 0) + 1)
      })
    })
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([name]) => name)
  }, [safePlaces])

  const filtered = useMemo(() => {
    const q = (filterText || '').trim().toLowerCase()
    const cuisineQ = (cuisineFilter || 'all').toLowerCase()
    return safePlaces.filter((p) => {
      const cat = typeof p.category === 'string' ? p.category : 'restaurant'
      const name = (p.name || '').toLowerCase()
      const cuisine = typeof p.cuisine === 'string' ? p.cuisine.toLowerCase() : ''
      const address = typeof p.address === 'string' ? p.address.toLowerCase() : ''
      if (selectedType !== 'all' && cat !== selectedType) return false
      if (cuisineFilter !== 'all' && !cuisine.includes(cuisineQ)) {
        return false
      }
      if (!q) return true
      return (
        name.includes(q) ||
        cuisine.includes(q) ||
        address.includes(q) ||
        cat.toLowerCase().includes(q)
      )
    })
  }, [safePlaces, selectedType, cuisineFilter, filterText])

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
          Dining, Cafés & Bakeries
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold text-[#10251F] sm:text-5xl">
          Restaurants & Cafés
        </h1>
        {validLocation && (
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-[#58655E]">
            <MapPin className="h-4 w-4 text-[#C69B60]" />
            Real eateries mapped on OpenStreetMap within {radiusKm} km of{' '}
            <span className="font-semibold text-[#10251F]">{validLocation.name || 'your location'}</span>
          </p>
        )}
      </div>

      {validLocation && (
        <div className="mt-6">
          <LocationSearchBar compact />
        </div>
      )}

      {!validLocation ? (
        <div className="mt-10">
          <NoLocationState
            title="Discover restaurants, cafés & bakeries near you"
            description="Detect your current location or search a destination to fetch real eateries, pizzerias, coffee shops, fast food, food courts, and bakeries from OpenStreetMap."
            onQuickCity={setLocation}
          />
        </div>
      ) : (
        <>
          {/* Category Filter Pills */}
          <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedType('all')}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold border transition ${
                selectedType === 'all'
                  ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB] shadow-sm'
                  : 'border-[#DFD4BC] bg-[#FFFDFA] text-[#35403B] hover:border-[#C69B60]'
              }`}
            >
              <span>All</span>
              {!loading && safePlaces.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    selectedType === 'all'
                      ? 'bg-[#C69B60] text-[#10251F]'
                      : 'bg-[#EFEADF] text-[#58655E]'
                  }`}
                >
                  {categoryCounts.all}
                </span>
              )}
            </button>
            {FOOD_CATEGORIES.map((cat) => {
              const active = selectedType === cat.id
              const count = categoryCounts[cat.id] || 0
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedType(cat.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold border transition ${
                    active
                      ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB] shadow-sm'
                      : 'border-[#DFD4BC] bg-[#FFFDFA] text-[#35403B] hover:border-[#C69B60]'
                  }`}
                >
                  <CategoryIcon
                    category={cat.id}
                    className={`h-3.5 w-3.5 ${active ? 'text-[#C69B60]' : 'text-[#1E4034]'}`}
                  />
                  <span>{cat.label}</span>
                  {!loading && count > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        active
                          ? 'bg-[#C69B60] text-[#10251F]'
                          : 'bg-[#EFEADF] text-[#58655E]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Search, Filters & Travel Mode Toolbar */}
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#DFD4BC] bg-[#FFFDFA] p-3.5 shadow-[0_6px_22px_rgba(16,37,31,0.05)]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[180px] max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7771]" />
                  <input
                    type="text"
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    placeholder="Search restaurants, pizza, cuisine..."
                    aria-label="Search restaurants"
                    className="w-full rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] py-2 pl-8.5 pr-3 text-xs text-[#242A27] placeholder:text-[#7A847E] focus:border-[#1E4034] focus:outline-none"
                  />
                </div>

                {availableCuisines.length > 0 && (
                  <select
                    value={cuisineFilter}
                    onChange={(e) => setCuisineFilter(e.target.value)}
                    aria-label="Filter by cuisine"
                    className="rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-2.5 py-2 text-xs font-semibold text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                  >
                    <option value="all">All cuisines</option>
                    {availableCuisines.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                )}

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
                  {loading ? 'Loading...' : `${filtered.length} spots`}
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
                    <MapIcon className="h-3.5 w-3.5" />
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

          <div className="mt-8">
            {error && !loading ? (
              <ErrorState message={error} onRetry={retry} />
            ) : loading ? (
              <PlaceCardSkeleton count={6} />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={Utensils}
                title="No restaurants found for these filters"
                description={
                  safePlaces.length === 0
                    ? `We didn't find mapped eateries within ${radiusKm} km of ${validLocation?.name || 'this area'}. Try expanding the search radius.`
                    : 'Try resetting your category, cuisine, or search query to see all nearby eateries.'
                }
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    {radiusKm < 20 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRadiusKm(radiusKm < 5 ? 5 : radiusKm < 10 ? 10 : 20)
                        }
                        className="btn-primary rounded-full px-5 py-2.5 text-xs font-semibold"
                      >
                        Expand to {radiusKm < 5 ? 5 : radiusKm < 10 ? 10 : 20} km
                      </button>
                    )}
                    {(selectedType !== 'all' || cuisineFilter !== 'all' || filterText) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedType('all')
                          setCuisineFilter('all')
                          setFilterText('')
                        }}
                        className="btn-secondary-cream rounded-full px-5 py-2.5 text-xs font-semibold"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                }
              />
            ) : viewMode === 'map' ? (
              <ErrorBoundary compact title="Map view unavailable" message="The interactive map couldn't render right now. Switch back to List view to keep browsing restaurants.">
                <InteractiveMap
                  center={validLocation}
                  places={filtered}
                  selectedPlace={selectedPlace}
                  onSelectPlace={setSelectedPlace}
                  heightClass="h-[600px] lg:h-[680px]"
                />
              </ErrorBoundary>
            ) : viewMode === 'split' ? (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <div className="grid gap-5 sm:grid-cols-2">
                    {filtered.map((place, idx) => (
                      <PlaceCard
                        key={place.id || `${place.name}_${idx}`}
                        place={place}
                        onViewOnMap={handleViewOnMap}
                        isSelected={selectedPlace?.id === place.id}
                      />
                    ))}
                  </div>
                </div>
                <div className="hidden lg:block lg:col-span-5">
                  <div className="sticky top-24">
                    <ErrorBoundary compact title="Map temporarily unavailable" message="You can still browse all restaurant cards on the left.">
                      <InteractiveMap
                        center={validLocation}
                        places={filtered}
                        selectedPlace={selectedPlace}
                        onSelectPlace={setSelectedPlace}
                        heightClass="h-[calc(100vh-120px)] min-h-[500px]"
                      />
                    </ErrorBoundary>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((place, idx) => (
                  <PlaceCard
                    key={place.id || `${place.name}_${idx}`}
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
