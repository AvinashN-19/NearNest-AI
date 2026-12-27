import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  Phone,
  ShieldAlert,
  Hospital,
  MapPin,
  Copy,
  Share2,
  Navigation,
  ExternalLink,
  RefreshCw,
  Loader2,
  WifiOff,
  Check,
  UserPlus,
  Trash2,
  Edit3,
  MessageSquare,
  Radio,
  Square,
  Flashlight,
  FlashlightOff,
  AlertTriangle,
  X,
  Maximize2,
  Info,
  Send,
  Users,
  CheckSquare,
  Square as EmptySquare,
  Compass,
} from 'lucide-react'
import InteractiveMap from '../components/InteractiveMap'
import ErrorBoundary from '../components/ErrorBoundary'
import { useApp } from '../context/AppContext'
import {
  loadCachedEmergencyData,
  fetchEmergencyServices,
  loadEmergencyContacts,
  saveEmergencyContacts,
  loadLastKnownGps,
  saveLastKnownGps,
} from '../services/emergencyService'
import { reverseGeocode } from '../services/nominatimService'
import {
  getEmergencyInfoForCountry,
  sanitizePhoneForTel,
  formatEmergencyTime,
  buildEmergencyShareMessage,
  buildMultiSmsHref,
  buildWhatsAppHref,
  getAccuracyLabel,
} from '../utils/emergencyNumbers'
import { buildGoogleMapsDirectionsUrl, formatDistance, haversineDistanceKm } from '../utils/geo'
import { loadStartingPoint, loadTrailPoints } from '../services/offlineReturnStore'
import {
  calculateBearingDeg,
  bearingToCardinal,
  formatDistanceReturn,
} from '../utils/returnNavMath'

const RADIUS_OPTIONS = [2, 5, 10]

