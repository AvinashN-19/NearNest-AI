import { useState, useEffect } from 'react'
import {
  MapPin,
  Calendar,
  Clock,
  Heart,
  Wallet,
  LocateFixed,
  Car,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Loader2,
  Check,
  Search,
  AlertCircle,
} from 'lucide-react'
import { searchLocations } from '../../services/nominatimService'
import {
  TRIP_BUDGET_TIERS,
  TRIP_INTEREST_OPTIONS,
  TRIP_TRAVEL_OPTIONS,
} from '../../utils/tripGenerator'
import { useApp } from '../../context/AppContext'

const DURATION_CHOICES = [1, 2, 3, 4, 5, 7]
const EXAMPLE_PLACES = [
  { name: 'Mysuru', subtitle: 'Karnataka, India', city: 'Mysuru', state: 'Karnataka', lat: 12.2958, lon: 76.6394 },
  { name: 'Bengaluru', subtitle: 'Karnataka, India', city: 'Bengaluru', state: 'Karnataka', lat: 12.9716, lon: 77.5946 },
  { name: 'Coorg', subtitle: 'Karnataka, India', city: 'Madikeri', state: 'Karnataka', lat: 12.4244, lon: 75.7382 },
  { name: 'Goa', subtitle: 'India', city: 'Panaji', state: 'Goa', lat: 15.4909, lon: 73.8278 },
  { name: 'Munnar', subtitle: 'Kerala, India', city: 'Munnar', state: 'Kerala', lat: 10.0889, lon: 77.0595 },
]

const STEP_META = [
  { num: 1, label: 'Place' },
  { num: 2, label: 'Days' },
  { num: 3, label: 'Dates' },
  { num: 4, label: 'Time' },
  { num: 5, label: 'Likes' },
  { num: 6, label: 'Budget' },
  { num: 7, label: 'Start' },
  { num: 8, label: 'Travel' },
  { num: 9, label: 'Create' },
]

function formatLocalDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`
}

export default function TripWizard({ onCreateTrip, generating, onCancel }) {
  const { location, detectCurrentLocation, locationLoading } = useApp()
  const todayStr = formatLocalDate(new Date())

  const [step, setStep] = useState(1)
  const [destQuery, setDestQuery] = useState('')
  const [destResults, setDestResults] = useState([])
  const [destSearching, setDestSearching] = useState(false)
  const [destination, setDestination] = useState(location || null)
  const [destError, setDestError] = useState(null)

  const [days, setDays] = useState(1)
  const [customDays, setCustomDays] = useState('')
  const [startDate, setStartDate] = useState(todayStr)
  const [endDate, setEndDate] = useState(todayStr)

  // Step 4: Mandatory Start & End times (plus optional per-day override)
  const [startTime, setStartTime] = useState('08:00')
  const [endTime, setEndTime] = useState('20:00')
  const [useSeparateTimes, setUseSeparateTimes] = useState(false)
  const [dayTimings, setDayTimings] = useState([])
  const [timeError, setTimeError] = useState(null)

  const [interests, setInterests] = useState(['history', 'nature', 'photography'])
  const [budget, setBudget] = useState('moderate')
  const [customBudget, setCustomBudget] = useState('')

  const [startMode, setStartMode] = useState('destination')
  const [customStartText, setCustomStartText] = useState('')
  const [gpsStart, setGpsStart] = useState(null)
  const [travelMode, setTravelMode] = useState('driving')

  const totalDays =
    customDays && Number(customDays) >= 1 && Number(customDays) <= 7
      ? Number(customDays)
      : days

  // Keep end date in sync when startDate or duration changes
  useEffect(() => {
    if (!startDate) return
    const end = new Date(`${startDate}T00:00:00`)
    end.setDate(end.getDate() + Math.max(0, totalDays - 1))
    setEndDate(formatLocalDate(end))
  }, [startDate, totalDays])

  // Keep per-day timing array matched to duration
  useEffect(() => {
    setDayTimings((prev) =>
      Array.from({ length: totalDays }, (_, i) => prev[i] || { start: startTime, end: endTime })
    )
  }, [totalDays])

  // Debounced destination search
  useEffect(() => {
    const q = destQuery.trim()
    if (q.length < 3) {
      setDestResults([])
      return
    }
    const controller = new AbortController()
    const id = setTimeout(async () => {
      setDestSearching(true)
      try {
        const res = await searchLocations(q, controller.signal)
        setDestResults(res)
      } catch {
        setDestResults([])
      } finally {
        setDestSearching(false)
      }
    }, 500)
    return () => {
      clearTimeout(id)
      controller.abort()
    }
  }, [destQuery])

  const selectDestination = (item) => {
    setDestination(item)
    setDestQuery('')
    setDestResults([])
    setDestError(null)
  }

  const toggleInterest = (id) => {
    setInterests((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const handleUseGpsStart = async () => {
    setStartMode('gps')
    const res = await detectCurrentLocation()
    if (res.ok) setGpsStart(res.location)
  }

  const updateDayTime = (index, field, value) => {
    setDayTimings((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    )
    setTimeError(null)
  }

  const handleNext = async () => {
    if (step === 1 && !destination) {
      if (destQuery.trim().length >= 2) {
        setDestSearching(true)
        try {
          const found = await searchLocations(destQuery.trim())
          if (found.length > 0) {
            setDestination(found[0])
            setDestQuery('')
            setDestResults([])
            setDestError(null)
            setStep(2)
            return
          }
        } catch {
          // Handled below
        } finally {
          setDestSearching(false)
        }
      }
      setDestError('Please choose a place to go first.')
      return
    }

    if (step === 4) {
      if (useSeparateTimes) {
        const bad = dayTimings.find((d) => d.end <= d.start)
        if (bad) {
          setTimeError('Ending time must be later than starting time for each day.')
          return
        }
      } else if (endTime <= startTime) {
        setTimeError('Please choose an ending time later than your starting time.')
        return
      }
      setTimeError(null)
    }

    setDestError(null)
    setStep((s) => Math.min(9, s + 1))
  }

  const handleSubmit = async () => {
    if (!destination) {
      setStep(1)
      setDestError('Please pick a destination first.')
      return
    }

    let resolvedStart = destination
    if (startMode === 'gps' && gpsStart) {
      resolvedStart = gpsStart
    } else if (startMode === 'custom' && customStartText.trim().length >= 2) {
      try {
        const res = await searchLocations(customStartText.trim())
        if (res.length > 0) resolvedStart = res[0]
      } catch {
        resolvedStart = destination
      }
    }

    onCreateTrip({
      destination,
      days: totalDays,
      startDate: startDate || todayStr,
      endDate,
      defaultStartTime: startTime,
      defaultEndTime: endTime,
      dayTimings: useSeparateTimes ? dayTimings : [],
      interests: interests.length > 0 ? interests : ['history', 'nature', 'food'],
      budget,
      customBudget,
      startLocation: startMode === 'destination' ? null : resolvedStart,
      travelMode,
    })
  }

  return (
    <div className="surface-card overflow-hidden rounded-3xl">
      {/* Header & Progress Bar */}
      <div className="bg-[#10251F] px-6 py-5 text-[#F6F3EB] sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C69B60]">
              <Sparkles className="h-3.5 w-3.5" />
              Plan My Trip with AI
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold">
              Tell us about your trip · Step {step} of 9
            </h2>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-medium text-[#E9DFC9]/80 hover:text-white underline underline-offset-4"
            >
              Back to my trip
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-9 gap-1">
          {STEP_META.map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num === 1 || destination) setStep(s.num)
              }}
              className="text-left focus:outline-none"
            >
              <div
                className={`h-1.5 rounded-full transition-all ${
                  s.num <= step ? 'bg-[#C69B60]' : 'bg-white/20'
                }`}
              />
              <span
                className={`mt-1 hidden sm:block text-[9.5px] font-medium ${
                  s.num === step ? 'text-[#F6F3EB]' : 'text-[#E9DFC9]/55'
                }`}
              >
                {s.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="p-6 sm:p-9 min-h-[340px] flex flex-col justify-between">
        <div className="animate-fade-up">
          {/* STEP 1: DESTINATION */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-3xl font-bold text-[#10251F]">
                  Where do you want to go?
                </h3>
                <p className="mt-1.5 text-sm text-[#58655E]">
                  Enter a city, state, country, or tourist place you would like to visit.
                </p>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#1E4034]" />
                <input
                  type="text"
                  value={destQuery}
                  onChange={(e) => {
                    setDestQuery(e.target.value)
                    setDestError(null)
                  }}
                  placeholder="Try Mysuru, Bengaluru, Coorg, Goa, Kerala..."
                  className="w-full rounded-2xl border border-[#DFD4BC] bg-[#F6F3EB] py-3.5 pl-11 pr-10 text-base text-[#10251F] placeholder:text-[#7A847E] focus:border-[#1E4034] focus:outline-none"
                />
                {destSearching && (
                  <Loader2 className="absolute right-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 animate-spin text-[#1E4034]" />
                )}
                {destResults.length > 0 && (
                  <ul className="absolute left-0 right-0 z-20 mt-2 max-h-60 overflow-y-auto rounded-2xl border border-[#DFD4BC] bg-[#FFFDFA] p-1.5 shadow-xl">
                    {destResults.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => selectDestination(item)}
                          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left hover:bg-[#EFEADF]"
                        >
                          <MapPin className="h-4 w-4 shrink-0 text-[#C69B60]" />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-[#10251F]">
                              {item.name}
                            </span>
                            <span className="block truncate text-xs text-[#64706A]">
                              {item.subtitle}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {destination && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#1E4034]/25 bg-[#EFEADF] px-4 py-3">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#10251F]">
                    <Check className="h-4 w-4 text-[#1E4034]" />
                    Going to: {destination.name}
                    {destination.subtitle ? ` (${destination.subtitle})` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDestination(null)}
                    className="text-xs font-medium text-[#64706A] hover:text-[#10251F]"
                  >
                    Change
                  </button>
                </div>
              )}

              {destError && (
                <p className="flex items-center gap-2 text-xs font-medium text-[#8E352B]">
                  <AlertCircle className="h-4 w-4" />
                  {destError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#64706A]">Quick choices:</span>
                {EXAMPLE_PLACES.map((ex) => (
                  <button
                    key={ex.name}
                    type="button"
                    onClick={() => selectDestination(ex)}
                    className="rounded-full border border-[#DFD4BC] bg-[#FFFDFA] px-3.5 py-1.5 text-xs font-semibold text-[#10251F] hover:border-[#C69B60] hover:bg-[#E9DFC9]"
                  >
                    {ex.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 2: NUMBER OF DAYS */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-3xl font-bold text-[#10251F]">
                  How many days is your trip?
                </h3>
                <p className="mt-1.5 text-sm text-[#58655E]">
                  For 2 or more days, we’ll also suggest nearby places to stay.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {DURATION_CHOICES.map((d) => {
                  const active = !customDays && days === d
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setDays(d)
                        setCustomDays('')
                      }}
                      className={`rounded-2xl border py-4 px-4 text-center font-semibold transition ${
                        active
                          ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                          : 'border-[#DFD4BC] bg-[#F6F3EB] text-[#10251F] hover:border-[#C69B60]'
                      }`}
                    >
                      <span className="block font-display text-2xl">{d}</span>
                      <span className="text-xs opacity-80">{d === 1 ? 'Day' : 'Days'}</span>
                    </button>
                  )
                })}
              </div>
              <div className="max-w-xs">
                <label className="block text-xs font-semibold text-[#55615B]">
                  Or type number of days (1–7):
                </label>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={customDays}
                  onChange={(e) => setCustomDays(e.target.value)}
                  placeholder="e.g. 6"
                  className="mt-1.5 w-full rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-4 py-2.5 text-sm text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* STEP 3: TRAVEL DATES */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-3xl font-bold text-[#10251F]">
                  When are you going?
                </h3>
                <p className="mt-1.5 text-sm text-[#58655E]">
                  Pick your starting date. We’ll check weather and opening hours when available.
                </p>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 max-w-xl">
                <label className="block">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#10251F]">
                    <Calendar className="h-3.5 w-3.5 text-[#C69B60]" />
                    Starting date
                  </span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-4 py-3 text-sm text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[#64706A]">
                    Ending date
                  </span>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-4 py-3 text-sm text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                  />
                </label>
              </div>
            </div>
          )}

          {/* STEP 4: MANDATORY STARTING & ENDING TIME */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-3xl font-bold text-[#10251F]">
                  When do you want to start and finish?
                </h3>
                <p className="mt-1.5 text-sm text-[#58655E]">
                  Your plan will fit neatly inside these hours, including meal and rest breaks.
                </p>
              </div>

              {!useSeparateTimes ? (
                <div className="grid gap-5 sm:grid-cols-2 max-w-lg">
                  <label className="block">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#10251F]">
                      <Clock className="h-3.5 w-3.5 text-[#C69B60]" />
                      When do you want to start your trip?
                    </span>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => {
                        setStartTime(e.target.value)
                        setTimeError(null)
                      }}
                      className="mt-2 w-full rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-4 py-3 text-base font-semibold text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#10251F]">
                      <Clock className="h-3.5 w-3.5 text-[#1E4034]" />
                      When do you want to finish your trip?
                    </span>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => {
                        setEndTime(e.target.value)
                        setTimeError(null)
                      }}
                      className="mt-2 w-full rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-4 py-3 text-base font-semibold text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                    />
                  </label>
                </div>
              ) : (
                <div className="space-y-2.5 max-w-xl">
                  {dayTimings.map((dt, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 items-center gap-3 rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-4 py-2.5"
                    >
                      <span className="col-span-3 text-xs font-bold text-[#10251F]">
                        Day {idx + 1}
                      </span>
                      <input
                        type="time"
                        value={dt.start}
                        onChange={(e) => updateDayTime(idx, 'start', e.target.value)}
                        className="col-span-4 rounded-lg border border-[#D8CCB2] bg-[#FFFDFA] px-2.5 py-1.5 text-xs font-semibold text-[#10251F]"
                      />
                      <span className="col-span-1 text-center text-xs text-[#64706A]">to</span>
                      <input
                        type="time"
                        value={dt.end}
                        onChange={(e) => updateDayTime(idx, 'end', e.target.value)}
                        className="col-span-4 rounded-lg border border-[#D8CCB2] bg-[#FFFDFA] px-2.5 py-1.5 text-xs font-semibold text-[#10251F]"
                      />
                    </div>
                  ))}
                </div>
              )}

              {totalDays > 1 && (
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#1E4034]">
                  <input
                    type="checkbox"
                    checked={useSeparateTimes}
                    onChange={(e) => setUseSeparateTimes(e.target.checked)}
                    className="h-4 w-4 accent-[#10251F]"
                  />
                  Set different start and finish times for each day
                </label>
              )}

              {timeError && (
                <p className="flex items-center gap-2 text-xs font-medium text-[#8E352B]">
                  <AlertCircle className="h-4 w-4" />
                  {timeError}
                </p>
              )}
            </div>
          )}

          {/* STEP 5: INTERESTS */}
          {step === 5 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-3xl font-bold text-[#10251F]">
                  What do you enjoy visiting?
                </h3>
                <p className="mt-1.5 text-sm text-[#58655E]">
                  Pick one or more favourites so we choose the best places for you.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {TRIP_INTEREST_OPTIONS.map((opt) => {
                  const active = interests.includes(opt.id)
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleInterest(opt.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-medium transition ${
                        active
                          ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                          : 'border-[#DFD4BC] bg-[#F6F3EB] text-[#242A27] hover:border-[#C69B60]'
                      }`}
                    >
                      {active ? <Check className="h-3.5 w-3.5 text-[#C69B60]" /> : <Heart className="h-3.5 w-3.5 opacity-45" />}
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* STEP 6: SIMPLE TOTAL BUDGET */}
          {step === 6 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-3xl font-bold text-[#10251F]">
                  How much money do you have for this trip?
                </h3>
                <p className="mt-1.5 text-sm text-[#58655E]">
                  Enter your total budget. During your trip, you can easily write down what
                  you spend to see how much money is left.
                </p>
              </div>
              <div className="max-w-sm">
                <label className="block text-xs font-semibold text-[#10251F]">
                  Total budget (₹ — optional)
                </label>
                <div className="relative mt-2">
                  <Wallet className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#C69B60]" />
                  <input
                    type="number"
                    min={0}
                    value={customBudget}
                    onChange={(e) => setCustomBudget(e.target.value)}
                    placeholder="e.g. 5000"
                    className="w-full rounded-2xl border border-[#DFD4BC] bg-[#F6F3EB] py-3.5 pl-11 pr-4 text-lg font-bold text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {TRIP_BUDGET_TIERS.filter((b) => b.id !== 'custom').map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBudget(b.id)}
                    className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                      budget === b.id
                        ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                        : 'border-[#DFD4BC] bg-[#FFFDFA] text-[#35403B] hover:border-[#C69B60]'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 7: STARTING LOCATION */}
          {step === 7 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-3xl font-bold text-[#10251F]">
                  Where are you starting from?
                </h3>
                <p className="mt-1.5 text-sm text-[#58655E]">
                  Choose how we should plan your very first stop.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={handleUseGpsStart}
                  disabled={locationLoading}
                  className={`rounded-2xl border p-4 text-left transition ${
                    startMode === 'gps'
                      ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                      : 'border-[#DFD4BC] bg-[#F6F3EB] text-[#10251F] hover:border-[#C69B60]'
                  }`}
                >
                  <LocateFixed className="h-5 w-5 text-[#C69B60]" />
                  <span className="mt-2 block text-sm font-semibold">
                    {locationLoading ? 'Finding you...' : 'Use my current location'}
                  </span>
                  {gpsStart && (
                    <span className="mt-1 block text-[11px] opacity-80">{gpsStart.name}</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setStartMode('destination')}
                  className={`rounded-2xl border p-4 text-left transition ${
                    startMode === 'destination'
                      ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                      : 'border-[#DFD4BC] bg-[#F6F3EB] text-[#10251F] hover:border-[#C69B60]'
                  }`}
                >
                  <MapPin className="h-5 w-5 text-[#C69B60]" />
                  <span className="mt-2 block text-sm font-semibold">
                    Start in {destination?.name || 'destination'}
                  </span>
                  <span className="mt-1 block text-[11px] opacity-75">
                    Right from the city
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setStartMode('custom')}
                  className={`rounded-2xl border p-4 text-left transition ${
                    startMode === 'custom'
                      ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                      : 'border-[#DFD4BC] bg-[#F6F3EB] text-[#10251F] hover:border-[#C69B60]'
                  }`}
                >
                  <Search className="h-5 w-5 text-[#C69B60]" />
                  <span className="mt-2 block text-sm font-semibold">
                    Enter another place
                  </span>
                  <span className="mt-1 block text-[11px] opacity-75">
                    Home, hotel, or station
                  </span>
                </button>
              </div>
              {startMode === 'custom' && (
                <input
                  type="text"
                  value={customStartText}
                  onChange={(e) => setCustomStartText(e.target.value)}
                  placeholder="Enter starting place..."
                  className="w-full max-w-md rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-4 py-2.5 text-sm text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                />
              )}
            </div>
          )}

          {/* STEP 8: TRAVEL MODE */}
          {step === 8 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-3xl font-bold text-[#10251F]">
                  How will you travel around?
                </h3>
                <p className="mt-1.5 text-sm text-[#58655E]">
                  This helps us pick good routes and realistic travel times.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {TRIP_TRAVEL_OPTIONS.map((opt) => {
                  const active = travelMode === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTravelMode(opt.id)}
                      className={`rounded-2xl border p-4 text-left transition ${
                        active
                          ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                          : 'border-[#DFD4BC] bg-[#F6F3EB] text-[#10251F] hover:border-[#C69B60]'
                      }`}
                    >
                      <Car className={`h-5 w-5 ${active ? 'text-[#C69B60]' : 'text-[#1E4034]'}`} />
                      <span className="mt-2 block text-sm font-semibold">{opt.label}</span>
                      <span className={`mt-1 block text-xs ${active ? 'text-[#E9DFC9]/80' : 'text-[#58655E]'}`}>
                        {opt.desc}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* STEP 9: REVIEW & CREATE */}
          {step === 9 && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-3xl font-bold text-[#10251F]">
                  Everything looks great!
                </h3>
                <p className="mt-1.5 text-sm text-[#58655E]">
                  Click the button below and we’ll build your complete day-by-day trip plan.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-[#DFD4BC] bg-[#EFEADF] p-5 text-sm">
                <div>
                  <span className="block text-[10.5px] uppercase tracking-wider text-[#64706A]">Place</span>
                  <strong className="text-[#10251F]">{destination?.name}</strong>
                </div>
                <div>
                  <span className="block text-[10.5px] uppercase tracking-wider text-[#64706A]">Days & Dates</span>
                  <strong className="text-[#10251F]">
                    {totalDays} {totalDays === 1 ? 'Day' : 'Days'} · {startDate}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10.5px] uppercase tracking-wider text-[#64706A]">Daily Time</span>
                  <strong className="text-[#10251F]">
                    {useSeparateTimes ? 'Custom per day' : `${startTime} to ${endTime}`}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10.5px] uppercase tracking-wider text-[#64706A]">Budget</span>
                  <strong className="text-[#10251F]">
                    {customBudget ? `₹${Number(customBudget).toLocaleString()}` : budget}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Footer */}
        <div className="mt-8 flex items-center justify-between gap-3 border-t border-[#ECE4D3] pt-5">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1 || generating}
            className="btn-secondary-cream inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>

          {step < 9 ? (
            <button
              type="button"
              onClick={handleNext}
              className="btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
            >
              Next Step
              <ArrowRight className="h-4 w-4 text-[#C69B60]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={generating}
              className="btn-gold inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-bold disabled:opacity-60"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating Your Trip...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  CREATE MY TRIP
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
