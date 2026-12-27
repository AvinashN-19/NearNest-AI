import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  MapPin,
  Play,
  Square,
  Compass,
  Route,
  Download,
  Trash2,
  WifiOff,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  RefreshCw,
  HardDrive,
  X,
} from 'lucide-react'
import ReturnCompass from '../components/ReturnCompass'
import OfflineReturnMap from '../components/OfflineReturnMap'
import ErrorBoundary from '../components/ErrorBoundary'
import { useApp } from '../context/AppContext'
import { reverseGeocode } from '../services/nominatimService'
import {
  saveStartingPoint,
  loadStartingPoint,
  deleteStartingPoint,
  saveRecordingState,
  loadRecordingState,
  appendTrailPoint,
  loadTrailPoints,
  clearTrailPoints,
} from '../services/offlineReturnStore'
import {
  estimateTilePack,
  downloadOfflineMapPack,
  loadMapPacks,
  deleteMapPack,
} from '../services/offlineTileService'
import {
  calculateBearingDeg,
  bearingToCardinal,
  formatDistanceReturn,
  computePathDistanceKm,
  getNextRetraceWaypoint,
  getProgressTrend,
  formatElapsedTime,
  formatBytes,
} from '../utils/returnNavMath'
import { haversineDistanceKm } from '../utils/geo'
import { formatEmergencyTime, getAccuracyLabel } from '../utils/emergencyNumbers'

const MAP_RADIUS_OPTIONS = [1, 1.5, 2]

