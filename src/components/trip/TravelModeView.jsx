import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Play,
  Pause,
  Plus,
  CheckCircle2,
  SkipForward,
  Navigation,
  Bell,
  Volume2,
  VolumeX,
  LocateFixed,
  Flag,
  Clock,
  ArrowRight,
  AlertCircle,
  Compass,
} from 'lucide-react'
import CategoryIcon from '../CategoryIcon'
import { EntryTicketCardStrip } from '../EntryFeeInfo'
import { isTicketRelevantPlace } from '../../utils/entryFee'
import { buildGoogleMapsDirectionsUrl } from '../../utils/geo'
import { useApp } from '../../context/AppContext'
import { usePlaceEnrichment } from '../../hooks/usePlaceEnrichment'
import {
  getNotificationPermission,
  requestNotificationPermission,
} from '../../utils/notifications'

function formatTimerClock(totalSec) {
  const safe = Math.max(0, Math.round(totalSec || 0))
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export default function TravelModeView({
  trip,
  dayIndex,
  timer,
  remainingSec,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onExtendTimer,
  onCompleteStop,
  onSkipStop,
  pendingAdjustment,
  onAcceptAdjustment,
  onRejectAdjustment,
  settings,
  onUpdateSettings,
  arrivalPrompt,
  onDismissArrivalPrompt,
  onCheckArrival,
  onEndTrip,
}) {
  const { openPlaceDetails } = useApp()
  const day = trip?.dayPlans?.[dayIndex] || trip?.dayPlans?.[0]
  const stops = day?.stops || []
  const currentIdx = stops.findIndex((s) => s.status === 'pending')
  const currentStop = currentIdx !== -1 ? stops[currentIdx] : null
  const nextStop =
    currentIdx !== -1 && currentIdx + 1 < stops.length
      ? stops.slice(currentIdx + 1).find((s) => s.status === 'pending') || null
      : null

  const { data: currentEnriched } = usePlaceEnrichment(currentStop, {
    locationContext: trip?.destination,
    eager: Boolean(currentStop),
  })
  const { data: nextEnriched } = usePlaceEnrichment(nextStop, {
    locationContext: trip?.destination,
    eager: Boolean(nextStop),
  })

  const [notifPerm, setNotifPerm] = useState(getNotificationPermission())

  // Optional passive GPS arrival check (only runs when user explicitly enables it)
  useEffect(() => {
    if (!settings.gpsArrivalEnabled || !currentStop) return
    onCheckArrival(dayIndex, currentStop)
    const id = setInterval(() => onCheckArrival(dayIndex, currentStop), 25000)
    return () => clearInterval(id)
  }, [settings.gpsArrivalEnabled, currentStop?.id, dayIndex, onCheckArrival])

  const handleToggleBrowserAlerts = async () => {
    if (!settings.browserAlerts) {
      const perm = await requestNotificationPermission()
      setNotifPerm(perm)
      onUpdateSettings({ browserAlerts: perm === 'granted' })
    } else {
      onUpdateSettings({ browserAlerts: false })
    }
  }

  const isTimerForCurrent = timer.stopId === currentStop?.id
  const displaySeconds = isTimerForCurrent
    ? remainingSec
    : (currentStop?.durationMin || 60) * 60

  const mode = trip?.travelMode === 'flexible' ? 'driving' : trip?.travelMode || 'driving'

  return (
    <div className="space-y-6">
      {/* Top Travel Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#10251F] px-5 py-4 text-[#F6F3EB]">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#C69B60]">
            Travel Mode · Day {day?.dayNumber}
          </p>
          <h2 className="font-display text-2xl font-bold">{trip.title}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/return"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#C69B60]/60 bg-[#1E4034] px-3.5 py-2 text-xs font-bold text-[#F6F3EB] hover:bg-[#C69B60] hover:text-[#10251F] transition"
          >
            <Compass className="h-3.5 w-3.5" />
            Offline Return
          </Link>
          <button
            type="button"
            onClick={handleToggleBrowserAlerts}
            title={
              notifPerm === 'denied'
                ? 'Browser notifications blocked — in-app alerts stay active'
                : 'Toggle browser alerts'
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              settings.browserAlerts
                ? 'border-[#C69B60] bg-[#C69B60] text-[#10251F]'
                : 'border-white/25 text-[#E9DFC9] hover:bg-white/10'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            Alerts {settings.browserAlerts ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1.5 text-xs font-medium text-[#E9DFC9] hover:bg-white/10"
          >
            {settings.soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            Sound
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ gpsArrivalEnabled: !settings.gpsArrivalEnabled })
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              settings.gpsArrivalEnabled
                ? 'border-[#C69B60] bg-[#1E4034] text-[#F6F3EB]'
                : 'border-white/25 text-[#E9DFC9] hover:bg-white/10'
            }`}
          >
            <LocateFixed className="h-3.5 w-3.5" />
            Arrival Check
          </button>

          <button
            type="button"
            onClick={onEndTrip}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E9DFC9]/35 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#8E352B] hover:border-[#8E352B] transition"
          >
            <Flag className="h-3.5 w-3.5" />
            End Trip
          </button>
        </div>
      </div>

      {/* Optional GPS Arrival Confirmation */}
      {arrivalPrompt && (
        <div className="surface-card flex flex-col gap-3 rounded-2xl border-[#C69B60] bg-[#FAF1E2] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-[#10251F]">
              Looks like you arrived near {arrivalPrompt.stop.name}! ({arrivalPrompt.distanceM} m away)
            </p>
            <p className="text-xs text-[#5C3D18]">
              Would you like to start your visit timer now?
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onStartTimer(arrivalPrompt.dayIndex, arrivalPrompt.stop)
                onDismissArrivalPrompt()
              }}
              className="btn-primary rounded-full px-4 py-2 text-xs font-semibold"
            >
              Start Visit
            </button>
            <button
              type="button"
              onClick={onDismissArrivalPrompt}
              className="btn-secondary-cream rounded-full px-4 py-2 text-xs font-semibold"
            >
              Not Yet
            </button>
          </div>
        </div>
      )}

      {/* Automatic Schedule Adjustment Prompt */}
      {pendingAdjustment && (
        <div className="surface-card rounded-2xl border-[#C69B60] bg-[#FAF1E2] p-5 space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#9E6E2E]" />
            <div>
              <h3 className="font-display text-lg font-bold text-[#10251F]">
                You spent a little extra time here.
              </h3>
              <p className="mt-0.5 text-sm text-[#5C3D18]">
                {pendingAdjustment.message}
              </p>
              {pendingAdjustment.newFinishTime && (
                <p className="mt-1 text-xs font-medium text-[#1E4034]">
                  New estimated finish time: {pendingAdjustment.newFinishTime}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onAcceptAdjustment}
              className="btn-primary rounded-full px-5 py-2 text-xs font-semibold"
            >
              Accept Updated Times
            </button>
            <button
              type="button"
              onClick={onRejectAdjustment}
              className="btn-secondary-cream rounded-full px-5 py-2 text-xs font-semibold"
            >
              Keep Original Schedule
            </button>
          </div>
        </div>
      )}

      {/* Completed Day State */}
      {!currentStop ? (
        <div className="surface-card rounded-3xl p-10 text-center space-y-4">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#10251F] text-[#C69B60]">
            <CheckCircle2 className="h-8 w-8" />
          </span>
          <h3 className="font-display text-3xl font-bold text-[#10251F]">
            You finished Day {day?.dayNumber}!
          </h3>
          <p className="mx-auto max-w-md text-sm text-[#58655E]">
            Great job exploring today’s destinations. Tap End Trip to review your progress
            or switch to your next day.
          </p>
          <button
            type="button"
            onClick={onEndTrip}
            className="btn-primary rounded-full px-6 py-3 text-sm font-semibold"
          >
            Back to Trip Dashboard
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* CURRENT DESTINATION */}
          <div className="lg:col-span-8 surface-card overflow-hidden rounded-3xl">
            <div className="relative h-60 sm:h-76 bg-[#10251F]">
              {currentEnriched?.images?.[0]?.url ? (
                <img
                  src={currentEnriched.images[0].url}
                  alt={currentStop.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1E4034] to-[#10251F] text-[#C69B60]">
                  <CategoryIcon category={currentStop.category} className="h-14 w-14" />
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#10251F]/85 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 text-[#F6F3EB]">
                <span className="inline-block rounded-full bg-[#C69B60] px-3 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-[#10251F]">
                  Current Destination · Stop {currentStop.order}
                </span>
                <h3 className="mt-2 font-display text-3xl font-bold">
                  {currentStop.name}
                </h3>
              </div>
            </div>

            <div className="p-6 space-y-6">
              <p className="text-sm leading-relaxed text-[#4C5852]">
                {currentEnriched?.description ||
                  currentStop.description ||
                  'Enjoy exploring this destination. Check nearby signs for opening details.'}
              </p>

              {isTicketRelevantPlace(currentStop) && (
                <EntryTicketCardStrip
                  place={currentStop}
                  onViewTicketDetails={(p) => openPlaceDetails(p, 'tickets-search')}
                />
              )}

              {/* Big Friendly Countdown Timer */}
              <div className="rounded-3xl bg-[#EFEADF] p-6 text-center border border-[#DFD4BC]">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#58655E]">
                  <Clock className="inline h-3.5 w-3.5 mr-1 text-[#C69B60]" />
                  Suggested Visit: {currentStop.durationMin} minutes
                </p>
                <div
                  className="mt-2 font-display text-6xl sm:text-7xl font-bold tracking-tight text-[#10251F]"
                  aria-live="polite"
                >
                  {formatTimerClock(displaySeconds)}
                </div>
                <p className="mt-1 text-xs text-[#64706A]">
                  {isTimerForCurrent && timer.status === 'running'
                    ? 'Timer is running — stays accurate even if you refresh.'
                    : isTimerForCurrent && timer.status === 'paused'
                    ? displaySeconds === 0
                      ? 'Your visit time is over! Ready for your next destination?'
                      : 'Timer is paused.'
                    : 'Tap Start Visit when you arrive.'}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {!isTimerForCurrent || timer.status === 'idle' ? (
                    <button
                      type="button"
                      onClick={() => onStartTimer(dayIndex, currentStop)}
                      className="btn-primary inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
                    >
                      <Play className="h-4 w-4 text-[#C69B60]" />
                      Start Visit
                    </button>
                  ) : timer.status === 'running' ? (
                    <button
                      type="button"
                      onClick={onPauseTimer}
                      className="btn-primary inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
                    >
                      <Pause className="h-4 w-4 text-[#C69B60]" />
                      Pause
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onResumeTimer}
                      className="btn-primary inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
                    >
                      <Play className="h-4 w-4 text-[#C69B60]" />
                      Resume
                    </button>
                  )}

                  {isTimerForCurrent && (
                    <button
                      type="button"
                      onClick={() => onExtendTimer(15)}
                      className="btn-secondary-cream inline-flex items-center gap-1.5 rounded-full px-4 py-3 text-xs font-semibold"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Extend 15 min
                    </button>
                  )}
                </div>
              </div>

              {/* Stop Actions */}
              <div className="grid gap-2.5 sm:grid-cols-3">
                <a
                  href={buildGoogleMapsDirectionsUrl(currentStop, {
                    travelMode: mode,
                    navigate: false,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary-cream inline-flex items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold"
                >
                  <Navigation className="h-4 w-4 text-[#1E4034]" />
                  Directions
                </a>
                <button
                  type="button"
                  onClick={() =>
                    onCompleteStop(dayIndex, currentStop.id, 'completed', {
                      checkExtraTime: true,
                    })
                  }
                  className="btn-gold inline-flex items-center justify-center gap-2 rounded-full py-3 text-sm font-bold"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Complete Visit
                </button>
                <button
                  type="button"
                  onClick={() => onSkipStop(dayIndex, currentStop.id, 'skipped')}
                  className="btn-secondary-cream inline-flex items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-[#58655E]"
                >
                  <SkipForward className="h-4 w-4" />
                  Skip This Place
                </button>
              </div>
            </div>
          </div>

          {/* NEXT DESTINATION */}
          <div className="lg:col-span-4 space-y-5">
            {nextStop ? (
              <div className="surface-card overflow-hidden rounded-3xl">
                <div className="relative h-44 bg-[#10251F]">
                  {nextEnriched?.images?.[0]?.url ? (
                    <img
                      src={nextEnriched.images[0].url}
                      alt={nextStop.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1E4034] to-[#10251F] text-[#C69B60]">
                      <CategoryIcon category={nextStop.category} className="h-10 w-10" />
                    </div>
                  )}
                  <span className="absolute top-3 left-3 rounded-full bg-[#F6F3EB]/92 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#10251F]">
                    Next Stop
                  </span>
                </div>
                <div className="p-5 space-y-3">
                  <h4 className="font-display text-2xl font-bold text-[#10251F]">
                    {nextStop.name}
                  </h4>
                  <p className="text-xs text-[#58655E]">
                    Planned arrival: <strong className="text-[#10251F]">{nextStop.arrivalTime}</strong>
                    {nextStop.distanceFromPrevKm > 0
                      ? ` · ${nextStop.distanceFromPrevKm} km away (~${nextStop.travelFromPrevMin} min)`
                      : ''}
                  </p>
                  <a
                    href={buildGoogleMapsDirectionsUrl(nextStop, {
                      travelMode: mode,
                      navigate: true,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold"
                  >
                    <Navigation className="h-4 w-4 text-[#C69B60]" />
                    Start Travelling
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="surface-card rounded-3xl p-6 text-center">
                <p className="font-display text-xl font-bold text-[#10251F]">
                  Final Stop of the Day
                </p>
                <p className="mt-1.5 text-xs text-[#58655E]">
                  Enjoy your time here! Tap Complete Visit when you’re done.
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-[#DFD4BC] bg-[#EFEADF] p-4 text-[11.5px] leading-relaxed text-[#55615B]">
              <strong className="text-[#10251F]">Helpful tip:</strong> Reminders appear
              inside this page whenever it’s open. Enable Alerts to also get browser
              notifications while switching tabs.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
