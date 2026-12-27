import { hasValidCoords, haversineDistanceKm } from './geo'
import { estimateFallbackLeg } from '../services/routingService'

export const TRIP_INTEREST_OPTIONS = [
  { id: 'nature', label: 'Nature', osmCats: ['park', 'waterfall', 'viewpoint'], indoor: false },
  { id: 'mountains', label: 'Mountains', osmCats: ['viewpoint', 'adventure', 'park'], indoor: false },
  { id: 'waterfalls', label: 'Waterfalls', osmCats: ['waterfall', 'park'], indoor: false },
  { id: 'beaches', label: 'Beaches', osmCats: ['attraction', 'viewpoint', 'park'], indoor: false },
  { id: 'history', label: 'Historical places', osmCats: ['historic', 'museum'], indoor: true },
  { id: 'temples', label: 'Temples', osmCats: ['worship', 'historic'], indoor: true },
  { id: 'museums', label: 'Museums', osmCats: ['museum'], indoor: true },
  { id: 'adventure', label: 'Adventure', osmCats: ['adventure', 'waterfall', 'viewpoint'], indoor: false },
  { id: 'shopping', label: 'Shopping', osmCats: ['attraction', 'food_court'], indoor: true },
  { id: 'food', label: 'Food & restaurants', osmCats: ['restaurant', 'cafe', 'bakery', 'food_court', 'fast_food'], indoor: true },
  { id: 'photography', label: 'Photography', osmCats: ['viewpoint', 'historic', 'waterfall', 'worship', 'park'], indoor: false },
  { id: 'family', label: 'Family-friendly', osmCats: ['park', 'museum', 'attraction', 'restaurant'], indoor: false },
  { id: 'relaxing', label: 'Relaxing places', osmCats: ['park', 'cafe', 'viewpoint'], indoor: false },
]

export const TRIP_BUDGET_TIERS = [
  { id: 'budget', label: 'Budget-friendly', desc: 'Mostly free public sights, local eateries & low-cost stays' },
  { id: 'moderate', label: 'Moderate', desc: 'Comfortable mix of popular attractions, dining & activities' },
  { id: 'premium', label: 'Premium', desc: 'Relaxed pace, top landmarks & memorable dining stops' },
  { id: 'custom', label: 'Custom budget', desc: 'Enter the exact amount you plan to spend' },
]

export const TRIP_TRAVEL_OPTIONS = [
  { id: 'driving', label: 'Car', googleMode: 'driving', desc: 'Best for covering more places comfortably' },
  { id: 'two-wheeler', label: 'Bike / Scooter', googleMode: 'two-wheeler', desc: 'Fast & nimble through city streets' },
  { id: 'transit', label: 'Public transport', googleMode: 'transit', desc: 'Buses, metro & local transit' },
  { id: 'walking', label: 'Walking', googleMode: 'walking', desc: 'Compact, easy routes on foot' },
  { id: 'flexible', label: 'Flexible', googleMode: 'driving', desc: 'Mix walking & rides depending on distance' },
]

const INDOOR_CATEGORIES = new Set(['museum', 'worship', 'restaurant', 'cafe', 'bakery', 'food_court', 'fast_food'])

const CATEGORY_VISIT_MINUTES = {
  attraction: 60,
  park: 65,
  historic: 70,
  worship: 45,
  museum: 75,
  waterfall: 60,
  viewpoint: 40,
  adventure: 90,
  restaurant: 55,
  cafe: 40,
  bakery: 25,
  fast_food: 30,
  food_court: 45,
}

const DAY_THEMES = [
  { title: 'Iconic Highlights & Heritage', cats: ['historic', 'attraction', 'museum', 'worship'] },
  { title: 'Nature, Views & Outdoor Escapes', cats: ['park', 'waterfall', 'viewpoint', 'adventure'] },
  { title: 'Local Culture, Food & Leisure', cats: ['worship', 'museum', 'cafe', 'restaurant', 'bakery', 'park'] },
  { title: 'Hidden Gems & Relaxed Discovery', cats: ['attraction', 'viewpoint', 'historic', 'cafe'] },
]

const DAY_ABBR = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

/**
 * Simple honest check for OSM `opening_hours` strings (e.g. "Mo-Sa 09:00-18:00" or "24/7").
 * Returns { status: 'open' | 'closed' | 'unknown', note: string }.
 */
