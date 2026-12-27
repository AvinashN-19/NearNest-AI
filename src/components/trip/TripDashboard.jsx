import { useState, useEffect, useMemo } from 'react'
import {
  Play,
  Share2,
  FileDown,
  Copy,
  Check,
  Calendar,
  MapPin,
  Clock,
  Utensils,
  Coffee,
  CloudRain,
  Sun,
  Cloud,
  CloudLightning,
  Wallet,
  RotateCcw,
  WifiOff,
  Navigation,
  Info,
  AlertCircle,
  Plus,
  Pencil,
  Trash2,
  BedDouble,
  ExternalLink,
} from 'lucide-react'
import InteractiveMap from '../InteractiveMap'
import ErrorBoundary from '../ErrorBoundary'
import { EntryTicketCardStrip } from '../EntryFeeInfo'
import { isTicketRelevantPlace } from '../../utils/entryFee'
import { fetchDayRoute } from '../../services/routingService'
import { usePlaceEnrichment } from '../../hooks/usePlaceEnrichment'
import {
  buildSafeSharePayload,
  buildTripSummaryText,
  openPrintableTripPdf,
} from '../../utils/tripPdf'
import { buildGoogleMapsDirectionsUrl } from '../../utils/geo'
import { useApp } from '../../context/AppContext'

function WeatherIcon({ icon, className = 'h-4 w-4' }) {
  if (icon === 'sun') return <Sun className={className} />
  if (icon === 'rain') return <CloudRain className={className} />
  if (icon === 'storm') return <CloudLightning className={className} />
  return <Cloud className={className} />
}