export default function OfflineReturnPage() {
  const { showToast } = useApp()

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  // Persisted IndexedDB state
  const [startPoint, setStartPoint] = useState(null)
  const [trail, setTrail] = useState([])
  const [isRecording, setIsRecording] = useState(false)
  const [recordingStartedAt, setRecordingStartedAt] = useState(null)
  const [lastTrailUpdate, setLastTrailUpdate] = useState(null)
  const [packs, setPacks] = useState([])
  const [elapsedMs, setElapsedMs] = useState(0)

  // Live GPS state
  const [currentGps, setCurrentGps] = useState(null)
  const [gpsStatus, setGpsStatus] = useState('idle') // idle | searching | connected | error
  const [gpsError, setGpsError] = useState(null)
  const watchIdRef = useRef(null)
  const lastRecordedRef = useRef(null)

  // Return modes
  const [activeMode, setActiveMode] = useState('none') // none | direct | retrace
  const prevDistKmRef = useRef(null)
  const [progressTrend, setProgressTrend] = useState(null)

  // Replace-start confirmation
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false)

  // Offline map download state
  const [mapRadiusKm, setMapRadiusKm] = useState(1.5)
  const [downloadingMap, setDownloadingMap] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState(null)
  const [downloadError, setDownloadError] = useState(null)
  const downloadAbortRef = useRef(null)

  // Load saved offline data on mount
  useEffect(() => {
    let active = true
    Promise.all([loadStartingPoint(), loadTrailPoints(), loadRecordingState(), loadMapPacks()]).then(
      ([sp, pts, rec, savedPacks]) => {
        if (!active) return
        if (sp) setStartPoint(sp)
        if (Array.isArray(pts) && pts.length > 0) {
          setTrail(pts)
          lastRecordedRef.current = pts[pts.length - 1]
          setLastTrailUpdate(pts[pts.length - 1].timestamp || null)
        }
        if (rec?.startedAt) setRecordingStartedAt(rec.startedAt)
        setPacks(savedPacks || [])
      }
    )
    return () => {
      active = false
    }
  }, [])

  // Online / offline status listeners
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

  // Elapsed timer while exploring
  useEffect(() => {
    if (!isRecording || !recordingStartedAt) return
    const tick = () => setElapsedMs(Date.now() - recordingStartedAt)
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [isRecording, recordingStartedAt])

  // Cleanup GPS watch & active downloads on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current)
      }
      if (downloadAbortRef.current) {
        downloadAbortRef.current.abort()
      }
    }
  }, [])

  const getSingleGpsFix = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsStatus('error')
      setGpsError('Your device or browser does not support GPS.')
      return Promise.reject(new Error('No geolocation'))
    }
    setGpsStatus('searching')
    setGpsError(null)
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const fix = {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
            timestamp: Date.now(),
          }
          setCurrentGps(fix)
          setGpsStatus('connected')
          resolve(fix)
        },
        (err) => {
          setGpsStatus('error')
          if (err?.code === 1) {
            setGpsError('GPS permission was denied. Allow location access in browser settings.')
          } else if (err?.code === 2) {
            setGpsError('GPS signal unavailable. Move outdoors away from thick cover if safe.')
          } else if (err?.code === 3) {
            setGpsError('GPS timed out. Please try again.')
          } else {
            setGpsError('Could not read GPS location.')
          }
          reject(err)
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      )
    })
  }, [])

  const ensureLiveWatch = useCallback(
    (recordToTrail = false) => {
      if (!navigator.geolocation) {
        setGpsStatus('error')
        setGpsError('Your device does not support GPS.')
        return false
      }
      if (watchIdRef.current != null) {
        navigator.geolocation.clearWatch(watchIdRef.current)
        watchIdRef.current = null
      }
      setGpsStatus('searching')
      setGpsError(null)

      const id = navigator.geolocation.watchPosition(
        async (pos) => {
          const fix = {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
            timestamp: Date.now(),
          }
          setCurrentGps(fix)
          setGpsStatus('connected')

          if (recordToTrail) {
            const last = lastRecordedRef.current
            const distKm = last
              ? haversineDistanceKm(last.lat, last.lon, fix.lat, fix.lon)
              : Infinity
            const elapsedSec = last ? (fix.timestamp - last.timestamp) / 1000 : Infinity

            // Avoid saving duplicate jitter points (< 8 m unless > 60 s passed)
            if (distKm >= 0.008 || elapsedSec >= 60) {
              lastRecordedRef.current = fix
              setLastTrailUpdate(fix.timestamp)
              setTrail((prev) => [...prev, fix])
              await appendTrailPoint(fix)
            }
          }
        },
        (err) => {
          setGpsStatus('error')
          if (err?.code === 1) {
            setGpsError('GPS permission denied. Enable location permission to continue.')
          } else {
            setGpsError('Weak or unavailable GPS signal. Waiting for a clear fix…')
          }
        },
        { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
      )
      watchIdRef.current = id
      return true
    },
    []
  )

  // Save starting point
  const doSaveStartingPoint = async () => {
    setConfirmReplaceOpen(false)
    try {
      const fix = await getSingleGpsFix()
      let placeName = 'Saved Starting Point'
      if (navigator.onLine) {
        try {
          const geo = await reverseGeocode(fix.lat, fix.lon)
          if (geo?.name) placeName = geo.name
        } catch {
          // Keep simple name when reverse geocoding fails
        }
      }
      const saved = {
        lat: fix.lat,
        lon: fix.lon,
        accuracy: fix.accuracy,
        name: placeName,
        savedAt: Date.now(),
      }
      await saveStartingPoint(saved)
      setStartPoint(saved)
      showToast('Your starting point is saved offline!')
    } catch {
      // gpsError already displayed
    }
  }

  const handleSaveStartClick = () => {
    if (startPoint) {
      setConfirmReplaceOpen(true)
    } else {
      doSaveStartingPoint()
    }
  }

  const handleDeleteStart = async () => {
    await deleteStartingPoint()
    setStartPoint(null)
    setActiveMode('none')
    prevDistKmRef.current = null
    setProgressTrend(null)
    showToast('Saved starting point deleted', 'neutral')
  }

  // Recording breadcrumb trail
  const handleStartExploring = async () => {
    const startedAt = Date.now()
    setRecordingStartedAt(startedAt)
    setIsRecording(true)
    setElapsedMs(0)
    await saveRecordingState({ isRecording: true, startedAt, lastUpdate: startedAt })

    // Automatically save starting point if none exists yet
    if (!startPoint) {
      try {
        const fix = await getSingleGpsFix()
        const sp = {
          lat: fix.lat,
          lon: fix.lon,
          accuracy: fix.accuracy,
          name: 'Trip Starting Point',
          savedAt: fix.timestamp,
        }
        await saveStartingPoint(sp)
        setStartPoint(sp)
        lastRecordedRef.current = fix
        setLastTrailUpdate(fix.timestamp)
        setTrail((prev) => [...prev, fix])
        await appendTrailPoint(fix)
      } catch {
        // Still allow watchPosition to start below
      }
    }

    ensureLiveWatch(true)
    showToast('Recording your travel path locally')
  }

  const handleStopRecording = async () => {
    setIsRecording(false)
    if (watchIdRef.current != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
    }
    await saveRecordingState({
      isRecording: false,
      startedAt: recordingStartedAt,
      lastUpdate: Date.now(),
    })
    showToast('Recording stopped — your path is saved offline')
  }

  const handleDeleteTrail = async () => {
    await clearTrailPoints()
    setTrail([])
    lastRecordedRef.current = null
    setLastTrailUpdate(null)
    setRecordingStartedAt(null)
    setElapsedMs(0)
    if (activeMode === 'retrace') setActiveMode('none')
    showToast('Recorded path deleted', 'neutral')
  }

  // Return modes
  const handleTakeMeBack = async () => {
    setActiveMode('direct')
    ensureLiveWatch(isRecording)
  }

  const handleFollowPreviousPath = async () => {
    setActiveMode('retrace')
    ensureLiveWatch(isRecording)
  }

  // Distance & bearing to saved starting point
  const directDistanceKm = useMemo(() => {
    if (!startPoint || !currentGps) return null
    return haversineDistanceKm(currentGps.lat, currentGps.lon, startPoint.lat, startPoint.lon)
  }, [startPoint, currentGps])

  const directBearingDeg = useMemo(() => {
    if (!startPoint || !currentGps) return null
    return calculateBearingDeg(currentGps.lat, currentGps.lon, startPoint.lat, startPoint.lon)
  }, [startPoint, currentGps])

  // Track "getting closer" vs "moving away"
  useEffect(() => {
    if (!Number.isFinite(directDistanceKm)) return
    if (prevDistKmRef.current == null) {
      prevDistKmRef.current = directDistanceKm
      return
    }
    const trend = getProgressTrend(prevDistKmRef.current, directDistanceKm)
    if (trend) {
      setProgressTrend(trend)
      prevDistKmRef.current = directDistanceKm
    }
  }, [directDistanceKm])

  const trailDistanceKm = useMemo(() => computePathDistanceKm(trail), [trail])
  const retraceInfo = useMemo(
    () => getNextRetraceWaypoint(trail, currentGps),
    [trail, currentGps]
  )

  const accuracyInfo = getAccuracyLabel(currentGps?.accuracy)
  const mapCenterTarget = startPoint || currentGps
  const tileEstimate = useMemo(
    () =>
      mapCenterTarget
        ? estimateTilePack({
            lat: mapCenterTarget.lat,
            lon: mapCenterTarget.lon,
            radiusKm: mapRadiusKm,
          })
        : null,
    [mapCenterTarget, mapRadiusKm]
  )

  // Offline map download
  const handleDownloadMap = async () => {
    let target = startPoint || currentGps
    if (!target) {
      try {
        target = await getSingleGpsFix()
      } catch {
        setDownloadError('Turn on GPS or save a starting point first to choose a map area.')
        return
      }
    }

    setDownloadingMap(true)
    setDownloadError(null)
    setDownloadProgress({ done: 0, total: tileEstimate?.tiles?.length || 0, percent: 0, bytes: 0 })

    const abort = new AbortController()
    downloadAbortRef.current = abort

    try {
      const pack = await downloadOfflineMapPack({
        name: startPoint?.name || `Saved Area (${mapRadiusKm} km)`,
        lat: target.lat,
        lon: target.lon,
        radiusKm: mapRadiusKm,
        onProgress: (p) => setDownloadProgress(p),
        signal: abort.signal,
      })
      setPacks((prev) => [pack, ...prev])
      showToast(`Offline map saved (${formatBytes(pack.sizeBytes)})`)
    } catch (err) {
      if (err?.name === 'AbortError') {
        setDownloadError('Map download cancelled.')
      } else {
        setDownloadError(err?.message || 'Could not download offline map right now.')
      }
    } finally {
      setDownloadingMap(false)
      downloadAbortRef.current = null
    }
  }

  const handleRemovePack = async (packId) => {
    try {
      await deleteMapPack(packId)
      setPacks((prev) => prev.filter((p) => p.id !== packId))
      showToast('Offline map removed', 'neutral')
    } catch {
      showToast('Could not remove map pack', 'neutral')
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F3EB] pt-24 pb-24 text-[#242A27]">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Offline status banner */}
        {!isOnline && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-950">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold">You are offline — Offline Return Navigation still works</p>
              <p className="mt-0.5 text-xs leading-relaxed">
                Your saved starting point, recorded walking path, GPS compass, and downloaded maps
                are stored directly on this phone.
              </p>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#1E4034]/12 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#1E4034]">
              <Compass className="h-3.5 w-3.5" />
              Offline Return Navigation
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#10251F]">
              Find Your Way Back Safely
            </h1>
            <p className="mt-1 text-sm text-[#4C5852]">
              Save your start, record your path, and use GPS + compass even with zero mobile internet.
            </p>
          </div>
          <Link
            to="/emergency"
            className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-3 text-sm font-bold text-white shadow hover:bg-red-700 transition"
          >
            <ShieldAlert className="h-4 w-4" />
            I AM LOST / SOS
          </Link>
        </div>

        {/* GPS Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFD4BC] bg-white px-5 py-3.5 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-bold text-[#10251F]">
              GPS status:{' '}
              <span
                className={
                  gpsStatus === 'connected'
                    ? 'text-emerald-700'
                    : gpsStatus === 'searching'
                    ? 'text-amber-700'
                    : gpsStatus === 'error'
                    ? 'text-red-700'
                    : 'text-[#64706A]'
                }
              >
                {gpsStatus === 'connected'
                  ? 'Connected'
                  : gpsStatus === 'searching'
                  ? 'Finding signal...'
                  : gpsStatus === 'error'
                  ? 'Unavailable'
                  : 'Standby'}
              </span>
            </span>
            {accuracyInfo && (
              <span className="text-[#4C5852]">Accuracy: {accuracyInfo.text}</span>
            )}
            {currentGps && (
              <span className="font-mono text-xs text-[#4C5852]">
                {currentGps.lat.toFixed(5)}, {currentGps.lon.toFixed(5)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => getSingleGpsFix().catch(() => {})}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#10251F] px-3.5 py-1.5 text-xs font-bold text-white"
          >
            <RefreshCw className={`h-3 w-3 ${gpsStatus === 'searching' ? 'animate-spin' : ''}`} />
            Update GPS
          </button>
        </div>

        {gpsError && (
          <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{gpsError}</span>
          </div>
        )}

        {/* Straight-line safety warning */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 leading-relaxed">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            <strong>Safety reminder:</strong> A straight-line compass arrow is <strong>not</strong> a
            safe walking trail. Never walk blindly across rivers, cliffs, dense forest, or
            restricted areas. Use <strong>Follow My Previous Path Back</strong> on safe trails only.
          </p>
        </div>

        {/* ================= 1. SAVE MY STARTING POINT ================= */}
        <section className="rounded-3xl border border-[#DFD4BC] bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#10251F]">1. Starting Point</h2>
              <p className="text-xs text-[#55615B]">
                Save where you parked, started hiking, or left your hotel. Stored only on this device.
              </p>
            </div>
            {startPoint && (
              <button
                type="button"
                onClick={handleDeleteStart}
                className="inline-flex items-center gap-1 rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3 w-3" />
                Delete
              </button>
            )}
          </div>

          {startPoint && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-1">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                Your Starting Point Saved
              </p>
              <p className="text-base font-bold text-[#10251F]">{startPoint.name}</p>
              <p className="font-mono text-sm text-[#1E4034]">
                {startPoint.lat.toFixed(6)}, {startPoint.lon.toFixed(6)}
              </p>
              <p className="text-xs text-[#4C5852]">
                Saved on: {formatEmergencyTime(startPoint.savedAt)}
              </p>
            </div>
          )}

          {confirmReplaceOpen ? (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3 text-sm text-amber-950">
              <p className="font-bold">Replace your saved starting point with your current location?</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={doSaveStartingPoint}
                  className="rounded-xl bg-[#10251F] px-4 py-2.5 text-xs font-bold text-white"
                >
                  Yes, Save New Point
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReplaceOpen(false)}
                  className="rounded-xl border border-amber-400 bg-white px-4 py-2.5 text-xs font-bold text-amber-900"
                >
                  Keep Old Point
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSaveStartClick}
              disabled={gpsStatus === 'searching'}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#10251F] px-5 py-4 text-base sm:text-lg font-extrabold text-white shadow hover:bg-[#1E4034] transition"
            >
              {gpsStatus === 'searching' ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#C69B60]" />
              ) : (
                <MapPin className="h-5 w-5 text-[#C69B60]" />
              )}
              {startPoint ? 'SAVE A NEW STARTING POINT' : 'SAVE MY STARTING POINT'}
            </button>
          )}
        </section>

        {/* ================= 2. RECORD MY TRAVEL PATH ================= */}
        <section className="rounded-3xl border border-[#DFD4BC] bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#10251F]">2. Record My Travel Path</h2>
              <p className="text-xs text-[#55615B]">
                Saves breadcrumbs locally (IndexedDB) so you can retrace your steps offline.
              </p>
            </div>
            {trail.length > 0 && !isRecording && (
              <button
                type="button"
                onClick={handleDeleteTrail}
                className="inline-flex items-center gap-1 rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3 w-3" />
                Delete Path
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl bg-[#F6F3EB] p-3">
              <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[#64706A]">
                Distance
              </span>
              <strong className="mt-0.5 block text-base sm:text-lg text-[#10251F]">
                {formatDistanceReturn(trailDistanceKm)}
              </strong>
            </div>
            <div className="rounded-2xl bg-[#F6F3EB] p-3">
              <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[#64706A]">
                Time
              </span>
              <strong className="mt-0.5 block text-base sm:text-lg text-[#10251F]">
                {formatElapsedTime(elapsedMs)}
              </strong>
            </div>
            <div className="rounded-2xl bg-[#F6F3EB] p-3">
              <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[#64706A]">
                Points
              </span>
              <strong className="mt-0.5 block text-base sm:text-lg text-[#10251F]">
                {trail.length}
              </strong>
            </div>
          </div>

          {lastTrailUpdate && (
            <p className="text-xs text-[#64706A]">
              Last GPS update saved: {formatEmergencyTime(lastTrailUpdate)}
            </p>
          )}

          {isRecording ? (
            <button
              type="button"
              onClick={handleStopRecording}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-5 py-4 text-base sm:text-lg font-extrabold text-white shadow hover:bg-red-700 transition"
            >
              <Square className="h-5 w-5 fill-current" />
              STOP RECORDING
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStartExploring}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 py-4 text-base sm:text-lg font-extrabold text-white shadow hover:bg-emerald-800 transition"
            >
              <Play className="h-5 w-5 fill-current" />
              START EXPLORING
            </button>
          )}

          <p className="text-[11px] text-[#64706A]">
            Note: Path recording continues offline as long as this browser tab stays open and GPS is
            enabled. Closing or suspending the browser stops recording.
          </p>
        </section>

        {/* ================= 3. RETURN ACTION BUTTONS ================= */}
        <section className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={!startPoint}
            onClick={handleTakeMeBack}
            className="flex items-center justify-center gap-2 rounded-2xl bg-[#C69B60] px-6 py-5 text-base sm:text-lg font-black text-[#10251F] shadow-md hover:brightness-95 disabled:opacity-45 transition"
          >
            <Compass className="h-6 w-6" />
            TAKE ME BACK
          </button>

          <button
            type="button"
            onClick={handleFollowPreviousPath}
            className="flex items-center justify-center gap-2 rounded-2xl bg-[#1E4034] px-6 py-5 text-base sm:text-lg font-black text-white shadow-md hover:bg-[#10251F] transition"
          >
            <Route className="h-6 w-6 text-[#C69B60]" />
            FOLLOW MY PREVIOUS PATH BACK
          </button>
        </section>

        {/* ================= RETURN TO STARTING POINT PANEL ================= */}
        {(activeMode === 'direct' || activeMode === 'retrace') && (
          <section className="rounded-3xl border-2 border-[#C69B60] bg-white p-5 sm:p-7 shadow-lg space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-[#10251F]">
                {activeMode === 'retrace'
                  ? 'Retrace Your Previous Path Back'
                  : 'Return to Your Starting Point'}
              </h2>
              <button
                type="button"
                onClick={() => setActiveMode('none')}
                className="rounded-full bg-[#F6F3EB] p-2 text-[#10251F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeMode === 'retrace' && trail.length < 2 && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                No walking path has been recorded yet. You can still use the{' '}
                <strong>starting-point compass</strong> below to see the straight-line direction back.
              </div>
            )}

            {/* Key readouts */}
            <div className="grid gap-3 sm:grid-cols-2 text-center">
              <div className="rounded-2xl bg-[#10251F] p-5 text-white">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#C69B60]">
                  {activeMode === 'retrace' && retraceInfo.nextWaypoint
                    ? 'Distance to Next Waypoint'
                    : 'Distance Remaining'}
                </p>
                <p className="mt-1 text-3xl sm:text-4xl font-black">
                  {activeMode === 'retrace' && retraceInfo.distanceToNextKm != null
                    ? formatDistanceReturn(retraceInfo.distanceToNextKm)
                    : directDistanceKm != null
                    ? formatDistanceReturn(directDistanceKm)
                    : 'Waiting for GPS'}
                </p>
                {activeMode === 'retrace' && trail.length >= 2 && (
                  <p className="mt-1 text-xs text-[#E9DFC9]">
                    {retraceInfo.arrivedAtStart
                      ? 'You are back near your starting point!'
                      : `${retraceInfo.remainingCount} recorded ${
                          retraceInfo.remainingCount === 1 ? 'waypoint' : 'waypoints'
                        } left to start`}
                  </p>
                )}
              </div>

              <div className="rounded-2xl bg-[#F6F3EB] p-5">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#64706A]">
                  Direction (Straight-Line)
                </p>
                <p className="mt-1 text-3xl sm:text-4xl font-black text-[#10251F]">
                  {activeMode === 'retrace' && retraceInfo.bearingToNextDeg != null
                    ? bearingToCardinal(retraceInfo.bearingToNextDeg)
                    : directBearingDeg != null
                    ? bearingToCardinal(directBearingDeg)
                    : '—'}
                </p>
                {progressTrend && (
                  <p
                    className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold ${
                      progressTrend === 'closer'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {progressTrend === 'closer' ? (
                      <>
                        <TrendingDown className="h-3.5 w-3.5" />
                        You are getting closer
                      </>
                    ) : (
                      <>
                        <TrendingUp className="h-3.5 w-3.5" />
                        You are moving away
                      </>
                    )}
                  </p>
                )}
              </div>
            </div>

            <ReturnCompass
              bearingDeg={
                activeMode === 'retrace' && retraceInfo.bearingToNextDeg != null
                  ? retraceInfo.bearingToNextDeg
                  : directBearingDeg
              }
              label={
                activeMode === 'retrace' && retraceInfo.nextWaypoint
                  ? 'Next Waypoint'
                  : startPoint?.name || 'Starting Point'
              }
            />
          </section>
        )}

        {/* ================= OFFLINE-READY MAP ================= */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold text-[#10251F]">
              Return Map (Offline-Ready)
            </h2>
            <p className="text-xs text-[#55615B]">
              <strong>S</strong> = Start · <strong>W</strong> = Next Waypoint · Dashed red = Straight line
            </p>
          </div>
          <ErrorBoundary compact>
            <OfflineReturnMap
              startPoint={startPoint}
              currentGps={currentGps}
              trail={activeMode === 'retrace' ? retraceInfo.reversedTrail : trail}
              nextWaypoint={retraceInfo.nextWaypoint}
              retracing={activeMode === 'retrace'}
            />
          </ErrorBoundary>
        </section>

        {/* ================= DOWNLOADABLE OFFLINE MAPS ================= */}
        <section className="rounded-3xl border border-[#DFD4BC] bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-[#10251F]">
              <HardDrive className="h-5 w-5 text-[#1E4034]" />
              Offline Map Downloads (Before Your Trip)
            </h2>
            <p className="mt-1 text-xs text-[#55615B]">
              Download OpenStreetMap tiles for your area while online so the map still displays
              without mobile internet. Respects OpenStreetMap usage limits (max 180 tiles per pack).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#4C5852]">Area size:</span>
            {MAP_RADIUS_OPTIONS.map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => setMapRadiusKm(km)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  mapRadiusKm === km
                    ? 'bg-[#10251F] text-white'
                    : 'border border-[#DFD4BC] bg-[#F6F3EB] text-[#10251F]'
                }`}
              >
                {km} km radius
              </button>
            ))}
            {tileEstimate && (
              <span className="text-xs text-[#64706A]">
                ≈ {tileEstimate.tiles.length} tiles ({formatBytes(tileEstimate.estimatedBytes)})
              </span>
            )}
          </div>

          {downloadingMap && downloadProgress ? (
            <div className="space-y-2 rounded-2xl bg-[#F6F3EB] p-4">
              <div className="flex items-center justify-between text-xs font-bold text-[#10251F]">
                <span>
                  Downloading map tiles… {downloadProgress.done}/{downloadProgress.total} (
                  {downloadProgress.percent}%)
                </span>
                <button
                  type="button"
                  onClick={() => downloadAbortRef.current?.abort()}
                  className="text-red-600 underline"
                >
                  Cancel
                </button>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#DFD4BC]">
                <div
                  className="h-full rounded-full bg-[#1E4034] transition-all"
                  style={{ width: `${downloadProgress.percent}%` }}
                />
              </div>
              <p className="text-[11px] text-[#64706A]">
                Saved so far: {formatBytes(downloadProgress.bytes)}
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleDownloadMap}
              disabled={!isOnline}
              className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#10251F] px-6 py-3 text-sm font-bold text-white hover:bg-[#1E4034] disabled:opacity-50 transition"
            >
              <Download className="h-4 w-4 text-[#C69B60]" />
              Download Offline Map
            </button>
          )}

          {downloadError && (
            <p className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs text-amber-950">
              {downloadError}
            </p>
          )}

          {packs.length > 0 ? (
            <div className="space-y-2 pt-2 border-t border-[#ECE4D3]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#64706A]">
                Saved Offline Maps ({packs.length})
              </p>
              {packs.map((pack) => (
                <div
                  key={pack.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#ECE4D3] bg-[#F6F3EB] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-sm text-[#10251F]">{pack.name}</p>
                    <p className="text-[#55615B]">
                      {pack.tileCount} tiles · {formatBytes(pack.sizeBytes)} · Saved{' '}
                      {formatEmergencyTime(pack.createdAt)} ·{' '}
                      <span className="font-semibold text-emerald-700">Available offline</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemovePack(pack.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-700"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#64706A]">
              No offline map packs saved yet. Download your area before entering low-signal zones.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