export function checkOpeningHoursStatus(hoursStr, dateObj, hourDecimal = 11) {
  if (!hoursStr || typeof hoursStr !== 'string') {
    return { status: 'unknown', note: 'Check opening hours before visiting' }
  }
  const clean = hoursStr.trim()
  if (clean === '24/7') {
    return { status: 'open', note: 'Open 24/7 (listed on OpenStreetMap)' }
  }

  const dayAbbr = dateObj ? DAY_ABBR[dateObj.getDay()] : null
  // Basic check if day is explicitly marked off e.g. "Mo off" or "Tue off"
  if (dayAbbr && new RegExp(`\\b${dayAbbr}\\s*off\\b`, 'i').test(clean)) {
    return { status: 'closed', note: `May be closed (${clean})` }
  }

  // Extract first simple HH:MM-HH:MM range
  const timeMatch = clean.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/)
  if (timeMatch) {
    const openH = Number(timeMatch[1]) + Number(timeMatch[2]) / 60
    const closeH = Number(timeMatch[3]) + Number(timeMatch[4]) / 60
    if (hourDecimal < openH || (closeH > openH && hourDecimal > closeH)) {
      return { status: 'closed', note: `Listed hours: ${clean}` }
    }
    return { status: 'open', note: `Listed hours: ${clean}` }
  }

  return { status: 'unknown', note: `Listed hours: ${clean}` }
}

function formatLocalDate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function formatMinutesToClock(totalMinutesFromMidnight) {
  const wrapped = ((Math.round(totalMinutesFromMidnight) % 1440) + 1440) % 1440
  const hrs24 = Math.floor(wrapped / 60)
  const mins = wrapped % 60
  const suffix = hrs24 >= 12 ? 'PM' : 'AM'
  const hrs12 = hrs24 % 12 === 0 ? 12 : hrs24 % 12
  return `${hrs12}:${String(mins).padStart(2, '0')} ${suffix}`
}

/**
 * Nearest-neighbor route optimizer followed by 2-opt swap pass
 * to eliminate unnecessary backtracking across a city.
 */
export function optimizeStopsOrder(stops, startPoint = null) {
  const valid = (Array.isArray(stops) ? stops : []).filter(hasValidCoords)
  if (valid.length <= 2) return valid

  const remaining = [...valid]
  const route = []

  let cur = hasValidCoords(startPoint)
    ? { lat: Number(startPoint.lat), lon: Number(startPoint.lon) }
    : null

  if (!cur) {
    route.push(remaining.shift())
    cur = { lat: Number(route[0].lat), lon: Number(route[0].lon) }
  }

  while (remaining.length > 0) {
    let bestIdx = 0
    let bestDist = Infinity
    for (let i = 0; i < remaining.length; i++) {
      const d = haversineDistanceKm(cur.lat, cur.lon, remaining[i].lat, remaining[i].lon)
      if (d != null && d < bestDist) {
        bestDist = d
        bestIdx = i
      }
    }
    const next = remaining.splice(bestIdx, 1)[0]
    route.push(next)
    cur = { lat: Number(next.lat), lon: Number(next.lon) }
  }

  // 2-opt improvement pass
  const pathDist = (arr) => {
    let sum = 0
    for (let i = 1; i < arr.length; i++) {
      sum += haversineDistanceKm(arr[i - 1].lat, arr[i - 1].lon, arr[i].lat, arr[i].lon) ?? 0
    }
    return sum
  }

  let improved = true
  let guard = 0
  while (improved && guard < 10) {
    improved = false
    guard++
    for (let i = 0; i < route.length - 2; i++) {
      for (let k = i + 2; k < route.length; k++) {
        const candidate = [
          ...route.slice(0, i + 1),
          ...route.slice(i + 1, k + 1).reverse(),
          ...route.slice(k + 1),
        ]
        if (pathDist(candidate) + 0.05 < pathDist(route)) {
          route.splice(0, route.length, ...candidate)
          improved = true
        }
      }
    }
  }

  return route
}

/**
 * Computes arrival/departure schedule + meal/rest breaks for a day's ordered stops.
 */
