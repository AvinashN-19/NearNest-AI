import { useState, useMemo, useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import {
  Sparkles,
  Route,
  ArrowUp,
  ArrowDown,
  Trash2,
  Navigation,
  Wand2,
  Plus,
  Compass,
  MapPin,
  Info,
  RefreshCw,
} from 'lucide-react'
import LocationSearchBar from '../components/LocationSearchBar'
import PlaceCard from '../components/PlaceCard'
import InteractiveMap from '../components/InteractiveMap'
import CategoryIcon from '../components/CategoryIcon'
import ErrorBoundary from '../components/ErrorBoundary'
import TripWizard from '../components/trip/TripWizard'
import TripDashboard from '../components/trip/TripDashboard'
import TravelModeView from '../components/trip/TravelModeView'
import {
  EmptyState,
  ErrorState,
  NoLocationState,
  PlaceCardSkeleton,
} from '../components/StateViews'
import { useApp } from '../context/AppContext'
import { useNearbyPlaces } from '../hooks/useNearbyPlaces'
import { useActiveTrip } from '../hooks/useActiveTrip'
import { fetchNearbyPlaces } from '../services/overpassService'
import { fetchWeatherForecast } from '../services/weatherService'
import { generateSmartTrip } from '../utils/tripGenerator'
import {
  ALL_CATEGORY_META,
  BUDGET_OPTIONS,
  DISTANCE_OPTIONS,
  INTEREST_OPTIONS,
  TIME_OPTIONS,
} from '../utils/constants'
import {
  buildGoogleMapsDirectionsUrl,
  estimateTravelTimeLabel,
  formatDistance,
  haversineDistanceKm,
  optimizeRouteOrder,
} from '../utils/geo'
import { getSmartRecommendations } from '../utils/recommender'

export default function PlannerPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const initialTab =
    rawTab === 'smart' || rawTab === 'itinerary' || rawTab === 'ai' ? rawTab : 'ai'
  const [tab, setTab] = useState(initialTab)
  const [selectedMapPlace, setSelectedMapPlace] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [aiGenerating, setAiGenerating] = useState(false)
  const [aiError, setAiError] = useState(null)
  const [showWizard, setShowWizard] = useState(false)
  const [activeDayIndex, setActiveDayIndex] = useState(0)
  const [inTravelMode, setInTravelMode] = useState(false)

  const {
    location,
    setLocation,
    tripStops,
    tripMeta,
    setTripMeta,
    addToTrip,
    removeFromTrip,
    updateTripNote,
    reorderTripStops,
    clearTrip,
    preferences,
    updatePreferences,
    showToast,
    openPlaceDetails,
    travelMode,
  } = useApp()

  const activeTrip = useActiveTrip(showToast)

  useEffect(() => {
    const t = searchParams.get('tab')
    if (t === 'smart' || t === 'itinerary' || t === 'ai') setTab(t)
  }, [searchParams])

  const switchTab = (next) => {
    setTab(next)
    setSelectedMapPlace(null)
    setInTravelMode(false)
    setSearchParams({ tab: next })
  }

  const handleCreateAiTrip = async (form) => {
    setAiGenerating(true)
    setAiError(null)
    try {
      const dest = form.destination
      const radiusKm = form.days >= 3 ? 20 : 12

      const [placesRes, foodRes, hotelsRes, weatherRes] = await Promise.allSettled([
        fetchNearbyPlaces({
          lat: dest.lat,
          lon: dest.lon,
          radiusKm,
          group: 'places',
          category: 'all',
        }),
        form.interests.includes('food') || form.days >= 2
          ? fetchNearbyPlaces({
              lat: dest.lat,
              lon: dest.lon,
              radiusKm: Math.min(radiusKm, 10),
              group: 'restaurants',
            })
          : Promise.resolve([]),
        form.days >= 2
          ? fetchNearbyPlaces({
              lat: dest.lat,
              lon: dest.lon,
              radiusKm: Math.min(radiusKm, 12),
              group: 'hotels',
            })
          : Promise.resolve([]),
        fetchWeatherForecast(dest.lat, dest.lon, form.startDate, form.days),
      ])

      const placesList =
        placesRes.status === 'fulfilled' && Array.isArray(placesRes.value)
          ? placesRes.value
          : []
      const foodList =
        foodRes.status === 'fulfilled' && Array.isArray(foodRes.value)
          ? foodRes.value
          : []
      const hotelList =
        hotelsRes.status === 'fulfilled' && Array.isArray(hotelsRes.value)
          ? hotelsRes.value
          : []

      const seen = new Set()
      const candidates = [...placesList, ...foodList].filter((p) => {
        if (!p?.id || seen.has(p.id)) return false
        seen.add(p.id)
        return true
      })

      if (candidates.length === 0) {
        setAiError(
          `We couldn't find enough places around ${dest.name} right now. The free map server may be busy — please try again in a moment.`
        )
        return
      }

      const weatherByDate =
        weatherRes.status === 'fulfilled' ? weatherRes.value?.byDate || {} : {}

      const generated = generateSmartTrip({
        destination: dest,
        days: form.days,
        startDate: form.startDate,
        defaultStartTime: form.defaultStartTime,
        defaultEndTime: form.defaultEndTime,
        dayTimings: form.dayTimings,
        interests: form.interests,
        budget: form.budget,
        customBudget: form.customBudget,
        startLocation: form.startLocation,
        travelMode: form.travelMode,
        weatherByDate,
        candidates,
        hotelCandidates: hotelList,
      })

      activeTrip.saveTrip(generated)
      setActiveDayIndex(0)
      setShowWizard(false)
      setInTravelMode(false)
      showToast(`Your ${generated.daysCount}-day ${dest.name} trip is ready!`)
    } catch {
      setAiError(
        'Sorry, something went wrong while creating your trip. Please check your internet connection and try again.'
      )
    } finally {
      setAiGenerating(false)
    }
  }

  const wantsFood = preferences.interests.includes('food')
  const wantsStays = preferences.interests.includes('stays')
  const wantsPlaces =
    preferences.interests.length === 0 ||
    preferences.interests.some((i) => i !== 'food' && i !== 'stays')

  const placesQuery = useNearbyPlaces({
    location,
    group: 'places',
    radiusKm: preferences.maxDistanceKm,
    enabled: Boolean(location) && tab === 'smart' && wantsPlaces,
  })
  const foodQuery = useNearbyPlaces({
    location,
    group: 'restaurants',
    radiusKm: preferences.maxDistanceKm,
    enabled: Boolean(location) && tab === 'smart' && wantsFood,
  })
  const staysQuery = useNearbyPlaces({
    location,
    group: 'hotels',
    radiusKm: preferences.maxDistanceKm,
    enabled: Boolean(location) && tab === 'smart' && wantsStays,
  })

  const smartLoading =
    (wantsPlaces && placesQuery.loading) ||
    (wantsFood && foodQuery.loading) ||
    (wantsStays && staysQuery.loading)

  const smartError =
    (wantsPlaces && placesQuery.error) ||
    (wantsFood && foodQuery.error) ||
    (wantsStays && staysQuery.error)

  const combinedCandidates = useMemo(() => {
    const all = [
      ...(wantsPlaces ? placesQuery.places : []),
      ...(wantsFood ? foodQuery.places : []),
      ...(wantsStays ? staysQuery.places : []),
    ]
    const seen = new Set()
    return all.filter((item) => {
      if (seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
  }, [wantsPlaces, wantsFood, wantsStays, placesQuery.places, foodQuery.places, staysQuery.places])

  const recommendations = useMemo(
    () => getSmartRecommendations(combinedCandidates, preferences),
    [combinedCandidates, preferences]
  )

  const retrySmart = () => {
    if (wantsPlaces) placesQuery.retry()
    if (wantsFood) foodQuery.retry()
    if (wantsStays) staysQuery.retry()
  }

  const toggleInterest = (id) => {
    const current = preferences.interests || []
    const next = current.includes(id)
      ? current.filter((x) => x !== id)
      : [...current, id]
    updatePreferences({ interests: next })
  }

  const handleAddTopPicks = () => {
    const picks = recommendations.slice(0, 5)
    let added = 0
    const existingIds = new Set(tripStops.map((s) => s.id))
    picks.forEach((p) => {
      if (!existingIds.has(p.id)) {
        addToTrip(p)
        added++
      }
    })
    if (added > 0) {
      showToast(`Added ${added} smart pick${added > 1 ? 's' : ''} to your itinerary`)
      switchTab('itinerary')
    } else {
      showToast('Those top picks are already in your trip', 'neutral')
    }
  }

  const legs = useMemo(() => {
    return tripStops.map((stop, idx) => {
      if (idx === 0) {
        return location
          ? haversineDistanceKm(location.lat, location.lon, stop.lat, stop.lon)
          : null
      }
      const prev = tripStops[idx - 1]
      return haversineDistanceKm(prev.lat, prev.lon, stop.lat, stop.lon)
    })
  }, [tripStops, location])

  const totalDistanceKm = useMemo(
    () => legs.reduce((sum, d) => (d != null ? sum + d : sum), 0),
    [legs]
  )

  const moveStop = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= tripStops.length) return
    const copy = [...tripStops]
    const [moved] = copy.splice(index, 1)
    copy.splice(target, 0, moved)
    reorderTripStops(copy)
  }

  const handleOptimizeRoute = () => {
    if (tripStops.length < 3) {
      showToast('Add at least 3 stops to optimize order', 'neutral')
      return
    }
    reorderTripStops(optimizeRouteOrder(tripStops, location))
    showToast('Route reordered by nearest neighbor distance')
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pt-26 pb-20 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between border-b border-[#DFD4BC] pb-7">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C69B60]">
            Curate Your Journey
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold text-[#10251F] sm:text-5xl">
            Trip Planner & Smart Picks
          </h1>
          <p className="mt-2 text-sm text-[#58655E]">
            Organize your itinerary locally or discover transparent, rule-based
            recommendations from live OpenStreetMap data.
          </p>
          <Link
            to="/return"
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#C69B60] bg-[#10251F] px-4 py-2 text-xs font-bold text-[#F6F3EB] hover:bg-[#1E4034] transition"
          >
            <Compass className="h-3.5 w-3.5 text-[#C69B60]" />
            OFFLINE RETURN NAVIGATION
          </Link>
        </div>

        <div className="inline-flex flex-wrap w-fit rounded-full border border-[#DFD4BC] bg-[#EFEADF] p-1 gap-0.5">
          <button
            type="button"
            onClick={() => switchTab('ai')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === 'ai'
                ? 'bg-[#10251F] text-[#F6F3EB] shadow-sm'
                : 'text-[#4C5852] hover:text-[#10251F]'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5 text-[#C69B60]" />
            PLAN MY TRIP WITH AI
          </button>
          <button
            type="button"
            onClick={() => switchTab('itinerary')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === 'itinerary'
                ? 'bg-[#10251F] text-[#F6F3EB] shadow-sm'
                : 'text-[#4C5852] hover:text-[#10251F]'
            }`}
          >
            <Route className="h-3.5 w-3.5" />
            Trip Itinerary ({tripStops.length})
          </button>
          <button
            type="button"
            onClick={() => switchTab('smart')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === 'smart'
                ? 'bg-[#10251F] text-[#F6F3EB] shadow-sm'
                : 'text-[#4C5852] hover:text-[#10251F]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Smart Picks
          </button>
        </div>
      </div>

      {/* TAB 0: PLAN MY TRIP WITH AI */}
      {tab === 'ai' && (
        <div className="mt-8">
          <ErrorBoundary compact title="Trip Planner error" message="We couldn't display your trip right now. Your saved plan is still safe in local storage.">
            {aiError && (
              <div className="mb-5 rounded-2xl border border-[#C69B60]/50 bg-[#FAF1E2] px-5 py-3.5 text-sm text-[#5C3D18] flex items-center justify-between gap-3">
                <span>{aiError}</span>
                <button
                  type="button"
                  onClick={() => setAiError(null)}
                  className="text-xs font-semibold underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {inTravelMode && activeTrip.trip ? (
              <TravelModeView
                trip={activeTrip.trip}
                dayIndex={activeDayIndex}
                timer={activeTrip.timer}
                remainingSec={activeTrip.remainingSec}
                onStartTimer={activeTrip.startVisitTimer}
                onPauseTimer={activeTrip.pauseTimer}
                onResumeTimer={activeTrip.resumeTimer}
                onExtendTimer={activeTrip.extendTimer}
                onCompleteStop={activeTrip.markStopStatus}
                onSkipStop={activeTrip.markStopStatus}
                pendingAdjustment={activeTrip.pendingAdjustment}
                onAcceptAdjustment={activeTrip.acceptScheduleAdjustment}
                onRejectAdjustment={activeTrip.rejectScheduleAdjustment}
                settings={activeTrip.settings}
                onUpdateSettings={activeTrip.updateSettings}
                arrivalPrompt={activeTrip.arrivalPrompt}
                onDismissArrivalPrompt={activeTrip.dismissArrivalPrompt}
                onCheckArrival={activeTrip.checkArrival}
                onEndTrip={() => setInTravelMode(false)}
              />
            ) : activeTrip.trip && !showWizard ? (
              <TripDashboard
                trip={activeTrip.trip}
                activeDayIndex={activeDayIndex}
                setActiveDayIndex={setActiveDayIndex}
                onStartTrip={() => setInTravelMode(true)}
                onNewTrip={() => setShowWizard(true)}
                onUpdateDayRoute={activeTrip.updateDayRoute}
                onAddExpense={activeTrip.addExpense}
                onUpdateExpense={activeTrip.updateExpense}
                onDeleteExpense={activeTrip.deleteExpense}
                onUpdateTotalBudget={activeTrip.updateTotalBudget}
                onSelectStay={activeTrip.selectStay}
                isOnline={activeTrip.isOnline}
              />
            ) : (
              <TripWizard
                onCreateTrip={handleCreateAiTrip}
                generating={aiGenerating}
                onCancel={activeTrip.trip ? () => setShowWizard(false) : null}
              />
            )}
          </ErrorBoundary>
        </div>
      )}

      {/* TAB 1: ITINERARY */}
      {tab === 'itinerary' && (
        <div className="mt-8">
          {tripStops.length === 0 ? (
            <EmptyState
              icon={Route}
              title="Your itinerary is waiting"
              description="Tap the + button on any destination card in Explore, Hotels, Restaurants, or Smart Picks to craft your route."
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  <Link
                    to="/explore"
                    className="btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
                  >
                    <Compass className="h-4 w-4 text-[#C69B60]" />
                    Explore Places
                  </Link>
                  <button
                    type="button"
                    onClick={() => switchTab('smart')}
                    className="btn-secondary-cream inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
                  >
                    <Sparkles className="h-4 w-4 text-[#C69B60]" />
                    Get Smart Picks
                  </button>
                </div>
              }
            />
          ) : (
            <div className="grid gap-7 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-5">
                <div className="surface-card rounded-2xl p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex-1">
                      <label className="block text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#C69B60]">
                        Itinerary Title
                      </label>
                      <input
                        type="text"
                        value={tripMeta.title}
                        onChange={(e) =>
                          setTripMeta((prev) => ({ ...prev, title: e.target.value }))
                        }
                        className="mt-1 w-full bg-transparent font-display text-2xl font-bold text-[#10251F] border-b border-transparent focus:border-[#C69B60] focus:outline-none pb-0.5"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleOptimizeRoute}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#C69B60]/50 bg-[#EFEADF] px-3.5 py-2 text-xs font-semibold text-[#10251F] hover:bg-[#E9DFC9] transition"
                      >
                        <Wand2 className="h-3.5 w-3.5 text-[#C69B60]" />
                        Optimize Order
                      </button>
                      {!confirmClear ? (
                        <button
                          type="button"
                          onClick={() => setConfirmClear(true)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD4BC] bg-[#F6F3EB] px-3.5 py-2 text-xs font-medium text-[#58655E] hover:border-[#A84A3E]/50 hover:text-[#8E352B] transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Clear
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              clearTrip()
                              setConfirmClear(false)
                            }}
                            className="rounded-full bg-[#8E352B] px-3.5 py-2 text-xs font-semibold text-white"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClear(false)}
                            className="rounded-full border border-[#DFD4BC] px-3 py-2 text-xs text-[#58655E]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2.5 text-xs">
                    <span className="rounded-full bg-[#10251F] px-3 py-1 font-medium text-[#F6F3EB]">
                      {tripStops.length} {tripStops.length === 1 ? 'stop' : 'stops'}
                    </span>
                    {totalDistanceKm > 0 && (
                      <span className="rounded-full border border-[#DFD4BC] bg-[#EFEADF] px-3 py-1 text-[#242A27]">
                        Approx. total: <strong>{formatDistance(totalDistanceKm)}</strong>
                      </span>
                    )}
                    <span className="rounded-full border border-[#DFD4BC] px-3 py-1 text-[#64706A]">
                      Saved locally
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  {tripStops.map((stop, idx) => {
                    const meta = ALL_CATEGORY_META[stop.category] || { shortLabel: 'Place' }
                    const legKm = legs[idx]
                    const prevPoint = idx === 0 ? location : tripStops[idx - 1]
                    const legUrl = buildGoogleMapsDirectionsUrl(stop, {
                      travelMode,
                      navigate: false,
                      origin: idx === 0 ? null : prevPoint,
                    })
                    const legNavUrl = buildGoogleMapsDirectionsUrl(stop, {
                      travelMode,
                      navigate: true,
                    })
                    const isActive = selectedMapPlace?.id === stop.id

                    return (
                      <div key={stop.id}>
                        {legKm != null && (
                          <div className="mb-2 ml-6 flex items-center gap-2 text-[11px] text-[#58655E]">
                            <span className="h-4 w-px bg-[#C69B60]" />
                            <span>
                              {idx === 0 ? 'From active location: ' : 'Next leg: '}
                              <strong className="text-[#10251F]">
                                {formatDistance(legKm)}
                              </strong>{' '}
                              {estimateTravelTimeLabel(legKm) &&
                                `(${estimateTravelTimeLabel(legKm)})`}
                            </span>
                          </div>
                        )}

                        <div
                          className={`surface-card rounded-2xl p-5 transition ${
                            isActive ? 'border-[#C69B60] ring-2 ring-[#C69B60]/25' : ''
                          }`}
                        >
                          <div className="flex items-start gap-4">
                            <button
                              type="button"
                              onClick={() => setSelectedMapPlace(stop)}
                              title="Focus on map"
                              className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full bg-[#10251F] font-display text-sm font-bold text-[#E9DFC9] shadow hover:bg-[#1E4034] transition"
                            >
                              {idx + 1}
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openPlaceDetails(stop)}
                                  className="text-left focus:outline-none"
                                >
                                  <h3 className="font-display text-xl font-bold text-[#10251F] hover:text-[#1E4034] transition">
                                    {stop.name}
                                  </h3>
                                </button>
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#EFEADF] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#10251F]">
                                  <CategoryIcon category={stop.category} className="h-3 w-3 text-[#1E4034]" />
                                  {meta.shortLabel}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-[#64706A]">
                                {stop.address || `${stop.lat.toFixed(4)}, ${stop.lon.toFixed(4)}`}
                              </p>

                              <input
                                type="text"
                                value={stop.note || ''}
                                onChange={(e) => updateTripNote(stop.id, e.target.value)}
                                placeholder="Add a travel note (e.g., golden hour visit)..."
                                className="mt-3 w-full rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-3 py-1.5 text-xs text-[#242A27] placeholder:text-[#7D8781] focus:border-[#1E4034] focus:outline-none"
                              />

                              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openPlaceDetails(stop)}
                                  className="btn-secondary-cream inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold"
                                >
                                  <Info className="h-3 w-3 text-[#1E4034]" />
                                  View Details
                                </button>
                                <a
                                  href={legNavUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn-primary inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold"
                                >
                                  <Navigation className="h-3 w-3 text-[#C69B60]" />
                                  Start Navigation
                                </a>
                                <a
                                  href={legUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn-secondary-cream inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold"
                                >
                                  Get Directions
                                </a>
                                <button
                                  type="button"
                                  onClick={() => setSelectedMapPlace(stop)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#58655E] hover:text-[#10251F]"
                                >
                                  <MapPin className="h-3 w-3 text-[#C69B60]" />
                                  Focus Map
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-col gap-1">
                              <button
                                type="button"
                                onClick={() => moveStop(idx, -1)}
                                disabled={idx === 0}
                                aria-label="Move stop up"
                                className="rounded-lg border border-[#DFD4BC] bg-[#F6F3EB] p-1.5 text-[#35403B] hover:bg-[#E9DFC9] disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveStop(idx, 1)}
                                disabled={idx === tripStops.length - 1}
                                aria-label="Move stop down"
                                className="rounded-lg border border-[#DFD4BC] bg-[#F6F3EB] p-1.5 text-[#35403B] hover:bg-[#E9DFC9] disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeFromTrip(stop.id)}
                                aria-label="Remove stop"
                                className="rounded-lg border border-[#DFD4BC] bg-[#F6F3EB] p-1.5 text-[#8E352B] hover:bg-[#F9EAE8]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="sticky top-24">
                  <InteractiveMap
                    center={location || tripStops[0]}
                    places={tripStops}
                    selectedPlace={selectedMapPlace}
                    onSelectPlace={setSelectedMapPlace}
                    showRouteLine
                    numberedStops
                    heightClass="h-[480px] lg:h-[calc(100vh-125px)]"
                  />
                  <p className="mt-2.5 text-[11px] text-[#64706A]">
                    Dashed line shows straight-line stop order. Use Start Navigation or
                    Get Directions for live Google Maps routing.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SMART RECOMMENDATIONS */}
      {tab === 'smart' && (
        <div className="mt-8 space-y-6">
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#DFD4BC] bg-[#EFEADF] px-4 py-3 text-xs text-[#4C5852]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E4034]" />
            <p>
              <strong className="text-[#10251F]">Smart Recommendations (Rule-Based):</strong>{' '}
              Ranked client-side using your selected interests, budget preference,
              available time, distance, and completeness of OpenStreetMap data — not
              AI-generated.
            </p>
          </div>

          {!location ? (
            <NoLocationState
              title="Set your destination for smart recommendations"
              description="Choose a city so we can fetch live OpenStreetMap places and match them to your preferences."
              onQuickCity={setLocation}
            />
          ) : (
            <>
              <LocationSearchBar compact />

              <div className="surface-card rounded-3xl p-6 sm:p-7 space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#10251F]">
                    1. Select Your Interests
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64706A]">
                    Prioritise matching OpenStreetMap destination categories.
                  </p>
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    {INTEREST_OPTIONS.map((opt) => {
                      const active = preferences.interests.includes(opt.id)
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleInterest(opt.id)}
                          className={`rounded-full px-4 py-2 text-xs font-semibold border transition ${
                            active
                              ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                              : 'border-[#DFD4BC] bg-[#F6F3EB] text-[#35403B] hover:border-[#C69B60]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="grid gap-5 md:grid-cols-3 pt-2 border-t border-[#ECE4D3]">
                  <div>
                    <label className="block text-sm font-semibold text-[#10251F]">
                      2. Budget Preference
                    </label>
                    <select
                      value={preferences.budget}
                      onChange={(e) => updatePreferences({ budget: e.target.value })}
                      className="mt-2 w-full rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-3.5 py-2.5 text-xs font-medium text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                    >
                      {BUDGET_OPTIONS.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1.5 text-[11px] text-[#64706A]">
                      {BUDGET_OPTIONS.find((b) => b.id === preferences.budget)?.desc}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-[#10251F]">
                      3. Available Time
                    </label>
                    <select
                      value={preferences.availableTime}
                      onChange={(e) => updatePreferences({ availableTime: e.target.value })}
                      className="mt-2 w-full rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-3.5 py-2.5 text-xs font-medium text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                    >
                      {TIME_OPTIONS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label} — {t.desc}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-[#10251F]">
                      4. Preferred Distance ({preferences.maxDistanceKm} km)
                    </label>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {DISTANCE_OPTIONS.map((km) => (
                        <button
                          key={km}
                          type="button"
                          onClick={() => updatePreferences({ maxDistanceKm: km })}
                          className={`flex-1 rounded-xl border py-2 text-xs font-semibold transition ${
                            preferences.maxDistanceKm === km
                              ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                              : 'border-[#DFD4BC] bg-[#F6F3EB] text-[#35403B] hover:border-[#C69B60]'
                          }`}
                        >
                          {km} km
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#10251F]">
                    Smart Recommendations near {location.name}
                  </h2>
                  <p className="text-xs text-[#64706A]">
                    {smartLoading
                      ? 'Evaluating live OpenStreetMap places...'
                      : `${recommendations.length} ranked suggestions matching your preferences`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={retrySmart}
                    disabled={smartLoading}
                    className="btn-secondary-cream inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${smartLoading ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  {recommendations.length > 0 && (
                    <button
                      type="button"
                      onClick={handleAddTopPicks}
                      className="btn-primary inline-flex items-center gap-1.5 rounded-full px-4.5 py-2 text-xs font-semibold"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#C69B60]" />
                      Add Top 5 to Trip
                    </button>
                  )}
                </div>
              </div>

              {smartError && !smartLoading ? (
                <ErrorState message={smartError} onRetry={retrySmart} />
              ) : smartLoading ? (
                <PlaceCardSkeleton count={6} />
              ) : recommendations.length === 0 ? (
                <EmptyState
                  icon={Sparkles}
                  title="No recommendations found inside this radius"
                  description="Try increasing your preferred travel distance or selecting additional interests."
                />
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {recommendations.map((place) => (
                    <PlaceCard key={place.id} place={place} showMatchInfo />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