function StayCard({ stay, selected, onSelect, destination }) {
  const { data: enriched } = usePlaceEnrichment(stay, {
    locationContext: destination,
    eager: false,
  })
  const photo = enriched?.images?.[0]?.url || null
  return (
    <div
      className={`surface-card overflow-hidden rounded-2xl transition ${
        selected ? 'border-[#C69B60] ring-2 ring-[#C69B60]/35' : ''
      }`}
    >
      <div className="relative h-32 bg-[#10251F]">
        {photo ? (
          <img src={photo} alt={stay.name} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1E4034] to-[#10251F] text-[#C69B60]">
            <BedDouble className="h-8 w-8" />
          </div>
        )}
        <span className="absolute top-2.5 left-2.5 rounded-full bg-[#F6F3EB]/92 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#10251F]">
          {stay.tierLabel}
        </span>
      </div>
      <div className="p-4 space-y-2">
        <h4 className="font-display text-base font-bold text-[#10251F] line-clamp-1">
          {stay.name}
        </h4>
        <p className="text-[11.5px] text-[#58655E]">
          {stay.category.replace('_', ' ')} · {stay.distFromAttractionsKm} km from planned places
        </p>
        {stay.address && <p className="truncate text-[11px] text-[#6E7A74]">{stay.address}</p>}
        <p className="text-[10.5px] italic text-[#7A847E]">
          Price per night not verified — check directly.
        </p>
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onSelect(stay.id)}
            className={`flex-1 rounded-full py-1.5 text-xs font-semibold transition ${
              selected
                ? 'bg-[#1E4034] text-[#F6F3EB]'
                : 'border border-[#D8CCB2] bg-[#F6F3EB] text-[#10251F] hover:border-[#C69B60]'
            }`}
          >
            {selected ? 'Selected Stay' : 'Choose Stay'}
          </button>
          {stay.website && (
            <a
              href={stay.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-full border border-[#D8CCB2] bg-[#FFFDFA] text-[#10251F] hover:bg-[#EFEADF]"
              title="Open website"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  )
}

export default function TripDashboard({
  trip,
  activeDayIndex,
  setActiveDayIndex,
  onStartTrip,
  onNewTrip,
  onUpdateDayRoute,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onUpdateTotalBudget,
  onSelectStay,
  isOnline,
}) {
  const { showToast, openPlaceDetails } = useApp()
  const [routeLoading, setRouteLoading] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [copiedKey, setCopiedKey] = useState(null)
  const [selectedStop, setSelectedStop] = useState(null)

  // Simple manual spending form state
  const [expAmount, setExpAmount] = useState('')
  const [expNote, setExpNote] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editAmount, setEditAmount] = useState('')
  const [editNote, setEditNote] = useState('')
  const [hideStays, setHideStays] = useState(false)

  const currentDay = trip?.dayPlans?.[activeDayIndex] || trip?.dayPlans?.[0]

  useEffect(() => {
    if (!currentDay || !isOnline || currentDay.route || currentDay.stops.length < 2) return
    let active = true
    setRouteLoading(true)
    fetchDayRoute(
      currentDay.stops,
      trip.travelMode === 'flexible' ? 'driving' : trip.travelMode
    )
      .then((routeData) => {
        if (active) onUpdateDayRoute(activeDayIndex, routeData)
      })
      .finally(() => {
        if (active) setRouteLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeDayIndex, currentDay?.stops?.length, isOnline, trip?.id])

  const progress = useMemo(() => {
    const allStops = (trip?.dayPlans || []).flatMap((d) => d.stops || [])
    const total = allStops.length
    const completed = allStops.filter((s) => s.status === 'completed').length
    const skipped = allStops.filter((s) => s.status === 'skipped').length
    const remaining = Math.max(0, total - completed - skipped)
    const pct = total > 0 ? Math.round(((completed + skipped) / total) * 100) : 0
    return { total, completed, skipped, remaining, pct }
  }, [trip])

  const expenses = Array.isArray(trip?.budget?.expenses) ? trip.budget.expenses : []
  const currency = trip?.budget?.currency || '₹'
  const totalBudget = Number(trip?.budget?.totalBudget) || 0
  const totalSpent = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  const moneyLeft = totalBudget - totalSpent

  const handleAddExpenseSubmit = (e) => {
    e.preventDefault()
    if (!expAmount || Number(expAmount) <= 0) return
    onAddExpense(expAmount, expNote)
    setExpAmount('')
    setExpNote('')
  }

  const startEdit = (item) => {
    setEditingId(item.id)
    setEditAmount(String(item.amount))
    setEditNote(item.note || '')
  }

  const saveEdit = (id) => {
    if (!editAmount || Number(editAmount) <= 0) return
    onUpdateExpense(id, editAmount, editNote)
    setEditingId(null)
  }

  const handleCopy = async (text, key, label) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      showToast(label)
      setTimeout(() => setCopiedKey(null), 2000)
    } catch {
      showToast('Could not copy automatically.', 'neutral')
    }
  }

  if (!trip || !currentDay) return null

  const sharePayload = buildSafeSharePayload(trip)
  const shareUrl = `${window.location.origin}${window.location.pathname}#/planner?tab=ai&shared=${encodeURIComponent(sharePayload)}`

  return (
    <div className="space-y-6">
      {!isOnline && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#C69B60]/50 bg-[#FAF1E2] px-4 py-3 text-xs text-[#5C3D18]">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-[#9E6E2E]" />
          <p>
            <strong>Offline mode:</strong> Your saved trip, timings, spending tracker, and
            progress are still available. Live maps, weather, and routes need internet.
          </p>
        </div>
      )}

      {/* Hero Header */}
      <div className="overflow-hidden rounded-3xl bg-[#10251F] p-6 sm:p-8 text-[#F6F3EB] shadow-[0_20px_50px_rgba(16,37,31,0.22)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C69B60]">
              Your Trip Plan
            </p>
            <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold">
              {trip.title}
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#E9DFC9]/85">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#C69B60]" />
                {trip.destination?.name}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#C69B60]" />
                {trip.daysCount} {trip.daysCount === 1 ? 'Day' : 'Days'} · Starts {trip.startDate}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#C69B60]" />
                {currentDay.startTime} – {currentDay.finishTime}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onStartTrip}
              className="btn-gold inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold"
            >
              <Play className="h-4 w-4 fill-current" />
              Start My Trip
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShareOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E9DFC9]/30 bg-white/8 px-4 py-2.5 text-xs font-semibold text-[#F6F3EB] hover:bg-white/15"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share Trip
              </button>
              {shareOpen && (
                <div className="absolute right-0 z-30 mt-2 w-60 rounded-2xl border border-[#DFD4BC] bg-[#FFFDFA] p-2 text-[#242A27] shadow-2xl">
                  <button
                    type="button"
                    onClick={() => handleCopy(buildTripSummaryText(trip), 'full', 'Full trip copied!')}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#EFEADF]"
                  >
                    {copiedKey === 'full' ? <Check className="h-3.5 w-3.5 text-[#1E4034]" /> : <Copy className="h-3.5 w-3.5" />}
                    Copy full trip summary
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(buildTripSummaryText(trip, activeDayIndex), 'day', `Day ${currentDay.dayNumber} copied!`)
                    }
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#EFEADF]"
                  >
                    {copiedKey === 'day' ? <Check className="h-3.5 w-3.5 text-[#1E4034]" /> : <Copy className="h-3.5 w-3.5" />}
                    Share Day {currentDay.dayNumber} only
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(shareUrl, 'link', 'Safe share link copied (no GPS location)!')
                    }
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#EFEADF]"
                  >
                    {copiedKey === 'link' ? <Check className="h-3.5 w-3.5 text-[#1E4034]" /> : <Share2 className="h-3.5 w-3.5" />}
                    Copy safe share link
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (!openPrintableTripPdf(trip)) {
                  showToast('Please allow pop-ups to save PDF.', 'neutral')
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E9DFC9]/30 bg-white/8 px-4 py-2.5 text-xs font-semibold text-[#F6F3EB] hover:bg-white/15"
            >
              <FileDown className="h-3.5 w-3.5" />
              Download PDF
            </button>

            <button
              type="button"
              onClick={onNewTrip}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E9DFC9]/25 px-3.5 py-2.5 text-xs font-medium text-[#E9DFC9]/80 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Trip
            </button>
          </div>
        </div>

        {/* Progress Tracker */}
        <div className="mt-6 rounded-2xl bg-[#1E4034]/55 p-4 border border-[#E9DFC9]/14">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#F6F3EB]">
              Trip Progress · {progress.pct}% done
            </span>
            <span className="text-[#E9DFC9]/85">
              {progress.total} places · {progress.completed} completed · {progress.remaining} left
            </span>
          </div>
          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#10251F]/70">
            <div
              className="h-full rounded-full bg-[#C69B60] transition-all duration-500"
              style={{ width: `${progress.pct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Honest Time / Engine Note */}
      <div className="flex flex-col gap-1.5 rounded-2xl border border-[#DFD4BC] bg-[#EFEADF] px-4 py-3 text-xs text-[#4C5852]">
        <p className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E4034]" />
          <span>{trip.engineNote}</span>
        </p>
        {trip.trimmedForTime > 0 && (
          <p className="ml-6 text-[11.5px] font-medium text-[#1E4034]">
            Some places were left out so your trip finishes inside your chosen start and
            end times.
          </p>
        )}
      </div>

      {/* Multi-Day Stay Suggestions */}
      {trip.daysCount >= 2 && trip.staySuggestions?.length > 0 && !hideStays && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-2xl font-bold text-[#10251F]">
                Places to Stay Nearby
              </h3>
              <p className="text-xs text-[#58655E]">
                Real accommodation near your planned places. Prices and availability are
                never guessed — check directly with the stay.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHideStays(true)}
              className="text-xs font-medium text-[#64706A] hover:text-[#10251F] underline"
            >
              Skip stays
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {trip.staySuggestions.map((stay) => (
              <StayCard
                key={stay.id}
                stay={stay}
                selected={trip.selectedStayId === stay.id}
                onSelect={onSelectStay}
                destination={trip.destination}
              />
            ))}
          </div>
        </section>
      )}

      {/* Day Switcher */}
      {trip.dayPlans.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {trip.dayPlans.map((d, i) => (
            <button
              key={d.dayNumber}
              type="button"
              onClick={() => {
                setActiveDayIndex(i)
                setSelectedStop(null)
              }}
              className={`shrink-0 rounded-full border px-5 py-2.5 text-xs font-semibold transition ${
                i === activeDayIndex
                  ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                  : 'border-[#DFD4BC] bg-[#FFFDFA] text-[#35403B] hover:border-[#C69B60]'
              }`}
            >
              Day {d.dayNumber} · {d.date}
            </button>
          ))}
        </div>
      )}

      {/* Main Grid: Schedule + Route Map + Simple Spending Tracker */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <div className="surface-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#C69B60]">
                  Day {currentDay.dayNumber} · {currentDay.date}
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-[#10251F]">
                  {currentDay.title}
                </h3>
              </div>
              {currentDay.weather ? (
                <div
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                    currentDay.weather.rainy
                      ? 'border-[#C69B60] bg-[#FAF1E2] text-[#6E4919]'
                      : 'border-[#DFD4BC] bg-[#EFEADF] text-[#10251F]'
                  }`}
                >
                  <WeatherIcon icon={currentDay.weather.icon} className="h-4 w-4" />
                  <span>
                    {currentDay.weather.label}, {currentDay.weather.tempMin}°–
                    {currentDay.weather.tempMax}°C
                  </span>
                </div>
              ) : (
                <span className="text-[11px] text-[#6E7A74]">
                  Weather unavailable for this date
                </span>
              )}
            </div>

            {currentDay.weather?.advice && (
              <p className="mt-3 rounded-xl bg-[#F6F3EB] px-3.5 py-2 text-xs text-[#4C5852]">
                {currentDay.weather.advice}
              </p>
            )}

            {currentDay.route && (
              <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#55615B]">
                <span>
                  Route: <strong className="text-[#10251F]">{currentDay.route.totalDistanceKm} km</strong>
                </span>
                <span>
                  Travel time:{' '}
                  <strong className="text-[#10251F]">~{currentDay.route.totalDurationMin} min</strong>{' '}
                  ({currentDay.route.source === 'osrm' ? 'OSRM road route' : 'approx. estimate, no live traffic'})
                </span>
                {routeLoading && <span className="text-[#9E6E2E]">Updating road route…</span>}
              </div>
            )}
          </div>

          <div className="space-y-3">
            {currentDay.schedule.map((item) => {
              if (item.isBreak) {
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3.5 rounded-2xl border border-dashed border-[#D6C9AE] bg-[#EFEADF]/65 px-5 py-3.5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E9DFC9] text-[#1E4034]">
                      {item.breakType === 'meal' ? <Utensils className="h-4 w-4" /> : <Coffee className="h-4 w-4" />}
                    </span>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-[#10251F]">{item.name}</p>
                      <p className="text-xs text-[#5E6B65]">{item.subtitle}</p>
                    </div>
                    <span className="text-xs font-medium text-[#58655E]">
                      {item.arrivalTime} – {item.departureTime}
                    </span>
                  </div>
                )
              }

              const isDone = item.status === 'completed'
              const isSkipped = item.status === 'skipped'
              const googleDir = buildGoogleMapsDirectionsUrl(item, {
                travelMode: trip.travelMode === 'flexible' ? 'driving' : trip.travelMode,
                navigate: false,
              })

              return (
                <div
                  key={item.id}
                  className={`surface-card rounded-2xl p-5 transition ${
                    isDone ? 'opacity-75 bg-[#F2F0E8]' : isSkipped ? 'opacity-55' : ''
                  } ${selectedStop?.id === item.id ? 'border-[#C69B60] ring-2 ring-[#C69B60]/25' : ''}`}
                >
                  {item.travelFromPrevMin > 0 && (
                    <p className="mb-2 text-[11px] font-medium text-[#64706A]">
                      Travel here: ~{item.travelFromPrevMin} min ({item.distanceFromPrevKm} km)
                    </p>
                  )}
                  <div className="flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => setSelectedStop(item)}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold ${
                        isDone ? 'bg-[#1E4034] text-[#F6F3EB]' : 'bg-[#10251F] text-[#E9DFC9]'
                      }`}
                    >
                      {isDone ? <Check className="h-4 w-4 text-[#C69B60]" /> : item.order}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-display text-xl font-bold text-[#10251F]">
                          {item.name}
                        </h4>
                        <span className="rounded-full bg-[#EFEADF] px-2.5 py-0.5 text-[11px] font-semibold text-[#10251F]">
                          {item.arrivalTime} – {item.departureTime}
                        </span>
                      </div>

                      <p className="text-xs text-[#5E6B65]">
                        Visit for {item.durationMin} min
                        {item.address ? ` · ${item.address}` : ''}
                      </p>

                      {isTicketRelevantPlace(item) && (
                        <EntryTicketCardStrip
                          place={item}
                          onViewTicketDetails={(p) => openPlaceDetails(p, 'tickets-search')}
                        />
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {item.hoursNote && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#58655E]">
                            {item.hoursStatus === 'closed' ? (
                              <AlertCircle className="h-3 w-3 text-[#9E6E2E]" />
                            ) : (
                              <Clock className="h-3 w-3 text-[#1E4034]" />
                            )}
                            {item.hoursNote}
                          </span>
                        )}
                      </div>

                      <div className="pt-1.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openPlaceDetails(item)}
                          className="btn-secondary-cream rounded-full px-3 py-1.5 text-[11px] font-semibold"
                        >
                          View Details
                        </button>
                        <a
                          href={googleDir}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold"
                        >
                          <Navigation className="h-3 w-3 text-[#C69B60]" />
                          Start Travelling
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right Column: Route Map + SIMPLE Spending Tracker */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 space-y-5">
            <ErrorBoundary compact title="Map unavailable" message="Your saved itinerary list still works normally.">
              <InteractiveMap
                center={currentDay.stops[0] || trip.destination}
                places={currentDay.stops}
                selectedPlace={selectedStop}
                onSelectPlace={setSelectedStop}
                showRouteLine
                routeCoords={currentDay.route?.coordinates || null}
                numberedStops
                heightClass="h-[380px] lg:h-[460px]"
              />
            </ErrorBoundary>

            {/* SIMPLE MANUAL SPENDING TRACKER */}
            <div className="surface-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="inline-flex items-center gap-2 font-display text-xl font-bold text-[#10251F]">
                  <Wallet className="h-4.5 w-4.5 text-[#C69B60]" />
                  My Money Tracker
                </h3>
                <span className="text-[10.5px] text-[#6E7A74]">Saved automatically</span>
              </div>

              <label className="block text-xs text-[#55615B]">
                Total Trip Budget ({currency})
                <input
                  type="number"
                  min={0}
                  value={totalBudget || ''}
                  onChange={(e) => onUpdateTotalBudget(e.target.value)}
                  placeholder="e.g. 5000"
                  className="mt-1 w-full rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-3 py-2 text-sm font-bold text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                />
              </label>

              {/* Big clear 3-card summary */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#EFEADF] p-3">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#64706A]">
                    Total Budget
                  </span>
                  <strong className="mt-0.5 block text-sm font-bold text-[#10251F]">
                    {currency}{totalBudget.toLocaleString()}
                  </strong>
                </div>
                <div className="rounded-xl bg-[#EFEADF] p-3">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#64706A]">
                    Money Spent
                  </span>
                  <strong className="mt-0.5 block text-sm font-bold text-[#10251F]">
                    {currency}{totalSpent.toLocaleString()}
                  </strong>
                </div>
                <div
                  className={`rounded-xl p-3 ${
                    moneyLeft < 0
                      ? 'bg-[#8E352B] text-white'
                      : 'bg-[#10251F] text-[#F6F3EB]'
                  }`}
                >
                  <span className="block text-[10px] font-semibold uppercase tracking-wider opacity-80">
                    Money Left
                  </span>
                  <strong className="mt-0.5 block text-sm font-bold">
                    {currency}{moneyLeft.toLocaleString()}
                  </strong>
                </div>
              </div>

              {/* Add spending form */}
              <form onSubmit={handleAddExpenseSubmit} className="space-y-2 border-t border-[#ECE4D3] pt-3">
                <p className="text-xs font-semibold text-[#10251F]">Add an expense</p>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder={`Amount (${currency})`}
                    className="w-28 rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-3 py-2 text-xs font-semibold text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={expNote}
                    onChange={(e) => setExpNote(e.target.value)}
                    placeholder="Note (food, bus, shopping...)"
                    className="flex-1 min-w-0 rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-3 py-2 text-xs text-[#242A27] focus:border-[#1E4034] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="btn-primary inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    title="Add expense"
                  >
                    <Plus className="h-4 w-4 text-[#C69B60]" />
                  </button>
                </div>
              </form>

              {/* Expense entries */}
              {expenses.length > 0 && (
                <ul className="max-h-52 space-y-2 overflow-y-auto pt-1">
                  {expenses.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-xl border border-[#ECE4D3] bg-[#FFFDFA] px-3 py-2 text-xs"
                    >
                      {editingId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={1}
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="w-20 rounded-lg border border-[#DFD4BC] bg-[#F6F3EB] px-2 py-1 text-xs font-semibold"
                          />
                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            className="flex-1 min-w-0 rounded-lg border border-[#DFD4BC] bg-[#F6F3EB] px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => saveEdit(item.id)}
                            className="rounded-lg bg-[#10251F] px-2 py-1 text-[10px] font-semibold text-[#F6F3EB]"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-bold text-[#10251F]">
                              {currency}{Number(item.amount).toLocaleString()}
                            </span>
                            {item.note && (
                              <span className="ml-2 text-[#58655E]">{item.note}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEdit(item)}
                              aria-label="Edit expense"
                              className="rounded-md p-1 text-[#58655E] hover:bg-[#EFEADF] hover:text-[#10251F]"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteExpense(item.id)}
                              aria-label="Delete expense"
                              className="rounded-md p-1 text-[#8E352B] hover:bg-[#F9EAE8]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