export function buildDaySchedule(orderedStops, { dateObj, startTimeMin = 9 * 60, travelMode = 'driving', startLocation = null, legsOverride = null }) {
  let clock = startTimeMin
  let lunchAdded = false
  let restAdded = false
  const items = []

  orderedStops.forEach((stop, idx) => {
    let travelFromPrevMin = 0
    let distanceFromPrevKm = 0

    if (idx === 0 && hasValidCoords(startLocation)) {
      const dist = haversineDistanceKm(startLocation.lat, startLocation.lon, stop.lat, stop.lon)
      if (dist != null && dist > 0.25 && dist < 80) {
        const leg = estimateFallbackLeg(startLocation, stop, travelMode)
        travelFromPrevMin = leg.durationMin
        distanceFromPrevKm = leg.distanceKm
        clock += travelFromPrevMin
      }
    } else if (idx > 0) {
      const leg = legsOverride?.[idx - 1] || estimateFallbackLeg(orderedStops[idx - 1], stop, travelMode)
      travelFromPrevMin = leg.durationMin
      distanceFromPrevKm = leg.distanceKm
      clock += travelFromPrevMin
    }

    // Insert lunch break naturally around 12:30 PM - 2:00 PM if not already dining
    const isFood = ['restaurant', 'cafe', 'food_court', 'fast_food'].includes(stop.category)
    if (!lunchAdded && !isFood && clock >= 12 * 60 + 20 && clock <= 14 * 60 + 30) {
      items.push({
        id: `break_lunch_${idx}`,
        isBreak: true,
        breakType: 'meal',
        name: 'Lunch Break',
        subtitle: 'Relax and enjoy a local meal nearby',
        arrivalTime: formatMinutesToClock(clock),
        departureTime: formatMinutesToClock(clock + 50),
        durationMin: 50,
      })
      clock += 50
      lunchAdded = true
    }

    // Insert short afternoon rest/tea break around 4:15 PM
    if (!restAdded && idx >= 2 && clock >= 16 * 60 && clock <= 17 * 60 + 30) {
      items.push({
        id: `break_rest_${idx}`,
        isBreak: true,
        breakType: 'rest',
        name: 'Tea & Rest Break',
        subtitle: 'Pause for water, snacks, or photos',
        arrivalTime: formatMinutesToClock(clock),
        departureTime: formatMinutesToClock(clock + 20),
        durationMin: 20,
      })
      clock += 20
      restAdded = true
    }

    const durationMin = stop.durationMin || CATEGORY_VISIT_MINUTES[stop.category] || 55
    const arrivalMin = clock
    const departureMin = clock + durationMin
    const hoursInfo = checkOpeningHoursStatus(stop.openingHours, dateObj, arrivalMin / 60)

    items.push({
      ...stop,
      isBreak: false,
      order: idx + 1,
      durationMin,
      travelFromPrevMin,
      distanceFromPrevKm,
      arrivalMin,
      departureMin,
      arrivalTime: formatMinutesToClock(arrivalMin),
      departureTime: formatMinutesToClock(departureMin),
      hoursStatus: hoursInfo.status,
      hoursNote: hoursInfo.note,
      status: stop.status || 'pending', // 'pending' | 'completed' | 'skipped'
    })

    clock = departureMin
  })

  return {
    schedule: items,
    startTime: formatMinutesToClock(startTimeMin),
    finishTime: formatMinutesToClock(clock),
    totalMinutes: Math.max(0, clock - startTimeMin),
  }
}

/**
 * Recalculates remaining stops when a user spends extra minutes at the current stop.
 * Never silently removes stops — flags any stop pushed late and suggests optional skips.
 */
export function calculateScheduleAdjustment(stops, completedStopId, extraMinutes, travelMode = 'driving', dateObj = null) {
  const idx = stops.findIndex((s) => s.id === completedStopId)
  if (idx === -1 || extraMinutes <= 0) return null

  const updated = stops.map((s) => ({ ...s }))
  const suggestedSkips = []

  // Shift remaining stops forward by extraMinutes
  let shift = extraMinutes
  for (let i = idx + 1; i < updated.length; i++) {
    const s = updated[i]
    if (s.status === 'completed' || s.status === 'skipped') continue
    const newArr = (s.arrivalMin ?? 9 * 60) + shift
    const newDep = newArr + (s.durationMin || 55)
    const hoursCheck = checkOpeningHoursStatus(s.openingHours, dateObj, newArr / 60)
    updated[i] = {
      ...s,
      arrivalMin: newArr,
      departureMin: newDep,
      arrivalTime: formatMinutesToClock(newArr),
      departureTime: formatMinutesToClock(newDep),
      hoursStatus: hoursCheck.status,
      hoursNote: hoursCheck.note,
    }
    if (newDep > 20 * 60 + 30 || hoursCheck.status === 'closed') {
      suggestedSkips.push(updated[i])
    }
  }

  return {
    extraMinutes: Math.round(extraMinutes),
    updatedStops: updated,
    suggestedSkips,
    newFinishTime: updated.filter((s) => s.status !== 'skipped').slice(-1)[0]?.departureTime || null,
    message:
      suggestedSkips.length > 0
        ? `You spent ${Math.round(extraMinutes)} extra minutes here. Remaining stops were shifted later, and ${suggestedSkips.length} stop(s) may run late.`
        : `You spent ${Math.round(extraMinutes)} extra minutes here. We updated the remaining timings for you.`,
  }
}

