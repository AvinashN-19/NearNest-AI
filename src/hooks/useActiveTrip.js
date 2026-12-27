import { useState, useEffect, useCallback, useRef } from 'react'
import { readStorage, writeStorage } from '../services/storage'
import { haversineDistanceKm, hasValidCoords } from '../utils/geo'
import { buildDaySchedule, calculateScheduleAdjustment } from '../utils/tripGenerator'
import {
  playSoftChime,
  sendBrowserNotification,
} from '../utils/notifications'

const AI_TRIP_KEY = 'nearnest_ai_trip_v1'
const TIMER_KEY = 'nearnest_trip_timer_v1'
const SETTINGS_KEY = 'nearnest_trip_settings_v1'

const DEFAULT_TIMER = {
  stopId: null,
  dayIndex: 0,
  status: 'idle', // 'idle' | 'running' | 'paused' | 'completed'
  durationSec: 3600,
  startedAt: null, // epoch ms when current run started
  accumulatedSec: 0, // seconds elapsed before current run
  sent10Min: false,
  sentDone: false,
}

const DEFAULT_SETTINGS = {
  soundEnabled: true,
  browserAlerts: false,
  gpsArrivalEnabled: false,
  alertedArrivalIds: [],
}

function computeRemainingSec(timer) {
  if (!timer || !timer.stopId) return 0
  if (timer.status === 'completed') return 0
  const runningDelta =
    timer.status === 'running' && timer.startedAt
      ? Math.max(0, (Date.now() - timer.startedAt) / 1000)
      : 0
  const elapsed = (timer.accumulatedSec || 0) + runningDelta
  return Math.max(0, Math.round((timer.durationSec || 0) - elapsed))
}

function computeElapsedMin(timer) {
  if (!timer || !timer.stopId) return 0
  const runningDelta =
    timer.status === 'running' && timer.startedAt
      ? Math.max(0, (Date.now() - timer.startedAt) / 1000)
      : 0
  return Math.round(((timer.accumulatedSec || 0) + runningDelta) / 60)
}

