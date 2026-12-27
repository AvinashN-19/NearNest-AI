import { useState, useEffect, useCallback } from 'react'
import { Compass as CompassIcon } from 'lucide-react'
import { bearingToCardinal } from '../utils/returnNavMath'

/**
 * Directional Return Compass.
 * Clearly distinguishes:
 * - Target bearing (calculated from current GPS -> starting point / waypoint)
 * - Phone's compass heading (DeviceOrientation API, when available)
 */
export default function ReturnCompass({ bearingDeg, label = 'Starting Point' }) {
  const [headingDeg, setHeadingDeg] = useState(null)
  const [sensorStatus, setSensorStatus] = useState('checking') // checking | active | needs-permission | unavailable | denied

  const startOrientationListener = useCallback(() => {
    const handleOrientation = (event) => {
      let heading = null
      if (typeof event.webkitCompassHeading === 'number' && Number.isFinite(event.webkitCompassHeading)) {
        // iOS Safari provides true heading directly
        heading = event.webkitCompassHeading
      } else if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
        // Standard alpha is counter-clockwise from North
        heading = (360 - event.alpha) % 360
      }
      if (heading != null) {
        setHeadingDeg(heading)
        setSensorStatus('active')
      }
    }

    const eventName =
      'ondeviceorientationabsolute' in window
        ? 'deviceorientationabsolute'
        : 'deviceorientation'

    window.addEventListener(eventName, handleOrientation, true)
    return () => window.removeEventListener(eventName, handleOrientation, true)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.DeviceOrientationEvent === 'undefined') {
      setSensorStatus('unavailable')
      return
    }

    // iOS 13+ requires explicit user click for DeviceOrientation permission
    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
      setSensorStatus('needs-permission')
      return
    }

    const cleanup = startOrientationListener()
    const timer = setTimeout(() => {
      setSensorStatus((prev) => (prev === 'checking' ? 'unavailable' : prev))
    }, 2500)

    return () => {
      cleanup()
      clearTimeout(timer)
    }
  }, [startOrientationListener])

  const requestCompassPermission = async () => {
    try {
      const state = await window.DeviceOrientationEvent.requestPermission()
      if (state === 'granted') {
        setSensorStatus('checking')
        startOrientationListener()
      } else {
        setSensorStatus('denied')
      }
    } catch {
      setSensorStatus('denied')
    }
  }

  const hasBearing = Number.isFinite(bearingDeg)
  const cardinal = hasBearing ? bearingToCardinal(bearingDeg) : 'Unknown'
  const dialRotation = headingDeg != null ? -headingDeg : 0
  const arrowAngle = hasBearing
    ? headingDeg != null
      ? (bearingDeg - headingDeg + 360) % 360
      : bearingDeg
    : 0

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Large high-contrast SVG compass */}
      <div className="relative h-56 w-56 sm:h-64 sm:w-64 select-none">
        {/* Outer rotating dial (rotates with phone compass heading when available) */}
        <svg
          viewBox="0 0 220 220"
          className="h-full w-full drop-shadow-xl transition-transform duration-150 ease-out"
          style={{ transform: `rotate(${dialRotation}deg)` }}
        >
          <circle cx="110" cy="110" r="104" fill="#10251F" stroke="#C69B60" strokeWidth="4" />
          <circle cx="110" cy="110" r="88" fill="none" stroke="rgba(233,223,201,0.25)" strokeWidth="1.5" />

          {/* Cardinal labels */}
          <text x="110" y="34" textAnchor="middle" fill="#EF4444" fontSize="18" fontWeight="800">N</text>
          <text x="190" y="116" textAnchor="middle" fill="#E9DFC9" fontSize="15" fontWeight="700">E</text>
          <text x="110" y="198" textAnchor="middle" fill="#E9DFC9" fontSize="15" fontWeight="700">S</text>
          <text x="30" y="116" textAnchor="middle" fill="#E9DFC9" fontSize="15" fontWeight="700">W</text>

          {/* Subtle tick marks */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="110"
              y1="10"
              x2="110"
              y2="18"
              stroke={deg === 0 ? '#EF4444' : '#C69B60'}
              strokeWidth={deg % 90 === 0 ? '3' : '1.5'}
              transform={`rotate(${deg} 110 110)`}
            />
          ))}
        </svg>

        {/* Target bearing arrow (points toward saved starting point / next waypoint) */}
        {hasBearing && (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-200 ease-out"
            style={{ transform: `rotate(${arrowAngle}deg)` }}
          >
            <svg viewBox="0 0 220 220" className="h-full w-full">
              <polygon points="110,36 125,112 110,98 95,112" fill="#FBBF24" stroke="#10251F" strokeWidth="2" />
              <polygon points="110,180 120,118 110,126 100,118" fill="rgba(233,223,201,0.38)" />
              <circle cx="110" cy="110" r="10" fill="#F6F3EB" stroke="#10251F" strokeWidth="3" />
            </svg>
          </div>
        )}
      </div>

      {/* Clear sensor readout */}
      <div className="text-center space-y-1">
        {hasBearing ? (
          <p className="text-sm font-bold text-[#10251F]">
            Target bearing to {label}: <span className="text-[#B45309]">{Math.round(bearingDeg)}° ({cardinal})</span>
          </p>
        ) : (
          <p className="text-sm font-semibold text-[#55615B]">
            Waiting for GPS to calculate direction…
          </p>
        )}

        {sensorStatus === 'active' && (
          <p className="text-xs text-emerald-800 font-medium">
            Phone compass active — turn your phone until the gold arrow points straight up.
          </p>
        )}

        {sensorStatus === 'needs-permission' && (
          <button
            type="button"
            onClick={requestCompassPermission}
            className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#10251F] px-4 py-2 text-xs font-bold text-white"
          >
            <CompassIcon className="h-3.5 w-3.5 text-[#C69B60]" />
            Enable Live Phone Compass
          </button>
        )}

        {(sensorStatus === 'unavailable' || sensorStatus === 'denied') && (
          <p className="text-xs text-[#64706A] max-w-xs mx-auto">
            {sensorStatus === 'denied'
              ? 'Compass permission was denied.'
              : 'Live compass sensor is unavailable on this device.'}{' '}
            North is shown at the top — head <strong>{cardinal}</strong> ({hasBearing ? `${Math.round(bearingDeg)}°` : '—'}).
          </p>
        )}
      </div>
    </div>
  )
}