export function parseClockToMinutes(timeStr, fallbackMin = 9 * 60) {
  if (!timeStr || typeof timeStr !== 'string' || !timeStr.includes(':')) return fallbackMin
  const [h, m] = timeStr.split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallbackMin
  return Math.max(0, Math.min(1439, h * 60 + m))
}

function buildStaySuggestions(hotels, plannedStops) {
  const validHotels = (Array.isArray(hotels) ? hotels : []).filter(
    (h) => h && typeof h.name === 'string' && h.name.trim() && hasValidCoords(h)
  )
  if (validHotels.length === 0) return []

  const avgLat =
    plannedStops.length > 0
      ? plannedStops.reduce((s, p) => s + Number(p.lat), 0) / plannedStops.length
      : validHotels[0].lat
  const avgLon =
    plannedStops.length > 0
      ? plannedStops.reduce((s, p) => s + Number(p.lon), 0) / plannedStops.length
      : validHotels[0].lon

  const scored = validHotels.map((h) => {
    const distFromAttractionsKm = Number(
      (haversineDistanceKm(avgLat, avgLon, h.lat, h.lon) ?? 99).toFixed(1)
    )
    const starsNum = h.stars ? Number(h.stars) : null
    let tier = 'moderate'
    if (h.category === 'hostel' || h.category === 'guest_house' || (starsNum && starsNum <= 2)) {
      tier = 'budget'
    } else if (h.category === 'resort' || (starsNum && starsNum >= 4)) {
      tier = 'premium'
    }
    return {
      ...h,
      tier,
      tierLabel:
        tier === 'budget' ? 'Budget-friendly' : tier === 'premium' ? 'Premium' : 'Moderate',
      distFromAttractionsKm,
    }
  })

  scored.sort((a, b) => a.distFromAttractionsKm - b.distFromAttractionsKm)

  const picks = []
  for (const tier of ['budget', 'moderate', 'premium']) {
    const matching = scored.filter((s) => s.tier === tier).slice(0, 2)
    picks.push(...matching)
  }
  if (picks.length < 4) {
    const used = new Set(picks.map((p) => p.id))
    for (const s of scored) {
      if (picks.length >= 6) break
      if (!used.has(s.id)) picks.push(s)
    }
  }
  return picks.slice(0, 6)
}

/**
 * Generates a realistic multi-day itinerary using real OpenStreetMap candidates.
 * Strictly respects each day's chosen starting & ending times!
 */