export function useActiveTrip(showToast) {
  const [trip, setTrip] = useState(() => readStorage(AI_TRIP_KEY, null))
  const [timer, setTimer] = useState(() => readStorage(TIMER_KEY, DEFAULT_TIMER))
  const [settings, setSettings] = useState(() =>
    readStorage(SETTINGS_KEY, DEFAULT_SETTINGS)
  )
  const [remainingSec, setRemainingSec] = useState(() => computeRemainingSec(readStorage(TIMER_KEY, DEFAULT_TIMER)))
  const [pendingAdjustment, setPendingAdjustment] = useState(null)
  const [arrivalPrompt, setArrivalPrompt] = useState(null)
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  const notifyRef = useRef({ showToast, settings })
  notifyRef.current = { showToast, settings }

  useEffect(() => {
    writeStorage(AI_TRIP_KEY, trip)
  }, [trip])

  useEffect(() => {
    writeStorage(TIMER_KEY, timer)
    setRemainingSec(computeRemainingSec(timer))
  }, [timer])

  useEffect(() => {
    writeStorage(SETTINGS_KEY, settings)
  }, [settings])

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const triggerReminder = useCallback((title, body) => {
    const { showToast: toastFn, settings: curSettings } = notifyRef.current
    toastFn?.(body)
    if (curSettings.soundEnabled) playSoftChime()
    if (curSettings.browserAlerts) sendBrowserNotification(title, body)
  }, [])

  // Timestamp-accurate countdown tick + visibilitychange sync (survives reload & tab sleep!)
  useEffect(() => {
    if (timer.status !== 'running') return

    const sync = () => {
      const rem = computeRemainingSec(timer)
      setRemainingSec(rem)

      if (rem <= 600 && rem > 0 && !timer.sent10Min && timer.durationSec >= 900) {
        triggerReminder('NearNest AI Reminder', 'You have 10 minutes left at this place.')
        setTimer((prev) => ({ ...prev, sent10Min: true }))
      }

      if (rem <= 0 && !timer.sentDone) {
        triggerReminder(
          'Visit time is complete',
          'Your visit time is over! Ready for your next destination?'
        )
        setTimer((prev) => ({
          ...prev,
          sentDone: true,
          status: 'paused',
          accumulatedSec: prev.durationSec,
          startedAt: null,
        }))
      }
    }

    sync()
    const id = setInterval(sync, 1000)
    const onVis = () => {
      if (document.visibilityState === 'visible') sync()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [timer, triggerReminder])

  const saveTrip = useCallback((newTrip) => {
    setTrip(newTrip)
    setPendingAdjustment(null)
    // IMPORTANT: Never auto-start timer when itinerary is created
    setTimer(DEFAULT_TIMER)
    setRemainingSec(0)
  }, [])

  const clearAiTrip = useCallback(() => {
    setTrip(null)
    setPendingAdjustment(null)
    setArrivalPrompt(null)
    setTimer(DEFAULT_TIMER)
    setRemainingSec(0)
  }, [])

  const updateDayRoute = useCallback((dayIndex, routeData) => {
    setTrip((prev) => {
      if (!prev?.dayPlans?.[dayIndex]) return prev
      const day = prev.dayPlans[dayIndex]
      const { schedule, startTime, finishTime, totalMinutes } = buildDaySchedule(
        day.stops,
        {
          dateObj: day.date ? new Date(`${day.date}T00:00:00`) : new Date(),
          startTimeMin: day.startTimeMin ?? 8 * 60,
          travelMode: prev.travelMode === 'flexible' ? 'driving' : prev.travelMode,
          startLocation: dayIndex === 0 ? prev.startLocation : null,
          legsOverride: routeData?.legs || null,
        }
      )
      const nextDays = prev.dayPlans.map((d, i) =>
        i === dayIndex
          ? {
              ...d,
              route: routeData,
              schedule,
              stops: schedule.filter((x) => !x.isBreak),
              startTime,
              finishTime,
              totalMinutes,
            }
          : d
      )
      return { ...prev, dayPlans: nextDays }
    })
  }, [])

  const startVisitTimer = useCallback((dayIndex, stop) => {
    if (!stop) return
    const durSec = Math.max(60, Math.round((stop.durationMin || 60) * 60))
    setTimer({
      stopId: stop.id,
      dayIndex,
      status: 'running',
      durationSec: durSec,
      startedAt: Date.now(),
      accumulatedSec: 0,
      sent10Min: false,
      sentDone: false,
    })
    showToast?.(`Visit timer started for ${stop.name}`)
  }, [showToast])

  const pauseTimer = useCallback(() => {
    setTimer((prev) => {
      if (prev.status !== 'running' || !prev.startedAt) return prev
      const extra = (Date.now() - prev.startedAt) / 1000
      return {
        ...prev,
        status: 'paused',
        accumulatedSec: (prev.accumulatedSec || 0) + extra,
        startedAt: null,
      }
    })
  }, [])

  const resumeTimer = useCallback(() => {
    setTimer((prev) => {
      if (prev.status !== 'paused') return prev
      return {
        ...prev,
        status: 'running',
        startedAt: Date.now(),
      }
    })
  }, [])

  const extendTimer = useCallback((extraMinutes = 15) => {
    setTimer((prev) => ({
      ...prev,
      durationSec: (prev.durationSec || 0) + extraMinutes * 60,
      sentDone: false,
      sent10Min: false,
    }))
    showToast?.(`Added ${extraMinutes} more minutes to this visit.`)
  }, [showToast])

  const markStopStatus = useCallback(
    (dayIndex, stopId, nextStatus, { checkExtraTime = false } = {}) => {
      let nextStopName = null
      let adjustment = null

      setTrip((prev) => {
        if (!prev?.dayPlans?.[dayIndex]) return prev
        const day = prev.dayPlans[dayIndex]
        const stopObj = day.stops.find((s) => s.id === stopId)

        if (checkExtraTime && stopObj && timer.stopId === stopId) {
          const spentMin = computeElapsedMin(timer)
          const plannedMin = stopObj.durationMin || 60
          const extra = spentMin - plannedMin
          if (extra >= 10) {
            adjustment = {
              dayIndex,
              ...calculateScheduleAdjustment(
                day.stops,
                stopId,
                extra,
                prev.travelMode,
                day.date ? new Date(`${day.date}T00:00:00`) : null
              ),
            }
          }
        }

        const nextStops = day.stops.map((s) =>
          s.id === stopId ? { ...s, status: nextStatus } : s
        )
        const nextSchedule = day.schedule.map((item) =>
          item.id === stopId ? { ...item, status: nextStatus } : item
        )

        const nextPending = nextStops.find((s) => s.status === 'pending')
        if (nextPending) nextStopName = nextPending.name

        const nextDays = prev.dayPlans.map((d, i) =>
          i === dayIndex ? { ...d, stops: nextStops, schedule: nextSchedule } : d
        )
        return { ...prev, dayPlans: nextDays }
      })

      if (timer.stopId === stopId) {
        setTimer(DEFAULT_TIMER)
        setRemainingSec(0)
      }

      if (adjustment?.updatedStops) {
        setPendingAdjustment(adjustment)
      }

      if (nextStatus === 'completed') {
        const msg = nextStopName
          ? `Great! You completed this place. Your next stop is ${nextStopName}.`
          : 'Great! You completed this place.'
        triggerReminder('Place Completed', msg)
      } else if (nextStatus === 'skipped') {
        showToast?.('Skipped this place. Moving to your next stop.', 'neutral')
      }
    },
    [timer, triggerReminder, showToast]
  )

  const acceptScheduleAdjustment = useCallback(() => {
    if (!pendingAdjustment) return
    const { dayIndex, updatedStops } = pendingAdjustment
    setTrip((prev) => {
      if (!prev?.dayPlans?.[dayIndex]) return prev
      const day = prev.dayPlans[dayIndex]
      const byId = new Map(updatedStops.map((s) => [s.id, s]))
      const nextSchedule = day.schedule.map((item) =>
        item.isBreak ? item : byId.get(item.id) || item
      )
      const lastActive = updatedStops.filter((s) => s.status !== 'skipped').slice(-1)[0]
      const nextDays = prev.dayPlans.map((d, i) =>
        i === dayIndex
          ? {
              ...d,
              stops: updatedStops,
              schedule: nextSchedule,
              finishTime: lastActive?.departureTime || d.finishTime,
            }
          : d
      )
      return { ...prev, dayPlans: nextDays }
    })
    setPendingAdjustment(null)
    showToast?.('Remaining schedule updated.')
  }, [pendingAdjustment, showToast])

  const rejectScheduleAdjustment = useCallback(() => {
    setPendingAdjustment(null)
    showToast?.('Kept your original schedule.', 'neutral')
  }, [showToast])

  const addExpense = useCallback((amount, note = '') => {
    const num = Number(amount)
    if (!Number.isFinite(num) || num <= 0) return
    setTrip((prev) => {
      if (!prev) return prev
      const prevExpenses = Array.isArray(prev.budget?.expenses) ? prev.budget.expenses : []
      return {
        ...prev,
        budget: {
          totalBudget: Number(prev.budget?.totalBudget) || 0,
          currency: prev.budget?.currency || '₹',
          expenses: [
            { id: `exp_${Date.now()}`, amount: num, note: (note || '').trim(), createdAt: Date.now() },
            ...prevExpenses,
          ],
        },
      }
    })
    showToast?.('Expense added.')
  }, [showToast])

  const updateExpense = useCallback((expenseId, amount, note) => {
    const num = Number(amount)
    if (!Number.isFinite(num) || num <= 0) return
    setTrip((prev) => {
      if (!prev?.budget?.expenses) return prev
      return {
        ...prev,
        budget: {
          ...prev.budget,
          expenses: prev.budget.expenses.map((e) =>
            e.id === expenseId ? { ...e, amount: num, note: (note || '').trim() } : e
          ),
        },
      }
    })
    showToast?.('Expense updated.')
  }, [showToast])

  const deleteExpense = useCallback((expenseId) => {
    setTrip((prev) => {
      if (!prev?.budget?.expenses) return prev
      return {
        ...prev,
        budget: {
          ...prev.budget,
          expenses: prev.budget.expenses.filter((e) => e.id !== expenseId),
        },
      }
    })
    showToast?.('Expense deleted.', 'neutral')
  }, [showToast])

  const updateTotalBudget = useCallback((value) => {
    const num = Math.max(0, Number(value) || 0)
    setTrip((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        budget: {
          totalBudget: num,
          currency: prev.budget?.currency || '₹',
          expenses: Array.isArray(prev.budget?.expenses) ? prev.budget.expenses : [],
        },
      }
    })
  }, [])

  const selectStay = useCallback((stayId) => {
    setTrip((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        selectedStayId: prev.selectedStayId === stayId ? null : stayId,
      }
    })
    showToast?.(stayId ? 'Stay choice saved to your trip!' : 'Skipped stay selection.')
  }, [showToast])

  const updateSettings = useCallback((partial) => {
    setSettings((prev) => ({ ...prev, ...partial }))
  }, [])

  // Optional GPS arrival check (only when user explicitly enables it)
  const checkArrival = useCallback(
    (dayIndex, currentStop) => {
      if (
        !settings.gpsArrivalEnabled ||
        !currentStop ||
        !hasValidCoords(currentStop) ||
        !navigator.geolocation ||
        timer.stopId === currentStop.id ||
        settings.alertedArrivalIds?.includes(currentStop.id)
      ) {
        return
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const distKm = haversineDistanceKm(
            pos.coords.latitude,
            pos.coords.longitude,
            currentStop.lat,
            currentStop.lon
          )
          if (distKm != null && distKm <= 0.25) {
            setArrivalPrompt({ dayIndex, stop: currentStop, distanceM: Math.round(distKm * 1000) })
            setSettings((prev) => ({
              ...prev,
              alertedArrivalIds: [...new Set([...(prev.alertedArrivalIds || []), currentStop.id])],
            }))
          }
        },
        () => {
          // Silently ignore denied/unavailable GPS during optional passive check
        },
        { timeout: 8000, maximumAge: 30000 }
      )
    },
    [settings.gpsArrivalEnabled, settings.alertedArrivalIds, timer.stopId]
  )

  return {
    trip,
    saveTrip,
    clearAiTrip,
    updateDayRoute,
    timer,
    remainingSec,
    startVisitTimer,
    pauseTimer,
    resumeTimer,
    extendTimer,
    markStopStatus,
    pendingAdjustment,
    acceptScheduleAdjustment,
    rejectScheduleAdjustment,
    addExpense,
    updateExpense,
    deleteExpense,
    updateTotalBudget,
    selectStay,
    settings,
    updateSettings,
    arrivalPrompt,
    dismissArrivalPrompt: () => setArrivalPrompt(null),
    checkArrival,
    isOnline,
  }
}