function FacilityCard({ item, type }) {
  const dialable = sanitizePhoneForTel(item.phone)
  const isPolice = type === 'police'
  const mapsUrl = buildGoogleMapsDirectionsUrl(item, { travelMode: 'driving', navigate: true })

  return (
    <div
      className={`rounded-2xl border bg-white p-4 shadow-sm transition ${
        isPolice ? 'border-blue-200' : 'border-red-200'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                isPolice ? 'bg-blue-100 text-blue-800' : 'bg-red-100 text-red-800'
              }`}
            >
              {isPolice ? 'Police' : item.category === 'hospital' ? 'Hospital' : 'Clinic / Medical'}
            </span>
            {item.distanceKm != null && (
              <span className="text-xs font-bold text-[#10251F]">
                {formatDistance(item.distanceKm)} away
              </span>
            )}
          </div>
          <h3 className="mt-1.5 text-base font-bold text-[#10251F] leading-snug">
            {item.name}
          </h3>
          {item.address ? (
            <p className="mt-0.5 text-xs text-[#4C5852] leading-relaxed">{item.address}</p>
          ) : (
            <p className="mt-0.5 text-xs text-[#7B8680]">
              Address not listed on OpenStreetMap
            </p>
          )}
          {dialable ? (
            <p className="mt-1 text-xs font-semibold text-[#10251F]">
              Phone: {item.phone}
            </p>
          ) : (
            <p className="mt-1 text-xs text-[#6E7A74]">
              Phone number not listed — use map directions below.
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {dialable && (
          <a
            href={`tel:${dialable}`}
            className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-red-700 transition"
          >
            <Phone className="h-3.5 w-3.5" />
            Call Now
          </a>
        )}
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#10251F] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#1E4034] transition"
        >
          <Navigation className="h-3.5 w-3.5" />
          Open in Google Maps
        </a>
      </div>
    </div>
  )
}

export default function EmergencyPage() {
  const { location: appLocation, showToast } = useApp()

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  // Real GPS state (marks old cached coords honestly as `isLastKnown: true`)
  const [gps, setGps] = useState(() => {
    const last = loadLastKnownGps()
    if (last) return { ...last, isLastKnown: true }
    if (appLocation?.source === 'gps' && Number.isFinite(appLocation.lat)) {
      return {
        lat: appLocation.lat,
        lon: appLocation.lon,
        accuracy: null,
        updatedAt: appLocation.updatedAt || null,
        country: appLocation.country || '',
        isLastKnown: true,
      }
    }
    return null
  })
  const [gpsLoading, setGpsLoading] = useState(false)
  const [gpsError, setGpsError] = useState(null)
  const [copiedCoords, setCopiedCoords] = useState(false)
  const [copiedMsg, setCopiedMsg] = useState(false)

  // Share preview state (opens explicitly for Emergency Services OR Contacts OR Quick Share)
  const [shareSheet, setShareSheet] = useState(null)
  const [preparingShare, setPreparingShare] = useState(false)
  const [shareNote, setShareNote] = useState(null)

  // Cached & live nearby emergency services
  const [radiusKm, setRadiusKm] = useState(5)
  const [data, setData] = useState(() => loadCachedEmergencyData(loadLastKnownGps()))
  const [loadingServices, setLoadingServices] = useState(false)
  const [serviceError, setServiceError] = useState(null)
  const [usingCachedData, setUsingCachedData] = useState(false)
  const [selectedFacility, setSelectedFacility] = useState(null)

  // Dedicated high-visibility Emergency Mode overlay & Lost Traveller Mode
  const [emergencyMode, setEmergencyMode] = useState(false)
  const [lostModeOpen, setLostModeOpen] = useState(false)
  const [savedStartPoint, setSavedStartPoint] = useState(null)
  const [savedTrailCount, setSavedTrailCount] = useState(0)

  const openLostTravellerMode = useCallback(async () => {
    setLostModeOpen(true)
    const [sp, pts] = await Promise.all([loadStartingPoint(), loadTrailPoints()])
    setSavedStartPoint(sp)
    setSavedTrailCount(Array.isArray(pts) ? pts.length : 0)
  }, [])

  const lostDistKm = useMemo(() => {
    if (!savedStartPoint || !gps) return null
    return haversineDistanceKm(gps.lat, gps.lon, savedStartPoint.lat, savedStartPoint.lon)
  }, [savedStartPoint, gps])

  const lostBearingDeg = useMemo(() => {
    if (!savedStartPoint || !gps) return null
    return calculateBearingDeg(gps.lat, gps.lon, savedStartPoint.lat, savedStartPoint.lon)
  }, [savedStartPoint, gps])

  // Optional flashlight / torch control
  const [torchSupported, setTorchSupported] = useState(false)
  const [torchOn, setTorchOn] = useState(false)
  const [torchError, setTorchError] = useState(null)
  const torchStreamRef = useRef(null)

  // Emergency contacts saved locally + multi-select checkboxes
  const [contacts, setContacts] = useState(() => loadEmergencyContacts())
  const [selectedContactIds, setSelectedContactIds] = useState(() =>
    loadEmergencyContacts().map((c) => c.id)
  )
  const [contactFormOpen, setContactFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [contactName, setContactName] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactRelation, setContactRelation] = useState('')

  // Optional live location sharing (watchPosition)
  const [liveShareConfirmOpen, setLiveShareConfirmOpen] = useState(false)
  const [liveSharing, setLiveSharing] = useState(false)
  const [liveLastUpdate, setLiveLastUpdate] = useState(null)
  const watchIdRef = useRef(null)

  const policeSectionRef = useRef(null)
  const hospitalSectionRef = useRef(null)
  const contactsSectionRef = useRef(null)

  const countryName = gps?.country || appLocation?.country || ''
  const emergencyInfo = useMemo(() => getEmergencyInfoForCountry(countryName), [countryName])
  const accuracyInfo = getAccuracyLabel(gps?.accuracy)
  const hasNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const effectiveCenter = useMemo(() => {
    if (gps && Number.isFinite(gps.lat) && Number.isFinite(gps.lon)) {
      return {
        lat: gps.lat,
        lon: gps.lon,
        name: gps.isLastKnown ? 'Last Known Location' : 'Your Current Location',
        subtitle: `${gps.lat.toFixed(5)}, ${gps.lon.toFixed(5)}`,
        source: 'gps',
      }
    }
    return null
  }, [gps])

  const mapMarkers = useMemo(
    () => [...(data.police || []), ...(data.hospitals || [])],
    [data.police, data.hospitals]
  )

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

  useEffect(() => {
    saveEmergencyContacts(contacts)
    setSelectedContactIds((prev) => {
      const validIds = new Set(contacts.map((c) => c.id))
      return prev.filter((id) => validIds.has(id))
    })
  }, [contacts])

  useEffect(() => {
    const hasMedia = Boolean(
      typeof navigator !== 'undefined' &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === 'function'
    )
    setTorchSupported(hasMedia)
  }, [])

  useEffect(() => {
    return () => {
      if (watchIdRef.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current)
      }
      if (torchStreamRef.current) {
        torchStreamRef.current.getTracks().forEach((t) => t.stop())
      }
    }
  }, [])

  const loadFacilities = useCallback(
    async (coords, targetRadius = radiusKm, forceRefresh = false) => {
      if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lon)) return
      if (!navigator.onLine) {
        const cached = loadCachedEmergencyData(coords)
        setData(cached)
        setUsingCachedData(true)
        setServiceError('You are offline. Showing saved nearby places from your last online search.')
        return
      }

      setLoadingServices(true)
      setServiceError(null)
      setUsingCachedData(false)
      try {
        const res = await fetchEmergencyServices({
          lat: coords.lat,
          lon: coords.lon,
          radiusKm: targetRadius,
          forceRefresh,
        })
        setData(res)
      } catch (err) {
        const cached = loadCachedEmergencyData(coords)
        setData(cached)
        setUsingCachedData(Boolean(cached.updatedAt))
        setServiceError(
          err?.message ||
            'Could not load nearby police stations and hospitals right now. Please dial 112 directly if you need help.'
        )
      } finally {
        setLoadingServices(false)
      }
    },
    [radiusKm]
  )

  /**
   * Attempts a real fresh GPS fix.
   * Works even when mobile internet is off on devices with a hardware GPS chip.
   * Never fabricates coordinates.
   */
  const requestFreshGps = useCallback(
    async ({ timeoutMs = 12000, fetchPlaces = true } = {}) => {
      if (!navigator.geolocation) {
        setGpsError('Your device or browser does not support GPS location.')
        return { ok: false, fallbackGps: gps }
      }
      setGpsLoading(true)
      setGpsError(null)
      try {
        const pos = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: timeoutMs,
            maximumAge: 0,
          })
        })

        let detectedCountry = gps?.country || appLocation?.country || ''
        if (navigator.onLine) {
          try {
            const geo = await reverseGeocode(pos.coords.latitude, pos.coords.longitude)
            if (geo?.country) detectedCountry = geo.country
          } catch {
            // Keep real GPS coordinates even if reverse geocoding fails
          }
        }

        const nextGps = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
          updatedAt: Date.now(),
          country: detectedCountry,
          isLastKnown: false,
        }
        setGps(nextGps)
        saveLastKnownGps(nextGps)
        if (fetchPlaces) {
          loadFacilities(nextGps, radiusKm, false)
        }
        return { ok: true, gps: nextGps }
      } catch (err) {
        if (err?.code === 1) {
          setGpsError(
            'Location permission was blocked. Please allow location in your browser settings to share your exact GPS coordinates.'
          )
        } else if (err?.code === 2) {
          setGpsError('GPS signal is unavailable right now. Showing last known location if saved.')
        } else if (err?.code === 3) {
          setGpsError('Fresh GPS timed out. Showing last known location if saved.')
        } else {
          setGpsError('Could not read GPS location right now.')
        }
        return { ok: false, fallbackGps: gps }
      } finally {
        setGpsLoading(false)
      }
    },
    [gps, appLocation?.country, loadFacilities, radiusKm]
  )

  useEffect(() => {
    if (gps && Number.isFinite(gps.lat) && data.police.length === 0 && data.hospitals.length === 0) {
      if (navigator.onLine) {
        loadFacilities(gps, radiusKm, false)
      }
    }
  }, [])

  /**
   * Obtains the freshest possible real GPS coordinates, builds the exact
   * EMERGENCY ALERT message, opens the native share sheet automatically if supported,
   * and ALWAYS keeps a clear Share Preview Sheet open with SMS, WhatsApp & Copy buttons.
   */
  const prepareAndShareLocation = useCallback(
    async ({ mode = 'quick', targetContacts = [], autoOpenNativeShare = true } = {}) => {
      setPreparingShare(true)
      setShareNote(null)

      const result = await requestFreshGps({ timeoutMs: 8000, fetchPlaces: false })
      const usableGps = result.ok ? result.gps : result.fallbackGps
      const isLastKnown = !result.ok && Boolean(usableGps)

      const message = buildEmergencyShareMessage({
        coords: usableGps,
        accuracy: usableGps?.accuracy,
        countryName: usableGps?.country || countryName,
        timestamp: Date.now(),
        isLastKnown,
        coordsTimestamp: usableGps?.updatedAt || null,
      })

      const phones = (Array.isArray(targetContacts) ? targetContacts : [])
        .map((c) => c.phone)
        .filter(Boolean)

      const title =
        mode === 'services'
          ? 'Send Location to Emergency Services'
          : mode === 'contacts'
          ? `Send Location to ${
              targetContacts.length > 0
                ? targetContacts.map((c) => c.name).join(', ')
                : 'Emergency Contacts'
            }`
          : 'Send My Current Location'

      setShareSheet({
        mode,
        title,
        message,
        phones,
        singlePhone: phones.length === 1 ? phones[0] : null,
        isLastKnown,
        hasCoords: Boolean(usableGps),
        coords: usableGps,
      })
      setPreparingShare(false)

      if (autoOpenNativeShare && hasNativeShare && mode !== 'contacts') {
        try {
          await navigator.share({
            title: 'EMERGENCY ALERT - My Location',
            text: message,
          })
          setShareNote('Opened your phone’s share menu. We cannot confirm delivery automatically.')
        } catch (err) {
          if (err?.name !== 'AbortError') {
            setShareNote(
              'Use the SMS, WhatsApp, or Copy buttons below to send your emergency message.'
            )
          }
        }
      } else if (!hasNativeShare) {
        setShareNote(
          'Your browser does not support the native share menu. Use SMS, WhatsApp, or Copy Message below.'
        )
      }
    },
    [requestFreshGps, countryName, hasNativeShare]
  )

  const handleNativeShareFromSheet = async () => {
    if (!shareSheet) return
    if (!hasNativeShare) {
      setShareNote('Native share is not supported in this browser. Use SMS, WhatsApp, or Copy below.')
      return
    }
    try {
      await navigator.share({
        title: 'EMERGENCY ALERT - My Location',
        text: shareSheet.message,
      })
      setShareNote('Opened your phone’s share menu. Confirm sending in the app you chose.')
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setShareNote('Could not open share menu. Try SMS, WhatsApp, or Copy Message below.')
      }
    }
  }

  const handleCopyMessage = async () => {
    if (!shareSheet?.message) return
    try {
      await navigator.clipboard.writeText(shareSheet.message)
      setCopiedMsg(true)
      showToast('Emergency message copied')
      setTimeout(() => setCopiedMsg(false), 2500)
    } catch {
      showToast('Could not copy automatically — select the text above', 'neutral')
    }
  }

  const handleCopyCoords = async () => {
    if (!gps) return
    const text = `${gps.lat.toFixed(6)}, ${gps.lon.toFixed(6)} (https://www.google.com/maps?q=${gps.lat.toFixed(6)},${gps.lon.toFixed(6)})`
    try {
      await navigator.clipboard.writeText(text)
      setCopiedCoords(true)
      showToast('Location coordinates copied')
      setTimeout(() => setCopiedCoords(false), 2500)
    } catch {
      showToast('Copy failed — read the coordinates shown on screen', 'neutral')
    }
  }

  const handleFindPolice = async () => {
    policeSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (!gps) {
      await requestFreshGps({ fetchPlaces: true })
    } else if (data.police.length === 0 && navigator.onLine) {
      await loadFacilities(gps, radiusKm, false)
    }
  }

  const handleFindHospitals = async () => {
    hospitalSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (!gps) {
      await requestFreshGps({ fetchPlaces: true })
    } else if (data.hospitals.length === 0 && navigator.onLine) {
      await loadFacilities(gps, radiusKm, false)
    }
  }

  const handleScrollToContacts = () => {
    contactsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleRadiusChange = (nextRadius) => {
    setRadiusKm(nextRadius)
    if (gps) {
      loadFacilities(gps, nextRadius, false)
    }
  }

  const toggleContactSelected = (id) => {
    setSelectedContactIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const openAddContact = () => {
    setEditingId(null)
    setContactName('')
    setContactPhone('')
    setContactRelation('')
    setContactFormOpen(true)
  }

  const openEditContact = (c) => {
    setEditingId(c.id)
    setContactName(c.name)
    setContactPhone(c.phone)
    setContactRelation(c.relationship || '')
    setContactFormOpen(true)
  }

  const handleSaveContact = (e) => {
    e.preventDefault()
    const cleanName = contactName.trim()
    const cleanPhone = contactPhone.trim()
    if (!cleanName || !sanitizePhoneForTel(cleanPhone)) {
      showToast('Please enter a name and valid phone number', 'neutral')
      return
    }
    if (editingId) {
      setContacts((prev) =>
        prev.map((c) =>
          c.id === editingId
            ? { ...c, name: cleanName, phone: cleanPhone, relationship: contactRelation.trim() }
            : c
        )
      )
    } else {
      const newId = `ec_${Date.now()}`
      setContacts((prev) => [
        ...prev,
        { id: newId, name: cleanName, phone: cleanPhone, relationship: contactRelation.trim() },
      ])
      setSelectedContactIds((prev) => [...prev, newId])
    }
    setContactFormOpen(false)
    setEditingId(null)
    showToast('Emergency contact saved on this device')
  }

  const handleDeleteContact = (id) => {
    setContacts((prev) => prev.filter((c) => c.id !== id))
    showToast('Contact removed', 'neutral')
  }

  const selectedContacts = useMemo(
    () => contacts.filter((c) => selectedContactIds.includes(c.id)),
    [contacts, selectedContactIds]
  )

  const startLiveSharing = () => {
    setLiveShareConfirmOpen(false)
    if (!navigator.geolocation) {
      setGpsError('Your device does not support live GPS tracking.')
      return
    }
    setGpsError(null)
    setLiveSharing(true)

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const nextGps = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
          updatedAt: Date.now(),
          country: gps?.country || appLocation?.country || '',
          isLastKnown: false,
        }
        setGps(nextGps)
        setLiveLastUpdate(Date.now())
        saveLastKnownGps(nextGps)
      },
      (err) => {
        if (err?.code === 1) {
          setGpsError('Location permission denied — live sharing stopped.')
          stopLiveSharing()
        } else {
          setGpsError('Waiting for a clear GPS signal…')
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    )
    watchIdRef.current = id
    showToast('Live location tracking started on this device')
  }

  const stopLiveSharing = () => {
    if (watchIdRef.current != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
    }
    setLiveSharing(false)
    showToast('Live location sharing stopped', 'neutral')
  }

  const toggleTorch = async () => {
    setTorchError(null)
    if (torchOn && torchStreamRef.current) {
      torchStreamRef.current.getTracks().forEach((t) => t.stop())
      torchStreamRef.current = null
      setTorchOn(false)
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      })
      const track = stream.getVideoTracks()[0]
      const capabilities = track?.getCapabilities ? track.getCapabilities() : {}
      if (!capabilities.torch) {
        stream.getTracks().forEach((t) => t.stop())
        setTorchError('Flashlight control is not supported by this browser or device.')
        return
      }
      await track.applyConstraints({ advanced: [{ torch: true }] })
      torchStreamRef.current = stream
      setTorchOn(true)
    } catch {
      setTorchError('Could not turn on flashlight. Use your phone’s quick-settings torch button.')
    }
  }

  const primaryCallNumber = emergencyInfo.primary
  const googleLocationLink = gps
    ? `https://www.google.com/maps?q=${gps.lat.toFixed(6)},${gps.lon.toFixed(6)}`
    : null

  return (
    <div className="min-h-screen bg-[#F6F3EB] pt-24 pb-24 text-[#242A27]">
      {/* ================= SHARE LOCATION MODAL / SHEET ================= */}
      {shareSheet && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share Emergency Location"
          className="fixed inset-0 z-[140] flex items-end sm:items-center justify-center bg-black/65 p-3 sm:p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-red-600">
                  Ready to Share
                </p>
                <h2 className="text-lg sm:text-xl font-bold text-[#10251F]">
                  {shareSheet.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShareSheet(null)}
                aria-label="Close share menu"
                className="rounded-full bg-[#F6F3EB] p-2 text-[#10251F] hover:bg-[#E9DFC9]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {shareSheet.isLastKnown && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  Fresh GPS could not be obtained. This message uses your{' '}
                  <strong>last known saved location</strong>.
                </span>
              </div>
            )}

            {!shareSheet.hasCoords && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>
                  No GPS coordinates are available yet. You can still send this alert or call{' '}
                  <strong>{primaryCallNumber || 'emergency services'}</strong> immediately.
                </span>
              </div>
            )}

            {shareSheet.mode === 'services' && (
              <div className="rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] p-3 text-xs text-[#3F4A44] leading-relaxed">
                <strong>Important:</strong> This does <strong>not</strong> automatically notify
                police or ambulance. First call <strong>{primaryCallNumber || 'emergency services'}</strong>{' '}
                and follow the operator’s instructions on where to send this location message.
              </div>
            )}

            <pre className="whitespace-pre-wrap rounded-2xl border border-[#DFD4BC] bg-[#F6F3EB] p-3.5 font-sans text-xs sm:text-sm text-[#10251F] leading-relaxed">
              {shareSheet.message}
            </pre>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleNativeShareFromSheet}
                className="sm:col-span-2 flex items-center justify-center gap-2 rounded-2xl bg-red-600 px-5 py-3.5 text-sm font-bold text-white hover:bg-red-700 transition"
              >
                <Share2 className="h-4 w-4" />
                Open Phone Share Menu (SMS / WhatsApp / Apps)
              </button>

              <a
                href={buildMultiSmsHref(shareSheet.phones, shareSheet.message)}
                className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 transition"
              >
                <MessageSquare className="h-4 w-4" />
                Open SMS App
              </a>

              <a
                href={buildWhatsAppHref(shareSheet.message, shareSheet.singlePhone)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-2xl bg-[#128C7E] px-4 py-3 text-sm font-bold text-white hover:opacity-95 transition"
              >
                <Send className="h-4 w-4" />
                Share on WhatsApp
              </a>

              <button
                type="button"
                onClick={handleCopyMessage}
                className="sm:col-span-2 flex items-center justify-center gap-2 rounded-2xl border border-[#D8CCB2] bg-[#F6F3EB] px-4 py-2.5 text-xs font-bold text-[#10251F] hover:bg-[#E9DFC9] transition"
              >
                {copiedMsg ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
                {copiedMsg ? 'Message Copied!' : 'Copy Full Message'}
              </button>
            </div>

            {shareNote && (
              <p className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900">
                {shareNote}
              </p>
            )}
            <p className="text-[11px] text-[#64706A] text-center">
              Always press Send inside your SMS or WhatsApp app. Delivery is not confirmed by this website.
            </p>
          </div>
        </div>
      )}

      {/* ================= DEDICATED HIGH-VISIBILITY EMERGENCY MODE ================= */}
      {emergencyMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Emergency Mode"
          className="fixed inset-0 z-[120] overflow-y-auto bg-[#0D0F0E] px-4 py-6 text-white"
        >
          <div className="mx-auto max-w-xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded-full bg-red-500 animate-pulse" />
                <span className="text-lg font-extrabold tracking-wide text-red-400">
                  EMERGENCY MODE
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEmergencyMode(false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-bold text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
                Exit
              </button>
            </div>

            {!isOnline && (
              <div className="flex items-center gap-2 rounded-2xl border border-amber-400/50 bg-amber-950/70 px-4 py-3 text-sm text-amber-200">
                <WifiOff className="h-5 w-5 shrink-0" />
                <span>Offline: Phone dialer (tel:{primaryCallNumber || '112'}) and saved details still work.</span>
              </div>
            )}

            {/* Giant Call 112 Button (pure native tel: link) */}
            {primaryCallNumber ? (
              <a
                href={`tel:${primaryCallNumber}`}
                className="flex w-full items-center justify-center gap-3 rounded-3xl bg-red-600 px-6 py-7 text-center text-2xl sm:text-3xl font-black tracking-wide text-white shadow-2xl ring-4 ring-red-400/50 hover:bg-red-500 active:scale-[0.98] transition"
              >
                <Phone className="h-8 w-8" />
                CALL {primaryCallNumber} NOW
              </a>
            ) : (
              <a
                href={emergencyInfo.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-3 rounded-3xl bg-red-600 px-6 py-6 text-center text-xl font-black text-white"
              >
                <ExternalLink className="h-6 w-6" />
                Check {emergencyInfo.country} Emergency Number
              </a>
            )}

            <button
              type="button"
              disabled={preparingShare}
              onClick={() =>
                prepareAndShareLocation({
                  mode: 'quick',
                  targetContacts: selectedContacts,
                  autoOpenNativeShare: true,
                })
              }
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-5 py-4 text-lg font-extrabold text-[#10251F] hover:bg-amber-300"
            >
              {preparingShare ? <Loader2 className="h-5 w-5 animate-spin" /> : <MapPin className="h-5 w-5" />}
              SEND MY CURRENT LOCATION
            </button>

            <div className="rounded-2xl border border-white/20 bg-white/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  {gps?.isLastKnown ? 'Last Known Location (Tell operator)' : 'Your GPS Location (Tell operator)'}
                </span>
                <button
                  type="button"
                  onClick={() => requestFreshGps({ fetchPlaces: true })}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
                  Update GPS
                </button>
              </div>
              {gps ? (
                <>
                  <p className="font-mono text-2xl font-bold text-white">
                    {gps.lat.toFixed(6)}, {gps.lon.toFixed(6)}
                  </p>
                  {accuracyInfo && (
                    <p className="text-xs text-white/80">Accuracy: {accuracyInfo.text}</p>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyCoords}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-white text-[#10251F] px-3 py-2.5 text-sm font-bold"
                  >
                    {copiedCoords ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedCoords ? 'Copied' : 'Copy Coordinates'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => requestFreshGps({ fetchPlaces: true })}
                  className="w-full rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#10251F]"
                >
                  {gpsLoading ? 'Finding GPS...' : 'Get My GPS Location'}
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  prepareAndShareLocation({
                    mode: 'contacts',
                    targetContacts: selectedContacts,
                    autoOpenNativeShare: false,
                  })
                }
                className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-4 text-base font-bold text-white hover:bg-emerald-500"
              >
                <Users className="h-5 w-5" />
                Alert Contacts ({selectedContacts.length})
              </button>

              {torchSupported && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-4 text-base font-bold ${
                    torchOn ? 'bg-amber-400 text-[#10251F]' : 'bg-white/15 text-white border border-white/25'
                  }`}
                >
                  {torchOn ? <FlashlightOff className="h-5 w-5" /> : <Flashlight className="h-5 w-5" />}
                  {torchOn ? 'Turn Off Light' : 'Flashlight'}
                </button>
              )}
            </div>
            {torchError && <p className="text-xs text-amber-300">{torchError}</p>}

            <div className="space-y-2.5 pt-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-300">
                Closest Police Stations
              </h3>
              {(data.police || []).slice(0, 2).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 rounded-2xl bg-blue-950/60 border border-blue-500/40 p-3">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-white truncate">{p.name}</p>
                    <p className="text-xs text-blue-200">{formatDistance(p.distanceKm)} away</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {sanitizePhoneForTel(p.phone) && (
                      <a href={`tel:${sanitizePhoneForTel(p.phone)}`} className="rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white">
                        Call
                      </a>
                    )}
                    <a
                      href={buildGoogleMapsDirectionsUrl(p, { travelMode: 'driving', navigate: true })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#10251F]"
                    >
                      Go
                    </a>
                  </div>
                </div>
              ))}

              <h3 className="pt-2 text-xs font-bold uppercase tracking-wider text-red-300">
                Closest Hospitals
              </h3>
              {(data.hospitals || []).slice(0, 2).map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-3 rounded-2xl bg-red-950/60 border border-red-500/40 p-3">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-white truncate">{h.name}</p>
                    <p className="text-xs text-red-200">{formatDistance(h.distanceKm)} away</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {sanitizePhoneForTel(h.phone) && (
                      <a href={`tel:${sanitizePhoneForTel(h.phone)}`} className="rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white">
                        Call
                      </a>
                    )}
                    <a
                      href={buildGoogleMapsDirectionsUrl(h, { travelMode: 'driving', navigate: true })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#10251F]"
                    >
                      Go
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= LOST TRAVELLER MODE ("I AM LOST") ================= */}
      {lostModeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Lost Traveller Mode"
          className="fixed inset-0 z-[135] flex items-end sm:items-center justify-center bg-black/70 p-3 sm:p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-900">
                  <Compass className="h-3.5 w-3.5" />
                  Lost Traveller Mode
                </p>
                <h2 className="mt-1.5 text-xl font-bold text-[#10251F]">Stay Calm — We Can Help</h2>
              </div>
              <button
                type="button"
                onClick={() => setLostModeOpen(false)}
                aria-label="Close Lost Traveller Mode"
                className="rounded-full bg-[#F6F3EB] p-2 text-[#10251F]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 leading-relaxed">
              <strong>Stay calm. Stop in a safe place.</strong> Check your location and follow your
              recorded route only when it is safe. If you are injured or in danger, contact
              emergency services.
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-[#F6F3EB] p-3.5 text-xs">
                <p className="font-bold uppercase tracking-wider text-[#64706A]">
                  Your Current GPS
                </p>
                {gps ? (
                  <p className="mt-1 font-mono text-sm font-bold text-[#10251F]">
                    {gps.lat.toFixed(5)}, {gps.lon.toFixed(5)}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => requestFreshGps({ fetchPlaces: false })}
                    className="mt-1 font-bold text-red-700 underline"
                  >
                    Tap to get GPS
                  </button>
                )}
              </div>

              <div className="rounded-2xl bg-[#F6F3EB] p-3.5 text-xs">
                <p className="font-bold uppercase tracking-wider text-[#64706A]">
                  Saved Starting Point
                </p>
                {savedStartPoint ? (
                  <>
                    <p className="mt-1 font-bold text-[#10251F]">{savedStartPoint.name}</p>
                    {lostDistKm != null && (
                      <p className="text-[#1E4034] font-semibold">
                        {formatDistanceReturn(lostDistKm)} ·{' '}
                        {lostBearingDeg != null ? bearingToCardinal(lostBearingDeg) : '—'}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="mt-1 text-[#64706A]">No starting point saved yet.</p>
                )}
              </div>
            </div>

            <p className="text-xs text-[#4C5852]">
              Recorded route available:{' '}
              <strong>
                {savedTrailCount > 1
                  ? `${savedTrailCount} saved GPS waypoints`
                  : 'No route recorded yet'}
              </strong>
              .
              {isOnline && data.police.length > 0 && (
                <> Closest police station: <strong>{data.police[0].name}</strong>.</>
              )}
            </p>

            <div className="space-y-2.5">
              <Link
                to="/return"
                onClick={() => setLostModeOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1E4034] px-5 py-3.5 text-sm font-bold text-white hover:bg-[#10251F] transition"
              >
                <Compass className="h-4 w-4 text-[#C69B60]" />
                Open Offline Return Navigation & Retrace Path
              </Link>

              {primaryCallNumber && (
                <a
                  href={`tel:${primaryCallNumber}`}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-5 py-3.5 text-sm font-black text-white hover:bg-red-700 transition"
                >
                  <Phone className="h-4 w-4" />
                  CALL EMERGENCY SERVICES – {primaryCallNumber}
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  setLostModeOpen(false)
                  prepareAndShareLocation({
                    mode: 'quick',
                    targetContacts: selectedContacts,
                    autoOpenNativeShare: true,
                  })
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#D8CCB2] bg-[#F6F3EB] px-5 py-3 text-sm font-bold text-[#10251F] hover:bg-[#E9DFC9] transition"
              >
                <Share2 className="h-4 w-4" />
                Send My Current Location
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MAIN EMERGENCY HELP PAGE ================= */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Offline Banner */}
        {(!isOnline || usingCachedData) && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-950">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold">
                {!isOnline ? 'You are offline right now' : 'Showing saved (cached) information'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed">
                Your phone dialer (<strong>{primaryCallNumber || '112'}</strong>), GPS hardware (if
                supported), saved contacts, and last known coordinates still work offline. Map tiles
                and new searches need internet.
                {data.updatedAt && (
                  <>
                    {' '}
                    Saved nearby list updated: <strong>{formatEmergencyTime(data.updatedAt)}</strong>.
                  </>
                )}
              </p>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-red-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-700">
              <ShieldAlert className="h-3.5 w-3.5" />
              Emergency Help & Safety
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#10251F]">
              Need Help Right Now?
            </h1>
            <p className="mt-1 text-sm text-[#4C5852]">
              Tap a button below. Designed for fast, simple use on mobile phones.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openLostTravellerMode}
              className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-extrabold text-[#10251F] shadow hover:bg-amber-400 transition"
            >
              <Compass className="h-4 w-4" />
              I AM LOST
            </button>
            <Link
              to="/return"
              className="inline-flex items-center gap-2 rounded-2xl bg-[#1E4034] px-4 py-3 text-sm font-bold text-white shadow hover:bg-[#10251F] transition"
            >
              <Compass className="h-4 w-4 text-[#C69B60]" />
              Offline Return
            </Link>
            <button
              type="button"
              onClick={() => setEmergencyMode(true)}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#10251F] px-5 py-3 text-sm font-bold text-white shadow-lg hover:bg-[#1E4034] transition"
            >
              <Maximize2 className="h-4 w-4 text-red-400" />
              Emergency Mode
            </button>
          </div>
        </div>

        {/* ================= SIMPLE 5-STEP EMERGENCY ACTION PANEL ================= */}
        <section className="rounded-3xl border-2 border-red-200 bg-white p-5 sm:p-8 shadow-md space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
            <span className="text-xs font-bold uppercase tracking-wider text-red-600">
              Country: {emergencyInfo.country}
            </span>
            <a
              href={emergencyInfo.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#10251F] underline"
            >
              {emergencyInfo.officialUrlLabel}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          {/* 1. CALL EMERGENCY SERVICES – 112 (PURE NATIVE tel: LINK) */}
          {primaryCallNumber ? (
            <a
              href={`tel:${primaryCallNumber}`}
              className="flex w-full items-center justify-center gap-3 rounded-2xl bg-red-600 px-5 py-5 text-center text-lg sm:text-2xl font-black tracking-wide text-white shadow-lg hover:bg-red-700 active:scale-[0.99] transition"
            >
              <Phone className="h-7 w-7 shrink-0" />
              <span>1. CALL EMERGENCY SERVICES – {primaryCallNumber}</span>
            </a>
          ) : (
            <a
              href={emergencyInfo.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-5 py-5 text-center text-lg font-bold text-white hover:bg-red-700 transition"
            >
              <ExternalLink className="h-5 w-5" />
              1. {emergencyInfo.officialUrlLabel}
            </a>
          )}
          <p className="px-1 text-xs text-[#4C5852]">
            On Android and iPhone, this opens your phone’s native dialler with{' '}
            <strong>{primaryCallNumber || '112'}</strong> ready — press Call to connect. On desktop
            computers (no phone dialler), please dial directly on your mobile phone.
          </p>

          {/* 2. SEND LOCATION TO EMERGENCY SERVICES */}
          <button
            type="button"
            disabled={preparingShare}
            onClick={() =>
              prepareAndShareLocation({
                mode: 'services',
                targetContacts: [],
                autoOpenNativeShare: true,
              })
            }
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-[#B91C1C] px-5 py-4.5 text-center text-base sm:text-lg font-extrabold text-white shadow hover:bg-[#991B1B] active:scale-[0.99] disabled:opacity-70 transition"
          >
            {preparingShare ? (
              <Loader2 className="h-6 w-6 animate-spin shrink-0" />
            ) : (
              <MapPin className="h-6 w-6 shrink-0" />
            )}
            <span>2. SEND LOCATION TO EMERGENCY SERVICES</span>
          </button>

          {/* 3. SEND LOCATION TO MY EMERGENCY CONTACTS */}
          <button
            type="button"
            disabled={preparingShare}
            onClick={() => {
              if (contacts.length === 0) {
                handleScrollToContacts()
                openAddContact()
                return
              }
              prepareAndShareLocation({
                mode: 'contacts',
                targetContacts: selectedContacts.length > 0 ? selectedContacts : contacts,
                autoOpenNativeShare: false,
              })
            }}
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-emerald-700 px-5 py-4.5 text-center text-base sm:text-lg font-extrabold text-white shadow hover:bg-emerald-800 active:scale-[0.99] disabled:opacity-70 transition"
          >
            <Users className="h-6 w-6 shrink-0" />
            <span>
              3. SEND LOCATION TO MY EMERGENCY CONTACTS
              {contacts.length > 0 ? ` (${selectedContacts.length || contacts.length} selected)` : ''}
            </span>
          </button>

          {/* 4. FIND NEARBY POLICE STATIONS */}
          <button
            type="button"
            onClick={handleFindPolice}
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-blue-700 px-5 py-4.5 text-center text-base sm:text-lg font-extrabold text-white shadow hover:bg-blue-800 active:scale-[0.99] transition"
          >
            <ShieldAlert className="h-6 w-6 shrink-0" />
            <span>4. FIND NEARBY POLICE STATIONS</span>
          </button>

          {/* 5. FIND NEARBY HOSPITALS */}
          <button
            type="button"
            onClick={handleFindHospitals}
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-[#10251F] px-5 py-4.5 text-center text-base sm:text-lg font-extrabold text-white shadow hover:bg-[#1E4034] active:scale-[0.99] transition"
          >
            <Hospital className="h-6 w-6 shrink-0" />
            <span>5. FIND NEARBY HOSPITALS</span>
          </button>

          {/* Secondary Official Numbers */}
          {emergencyInfo.secondary.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#ECE4D3]">
              {emergencyInfo.secondary.map((s) => (
                <a
                  key={`${s.label}_${s.number}`}
                  href={`tel:${s.number}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-900 hover:bg-red-100 transition"
                >
                  <Phone className="h-4 w-4 text-red-600" />
                  {s.label}: {s.number}
                </a>
              ))}
            </div>
          )}

          {/* Honest Disclaimer */}
          <p className="rounded-xl bg-[#F6F3EB] px-4 py-3 text-xs leading-relaxed text-[#3F4A44]">
            <Info className="mr-1.5 inline h-3.5 w-3.5 text-[#1E4034]" />
            <strong>Important:</strong> This website does <strong>not</strong> automatically alert
            police or ambulance, and does <strong>not</strong> send SMS messages silently. Always
            press Call in your dialler or Send in your SMS/WhatsApp app, and follow the emergency
            operator’s instructions.
          </p>

          {emergencyInfo.note && (
            <p className="text-xs text-[#64706A]">{emergencyInfo.note}</p>
          )}
        </section>

        {/* ================= GPS + SEND MY CURRENT LOCATION & CONTACTS ================= */}
        <section className="grid gap-6 lg:grid-cols-2">
          {/* GPS Location Card */}
          <div className="rounded-3xl border border-[#DFD4BC] bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-[#10251F]">
                <MapPin className="h-5 w-5 text-red-600" />
                Your GPS Location
              </h2>
              <button
                type="button"
                onClick={() => requestFreshGps({ fetchPlaces: true })}
                disabled={gpsLoading}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#10251F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E4034] disabled:opacity-60 transition"
              >
                {gpsLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                {gps ? 'Refresh GPS' : 'Get GPS'}
              </button>
            </div>

            {gpsError && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{gpsError}</span>
              </div>
            )}

            {gps ? (
              <div className="space-y-3">
                <div className="rounded-2xl bg-[#F6F3EB] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64706A]">
                    {gps.isLastKnown
                      ? 'Last Known Location (tap Refresh GPS for live fix)'
                      : 'Live GPS Coordinates'}
                  </p>
                  <p className="mt-1 font-mono text-xl sm:text-2xl font-bold text-[#10251F]">
                    {gps.lat.toFixed(6)}, {gps.lon.toFixed(6)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4C5852]">
                    {accuracyInfo && (
                      <span
                        className={`font-semibold ${
                          accuracyInfo.tone === 'good'
                            ? 'text-emerald-700'
                            : accuracyInfo.tone === 'fair'
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        Accuracy: {accuracyInfo.text}
                      </span>
                    )}
                    {gps.updatedAt && (
                      <span>Saved: {formatEmergencyTime(gps.updatedAt)}</span>
                    )}
                  </div>
                </div>

                {/* Big clear SEND MY CURRENT LOCATION button */}
                <button
                  type="button"
                  disabled={preparingShare}
                  onClick={() =>
                    prepareAndShareLocation({
                      mode: 'quick',
                      targetContacts: [],
                      autoOpenNativeShare: true,
                    })
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-4 py-3.5 text-sm sm:text-base font-bold text-white shadow hover:bg-red-700 transition"
                >
                  <Share2 className="h-5 w-5" />
                  SEND MY CURRENT LOCATION
                </button>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCoords}
                    className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-4 py-2.5 text-xs font-bold text-[#10251F] hover:bg-[#E9DFC9] transition"
                  >
                    {copiedCoords ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
                    {copiedCoords ? 'Copied!' : 'Copy Coordinates'}
                  </button>
                  <a
                    href={googleLocationLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#10251F] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1E4034] transition"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Google Maps Link
                  </a>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#F6F3EB] p-5 text-center space-y-3">
                <p className="text-sm text-[#4C5852]">
                  Tap below to get your real GPS coordinates so you can share them immediately.
                </p>
                <button
                  type="button"
                  onClick={() => requestFreshGps({ fetchPlaces: true })}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-2 rounded-full bg-red-600 px-6 py-3 text-sm font-bold text-white hover:bg-red-700 transition"
                >
                  <MapPin className="h-4 w-4" />
                  Allow GPS & Show My Location
                </button>
              </div>
            )}

            {/* Optional Live GPS Tracking */}
            <div className="rounded-2xl border border-[#DFD4BC] bg-[#FFFDFA] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#10251F]">
                  <Radio className={`h-4 w-4 ${liveSharing ? 'text-red-600 animate-pulse' : 'text-[#64706A]'}`} />
                  Live Location Tracking (Optional)
                </p>
                {liveSharing && (
                  <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    Active
                  </span>
                )}
              </div>

              {liveSharing ? (
                <div className="space-y-2">
                  <p className="text-xs text-[#4C5852]">
                    Updating GPS continuously on this device only.
                    {liveLastUpdate && (
                      <>
                        {' '}
                        Last update: <strong>{formatEmergencyTime(liveLastUpdate)}</strong>.
                      </>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        prepareAndShareLocation({
                          mode: 'quick',
                          targetContacts: selectedContacts,
                          autoOpenNativeShare: true,
                        })
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share Latest Link
                    </button>
                    <button
                      type="button"
                      onClick={stopLiveSharing}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-bold text-red-700"
                    >
                      <Square className="h-3 w-3 fill-current" />
                      Stop Sharing
                    </button>
                  </div>
                </div>
              ) : liveShareConfirmOpen ? (
                <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-950">
                  <p>
                    Start live GPS updates on this device? Nothing is sent anywhere until you tap
                    Share.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={startLiveSharing}
                      className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      Yes, Start Tracking
                    </button>
                    <button
                      type="button"
                      onClick={() => setLiveShareConfirmOpen(false)}
                      className="rounded-lg border border-amber-300 px-3.5 py-1.5 text-xs font-bold text-amber-900"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setLiveShareConfirmOpen(true)}
                  className="text-xs font-semibold text-[#1E4034] underline hover:text-[#10251F]"
                >
                  Turn on optional live GPS updates
                </button>
              )}
            </div>
          </div>

          {/* Emergency Contacts with Multi-Select */}
          <div
            ref={contactsSectionRef}
            className="rounded-3xl border border-[#DFD4BC] bg-white p-6 shadow-sm space-y-4 scroll-mt-24"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#10251F]">My Emergency Contacts</h2>
                <p className="text-xs text-[#64706A]">
                  Select one or more contacts to send your location alert.
                </p>
              </div>
              <button
                type="button"
                onClick={openAddContact}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD4BC] bg-[#F6F3EB] px-3.5 py-2 text-xs font-bold text-[#10251F] hover:bg-[#E9DFC9] transition"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add Contact
              </button>
            </div>

            {contactFormOpen && (
              <form
                onSubmit={handleSaveContact}
                className="space-y-3 rounded-2xl border border-[#DFD4BC] bg-[#F6F3EB] p-4"
              >
                <input
                  type="text"
                  required
                  placeholder="Contact Name (e.g., Mom, Dad, Friend)"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CCB2] bg-white px-3.5 py-2.5 text-sm text-[#10251F]"
                />
                <input
                  type="tel"
                  required
                  placeholder="Phone Number (e.g., +91 98765 43210)"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CCB2] bg-white px-3.5 py-2.5 text-sm text-[#10251F]"
                />
                <input
                  type="text"
                  placeholder="Relationship (optional)"
                  value={contactRelation}
                  onChange={(e) => setContactRelation(e.target.value)}
                  className="w-full rounded-xl border border-[#D8CCB2] bg-white px-3.5 py-2.5 text-sm text-[#10251F]"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-xl bg-[#10251F] px-4 py-2 text-xs font-bold text-white"
                  >
                    {editingId ? 'Save Changes' : 'Save Contact'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setContactFormOpen(false)}
                    className="rounded-xl border border-[#D8CCB2] bg-white px-4 py-2 text-xs font-semibold text-[#4C5852]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {contacts.length > 0 && (
              <div className="space-y-2.5">
                {contacts.map((c) => {
                  const dial = sanitizePhoneForTel(c.phone)
                  const isSelected = selectedContactIds.includes(c.id)
                  return (
                    <div
                      key={c.id}
                      onClick={() => toggleContactSelected(c.id)}
                      className={`cursor-pointer flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3.5 transition ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50/70'
                          : 'border-[#ECE4D3] bg-[#F6F3EB]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isSelected ? (
                          <CheckSquare className="h-5 w-5 shrink-0 text-emerald-700" />
                        ) : (
                          <EmptySquare className="h-5 w-5 shrink-0 text-[#7A847E]" />
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#10251F]">
                            {c.name}
                            {c.relationship && (
                              <span className="ml-2 text-xs font-normal text-[#64706A]">
                                ({c.relationship})
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-[#4C5852]">{c.phone}</p>
                        </div>
                      </div>
                      <div
                        className="flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {dial && (
                          <a
                            href={`tel:${dial}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white"
                          >
                            <Phone className="h-3 w-3" />
                            Call
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditContact(c)}
                          aria-label="Edit contact"
                          className="rounded-lg border border-[#D8CCB2] bg-white p-1.5 text-[#10251F]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteContact(c.id)}
                          aria-label="Delete contact"
                          className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {contacts.length === 0 ? (
              <p className="rounded-2xl bg-[#F6F3EB] p-4 text-xs text-[#55615B]">
                No emergency contacts saved yet. Add family or friends above (stored locally on this
                device and works offline).
              </p>
            ) : (
              <button
                type="button"
                disabled={preparingShare || selectedContacts.length === 0}
                onClick={() =>
                  prepareAndShareLocation({
                    mode: 'contacts',
                    targetContacts: selectedContacts,
                    autoOpenNativeShare: false,
                  })
                }
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 py-3.5 text-sm font-bold text-white shadow hover:bg-emerald-800 disabled:opacity-50 transition"
              >
                <MessageSquare className="h-4 w-4" />
                Send Location to Selected ({selectedContacts.length})
              </button>
            )}
          </div>
        </section>

        {/* ================= SAFETY MAP ================= */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#10251F]">
                Safety Map (Police & Hospitals)
              </h2>
              <p className="text-xs text-[#55615B]">
                Blue shields = Police stations · Red crosses = Hospitals & clinics
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#4C5852]">Search radius:</span>
              {RADIUS_OPTIONS.map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => handleRadiusChange(km)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    radiusKm === km
                      ? 'bg-[#10251F] text-white'
                      : 'border border-[#DFD4BC] bg-white text-[#10251F] hover:bg-[#E9DFC9]'
                  }`}
                >
                  {km} km
                </button>
              ))}
              {gps && (
                <button
                  type="button"
                  onClick={() => loadFacilities(gps, radiusKm, true)}
                  disabled={loadingServices}
                  className="inline-flex items-center gap-1 rounded-full border border-[#DFD4BC] bg-white px-3 py-1.5 text-xs font-semibold text-[#10251F]"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingServices ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              )}
            </div>
          </div>

          {serviceError && (
            <div className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{serviceError}</span>
            </div>
          )}

          {data.updatedAt && (
            <p className="text-xs text-[#64706A]">
              Nearby list last updated: <strong>{formatEmergencyTime(data.updatedAt)}</strong>{' '}
              (OpenStreetMap data — saved locally for offline viewing).
            </p>
          )}

          <ErrorBoundary compact>
            <InteractiveMap
              center={effectiveCenter}
              places={mapMarkers}
              selectedPlace={selectedFacility}
              onSelectPlace={setSelectedFacility}
              heightClass="h-[360px] sm:h-[420px]"
            />
          </ErrorBoundary>
        </section>

        {/* ================= NEARBY POLICE STATIONS ================= */}
        <section ref={policeSectionRef} id="nearby-police-section" className="space-y-4 scroll-mt-24">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-[#10251F]">
              <ShieldAlert className="h-6 w-6 text-blue-700" />
              Find Nearby Police Stations
            </h2>
            {loadingServices && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E4034]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Searching...
              </span>
            )}
          </div>

          {!gps && data.police.length === 0 ? (
            <div className="rounded-2xl border border-[#DFD4BC] bg-white p-6 text-center text-sm text-[#4C5852]">
              Turn on GPS above to find the closest police stations.
            </div>
          ) : data.police.length === 0 && !loadingServices ? (
            <div className="rounded-2xl border border-[#DFD4BC] bg-white p-6 text-center space-y-2 text-sm text-[#4C5852]">
              <p>No police stations found within {radiusKm} km on OpenStreetMap.</p>
              {radiusKm < 10 && (
                <button
                  type="button"
                  onClick={() => handleRadiusChange(10)}
                  className="rounded-full bg-[#10251F] px-4 py-2 text-xs font-bold text-white"
                >
                  Search within 10 km
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.police.map((station) => (
                <FacilityCard key={station.id} item={station} type="police" />
              ))}
            </div>
          )}
        </section>

        {/* ================= NEARBY HOSPITALS ================= */}
        <section ref={hospitalSectionRef} id="nearby-hospitals-section" className="space-y-4 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-[#10251F]">
              <Hospital className="h-6 w-6 text-red-600" />
              Find Nearby Hospitals
            </h2>
            <p className="text-xs text-[#64706A]">
              Opening hours are not guaranteed — call ahead or dial {primaryCallNumber || 'emergency services'}.
            </p>
          </div>

          {!gps && data.hospitals.length === 0 ? (
            <div className="rounded-2xl border border-[#DFD4BC] bg-white p-6 text-center text-sm text-[#4C5852]">
              Turn on GPS above to find the closest hospitals and medical clinics.
            </div>
          ) : data.hospitals.length === 0 && !loadingServices ? (
            <div className="rounded-2xl border border-[#DFD4BC] bg-white p-6 text-center space-y-2 text-sm text-[#4C5852]">
              <p>No hospitals or clinics found within {radiusKm} km on OpenStreetMap.</p>
              {radiusKm < 10 && (
                <button
                  type="button"
                  onClick={() => handleRadiusChange(10)}
                  className="rounded-full bg-[#10251F] px-4 py-2 text-xs font-bold text-white"
                >
                  Search within 10 km
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.hospitals.map((hospital) => (
                <FacilityCard key={hospital.id} item={hospital} type="hospital" />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