export function generateSmartTrip({
  destination,
  days = 1,
  startDate,
  dayTimings = [], // optional [{ start: '08:00', end: '20:00' }] per day
  defaultStartTime = '08:00',
  defaultEndTime = '20:00',
  interests = ['nature', 'history', 'food'],
  budget = 'moderate',
  customBudget = '',
  startLocation = null,
  travelMode = 'driving',
  weatherByDate = {},
  candidates = [],
  hotelCandidates = [],
}) {
  const numDays = Math.max(1, Math.min(7, Number(days) || 1))
  const validCandidates = (Array.isArray(candidates) ? candidates : []).filter(
    (c) => c && typeof c.name === 'string' && c.name.trim() && hasValidCoords(c)
  )

  const interestCats = new Set()
  interests.forEach((id) => {
    const found = TRIP_INTEREST_OPTIONS.find((opt) => opt.id === id)
    if (found) found.osmCats.forEach((c) => interestCats.add(c))
  })

  const startBase = startDate ? new Date(`${startDate}T00:00:00`) : new Date()

  const scored = validCandidates.map((place) => {
    let score = 0
    const isIndoor = INDOOR_CATEGORIES.has(place.category)
    if (interestCats.has(place.category)) score += 45
    if (place.wikipedia || place.tags?.wikipedia || place.tags?.wikidata) score += 28
    if (place.imageUrl) score += 12
    if (place.openingHours) score += 10
    if (place.address) score += 6
    if (budget === 'budget' && (place.fee === 'no' || ['park', 'viewpoint', 'worship', 'waterfall'].includes(place.category))) {
      score += 14
    }
    if (place.category === 'attraction' || place.category === 'historic' || place.category === 'waterfall') {
      score += 10
    }
    return { ...place, score, isIndoor }
  })

  scored.sort((a, b) => b.score - a.score)

  const usedIds = new Set()
  const dayPlans = []
  let trimmedForTime = 0

  for (let d = 0; d < numDays; d++) {
    const dateObj = new Date(startBase)
    dateObj.setDate(startBase.getDate() + d)
    const dateStr = formatLocalDate(dateObj)
    const weather = weatherByDate?.[dateStr] || null
    const theme = DAY_THEMES[d % DAY_THEMES.length]

    const dayStartStr = dayTimings?.[d]?.start || defaultStartTime
    const dayEndStr = dayTimings?.[d]?.end || defaultEndTime
    const startTimeMin = parseClockToMinutes(dayStartStr, 8 * 60)
    const rawEndMin = parseClockToMinutes(dayEndStr, 20 * 60)
    const endTimeMin = rawEndMin > startTimeMin + 60 ? rawEndMin : startTimeMin + 60
    const availableMin = endTimeMin - startTimeMin
    const maxStopsCap = Math.max(1, Math.min(travelMode === 'walking' ? 5 : 6, Math.floor(availableMin / 95)))

    const dayCandidates = scored
      .filter((c) => !usedIds.has(c.id))
      .map((c) => {
        let dayScore = c.score
        if (theme.cats.includes(c.category)) dayScore += 18
        if (weather?.rainy) dayScore += c.isIndoor ? 30 : -18
        const hrsCheck = checkOpeningHoursStatus(c.openingHours, dateObj, 11)
        if (hrsCheck.status === 'closed') dayScore -= 80
        return { ...c, dayScore }
      })
      .sort((a, b) => b.dayScore - a.dayScore)

    const pool = []
    const catCount = {}
    const hasFoodInterest = interests.includes('food')
    let foodPicked = false

    for (const item of dayCandidates) {
      if (pool.length >= maxStopsCap) break
      const isFood = ['restaurant', 'cafe', 'food_court', 'fast_food', 'bakery'].includes(item.category)
      if (isFood && foodPicked && !hasFoodInterest) continue
      if ((catCount[item.category] || 0) >= 2 && dayCandidates.length > maxStopsCap + 2) continue
      if (checkOpeningHoursStatus(item.openingHours, dateObj, 11).status === 'closed') continue
      pool.push(item)
      catCount[item.category] = (catCount[item.category] || 0) + 1
      if (isFood) foodPicked = true
    }

    // Fit ordered stops STRICTLY inside [startTimeMin, endTimeMin]
    let ordered = optimizeStopsOrder(pool, d === 0 ? startLocation : null)
    let built = buildDaySchedule(ordered, {
      dateObj,
      startTimeMin,
      travelMode: travelMode === 'flexible' ? 'driving' : travelMode,
      startLocation: d === 0 ? startLocation : null,
    })

    while (ordered.length > 1 && startTimeMin + built.totalMinutes > endTimeMin) {
      ordered = ordered.slice(0, ordered.length - 1)
      trimmedForTime++
      built = buildDaySchedule(ordered, {
        dateObj,
        startTimeMin,
        travelMode: travelMode === 'flexible' ? 'driving' : travelMode,
        startLocation: d === 0 ? startLocation : null,
      })
    }

    ordered.forEach((s) => usedIds.add(s.id))

    dayPlans.push({
      dayNumber: d + 1,
      date: dateStr,
      title: weather?.rainy ? `Indoor-Friendly · ${theme.title}` : theme.title,
      weather,
      plannedStartStr: dayStartStr,
      plannedEndStr: dayEndStr,
      startTimeMin,
      endTimeMin,
      stops: built.schedule.filter((item) => !item.isBreak),
      schedule: built.schedule,
      startTime: built.startTime,
      finishTime: built.finishTime,
      totalMinutes: built.totalMinutes,
      route: null,
    })
  }

  const allPlannedStops = dayPlans.flatMap((d) => d.stops)
  const staySuggestions = numDays >= 2 ? buildStaySuggestions(hotelCandidates, allPlannedStops) : []
  const overflowCount = Math.max(0, scored.length - usedIds.size)

  const parsedBudget = Number(customBudget)
  const initialTotalBudget =
    Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : 0

  return {
    id: `trip_${Date.now()}`,
    title: `${destination.name} ${numDays === 1 ? 'Day Trip' : `${numDays}-Day Adventure`}`,
    destination,
    daysCount: numDays,
    startDate: startDate || formatLocalDate(startBase),
    interests,
    budgetTier: budget,
    travelMode,
    startLocation,
    createdAt: Date.now(),
    engineNote:
      'Created with NearNest AI’s smart rule-based planner using real OpenStreetMap places, opening hours, weather, and route ordering.',
    overflowCount,
    trimmedForTime,
    dayPlans,
    staySuggestions,
    selectedStayId: null,
    budget: {
      totalBudget: initialTotalBudget,
      currency: '₹',
      expenses: [], // [{ id, amount, note, createdAt }]
    },
  }
}
