/**
 * Official country-specific emergency numbers for international travellers.
 * India uses 112 (Emergency Response Support System — https://112.gov.in/).
 * Never invent emergency numbers — unknown countries fall back honestly to
 * local guidance and a quick search link.
 */

export const INDIA_OFFICIAL_URL = 'https://112.gov.in/'

const EMERGENCY_DIRECTORY = [
  {
    codes: ['india', 'in', 'bharat'],
    country: 'India',
    primary: '112',
    primaryLabel: 'Emergency Services (All-in-One)',
    officialUrl: 'https://112.gov.in/',
    officialUrlLabel: 'Official 112 India (ERSS) Website & App',
    secondary: [
      { label: 'Police', number: '100' },
      { label: 'Ambulance', number: '108' },
      { label: 'Fire', number: '101' },
      { label: 'Women Helpline', number: '181' },
    ],
  },
  {
    codes: ['united states', 'usa', 'us', 'united states of america'],
    country: 'United States',
    primary: '911',
    primaryLabel: 'Police, Fire & Ambulance',
    officialUrl: 'https://www.911.gov/',
    officialUrlLabel: 'Official 911.gov Information',
    secondary: [],
  },
  {
    codes: ['canada', 'ca'],
    country: 'Canada',
    primary: '911',
    primaryLabel: 'Police, Fire & Ambulance',
    officialUrl: 'https://www.getprepared.gc.ca/',
    officialUrlLabel: 'Government of Canada Emergency Info',
    secondary: [],
  },
  {
    codes: ['united kingdom', 'uk', 'gb', 'great britain', 'england', 'scotland', 'wales'],
    country: 'United Kingdom',
    primary: '999',
    primaryLabel: 'Police, Fire & Ambulance (also 112)',
    officialUrl: 'https://www.gov.uk/guidance/emergency-services-999',
    officialUrlLabel: 'GOV.UK 999 Guidance',
    secondary: [{ label: 'EU Standard / Mobile', number: '112' }],
  },
  {
    codes: ['australia', 'au'],
    country: 'Australia',
    primary: '000',
    primaryLabel: 'Triple Zero (Police, Fire & Ambulance)',
    officialUrl: 'https://www.triplezero.gov.au/',
    officialUrlLabel: 'Official Triple Zero Website',
    secondary: [{ label: 'Mobile Emergency', number: '112' }],
  },
  {
    codes: ['new zealand', 'nz'],
    country: 'New Zealand',
    primary: '111',
    primaryLabel: 'Police, Fire & Ambulance',
    officialUrl: 'https://www.police.govt.nz/advice-services/emergency-services',
    officialUrlLabel: 'NZ Police Emergency Services',
    secondary: [],
  },
  {
    codes: ['japan', 'jp'],
    country: 'Japan',
    primary: '110',
    primaryLabel: 'Police',
    officialUrl: 'https://www.fdma.go.jp/',
    officialUrlLabel: 'Japan Fire & Disaster Management Agency',
    secondary: [{ label: 'Ambulance / Fire', number: '119' }],
  },
  {
    codes: ['singapore', 'sg'],
    country: 'Singapore',
    primary: '999',
    primaryLabel: 'Police',
    officialUrl: 'https://www.police.gov.sg/',
    officialUrlLabel: 'Singapore Police Force',
    secondary: [{ label: 'Ambulance / Fire', number: '995' }],
  },
  {
    codes: ['united arab emirates', 'uae', 'ae', 'dubai', 'abu dhabi'],
    country: 'United Arab Emirates',
    primary: '999',
    primaryLabel: 'Police',
    officialUrl: 'https://u.ae/en/information-and-services/justice-safety-and-the-law/handling-emergencies',
    officialUrlLabel: 'UAE Official Emergency Info',
    secondary: [
      { label: 'Ambulance', number: '998' },
      { label: 'Fire', number: '997' },
    ],
  },
  {
    codes: ['malaysia', 'my'],
    country: 'Malaysia',
    primary: '999',
    primaryLabel: 'MERS 999 (Police, Fire & Ambulance)',
    officialUrl: 'https://www.999.gov.my/',
    officialUrlLabel: 'Official Malaysia 999',
    secondary: [],
  },
  {
    codes: ['thailand', 'th'],
    country: 'Thailand',
    primary: '191',
    primaryLabel: 'Police',
    officialUrl: 'https://www.niems.go.th/',
    officialUrlLabel: 'Thailand National Institute for Emergency Medicine',
    secondary: [
      { label: 'Medical Emergency', number: '1669' },
      { label: 'Tourist Police', number: '1155' },
    ],
  },
  {
    codes: ['south africa', 'za'],
    country: 'South Africa',
    primary: '10111',
    primaryLabel: 'Police (112 from mobile)',
    officialUrl: 'https://www.saps.gov.za/',
    officialUrlLabel: 'South African Police Service',
    secondary: [
      { label: 'Ambulance / Fire', number: '10177' },
      { label: 'Mobile Emergency', number: '112' },
    ],
  },
  {
    codes: [
      'france', 'germany', 'italy', 'spain', 'portugal', 'netherlands', 'belgium',
      'austria', 'switzerland', 'sweden', 'norway', 'denmark', 'finland', 'ireland',
      'greece', 'poland', 'czech republic', 'czechia', 'hungary', 'croatia', 'romania',
      'bulgaria', 'slovakia', 'slovenia', 'estonia', 'latvia', 'lithuania', 'luxembourg',
      'malta', 'cyprus', 'iceland',
    ],
    country: 'Europe (112)',
    primary: '112',
    primaryLabel: 'European Emergency Number',
    officialUrl: 'https://digital-strategy.ec.europa.eu/en/policies/112',
    officialUrlLabel: 'Official EU 112 Information',
    secondary: [],
  },
]

export function getEmergencyInfoForCountry(countryName) {
  const normalized = String(countryName || '').trim().toLowerCase()

  if (normalized) {
    for (const entry of EMERGENCY_DIRECTORY) {
      if (
        entry.codes.some((c) => {
          if (c.length <= 2) return normalized === c
          return normalized === c || new RegExp(`\\b${c}\\b`, 'i').test(normalized)
        })
      ) {
        return { ...entry, matched: true, detectedCountry: countryName }
      }
    }
    // Country identified but not in our verified table — do NOT invent numbers!
    return {
      country: countryName,
      primary: null,
      primaryLabel: 'Check local official emergency number',
      officialUrl: `https://www.google.com/search?q=${encodeURIComponent(
        `${countryName} official emergency phone number`
      )}`,
      officialUrlLabel: `Search official emergency number for ${countryName}`,
      secondary: [],
      matched: false,
      detectedCountry: countryName,
      note: `We could not verify the exact emergency number for ${countryName}. On GSM mobile phones, 112 often redirects to local emergency services, or tap below to check the official number.`,
    }
  }

  // No country detected yet — default to India 112 guidance clearly labeled
  return {
    country: 'India (Default)',
    primary: '112',
    primaryLabel: 'Emergency Services (India / GSM 112)',
    officialUrl: INDIA_OFFICIAL_URL,
    officialUrlLabel: 'Official 112 India (ERSS) Website & App',
    secondary: [
      { label: 'Police', number: '100' },
      { label: 'Ambulance', number: '108' },
      { label: 'Fire', number: '101' },
    ],
    matched: false,
    detectedCountry: null,
    note: 'Location country not detected yet. Showing India’s official 112 number (also works across Europe and on many GSM mobile networks). Turn on GPS to check your country.',
  }
}

/**
 * Sanitizes a verified OSM phone number for use in `tel:` links.
 * Returns null if the string has no valid dialable digits (never invents numbers).
 */
export function sanitizePhoneForTel(phone) {
  if (!phone || typeof phone !== 'string') return null
  // OSM sometimes stores multiple numbers separated by ";" or "," — take the first real number
  const first = phone.split(/[;,]/)[0].trim()
  const cleaned = first.replace(/[^\d+]/g, '')
  const digitCount = cleaned.replace(/\D/g, '').length
  if (digitCount < 3 || digitCount > 16) return null
  return cleaned
}

export function formatEmergencyTime(timestamp) {
  if (!timestamp) return 'Unknown'
  try {
    return new Date(timestamp).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  } catch {
    return String(timestamp)
  }
}

export function buildEmergencyShareMessage({
  coords,
  accuracy,
  countryName,
  timestamp,
  isLastKnown = false,
  coordsTimestamp = null,
}) {
  const timeStr = formatEmergencyTime(timestamp || Date.now())
  const lines = ['EMERGENCY ALERT!', '', 'I need help. Please check my location.', '']

  if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lon)) {
    const latStr = coords.lat.toFixed(6)
    const lonStr = coords.lon.toFixed(6)
    if (isLastKnown) {
      const savedAt = coordsTimestamp ? ` (saved ${formatEmergencyTime(coordsTimestamp)})` : ''
      lines.push(`My last known location${savedAt}:`)
    } else {
      lines.push('My current location:')
    }
    lines.push(`${latStr}, ${lonStr}`)
    if (Number.isFinite(accuracy)) {
      lines.push(`GPS accuracy: about ±${Math.round(accuracy)} m`)
    }
    lines.push('')
    lines.push('Open my location:')
    lines.push(`https://www.google.com/maps?q=${latStr},${lonStr}`)
  } else {
    lines.push('My current location:')
    lines.push('GPS location unavailable right now.')
  }

  if (countryName) {
    lines.push('')
    lines.push(`Area/Country: ${countryName}`)
  }

  lines.push('')
  lines.push('Time:')
  lines.push(timeStr)
  lines.push('')
  lines.push('Please contact me immediately.')

  return lines.join('\n')
}

export function isIosDevice() {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
}

export function buildSmsHref(phone, message) {
  const dialable = sanitizePhoneForTel(phone)
  const sep = isIosDevice() ? '&' : '?'
  if (!dialable) return `sms:${sep}body=${encodeURIComponent(message)}`
  return `sms:${dialable}${sep}body=${encodeURIComponent(message)}`
}

/**
 * Builds a mobile-compatible SMS composer URL for one or more selected emergency contacts.
 * Handles both Android (comma-separated, ?body=) and iOS Safari (addresses=, &body=).
 */
export function buildMultiSmsHref(phones, message) {
  const cleanList = (Array.isArray(phones) ? phones : [phones])
    .map(sanitizePhoneForTel)
    .filter(Boolean)
  const encodedBody = encodeURIComponent(message)

  if (cleanList.length === 0) {
    return isIosDevice() ? `sms:&body=${encodedBody}` : `sms:?body=${encodedBody}`
  }

  if (cleanList.length === 1) {
    return buildSmsHref(cleanList[0], message)
  }

  const joined = cleanList.join(',')
  if (isIosDevice()) {
    return `sms://open?addresses=${encodeURIComponent(joined)}&body=${encodedBody}`
  }
  return `sms:${joined}?body=${encodedBody}`
}

/**
 * Builds a WhatsApp share URL (opens WhatsApp composer — never sends silently).
 */
export function buildWhatsAppHref(message, phone = null) {
  const encoded = encodeURIComponent(message)
  const dialable = phone ? sanitizePhoneForTel(phone) : null
  if (dialable) {
    const waDigits = dialable.replace(/[^\d]/g, '')
    if (waDigits.length >= 8) {
      return `https://wa.me/${waDigits}?text=${encoded}`
    }
  }
  return `https://wa.me/?text=${encoded}`
}

export function getAccuracyLabel(accuracyMeters) {
  if (!Number.isFinite(accuracyMeters)) return null
  const rounded = Math.round(accuracyMeters)
  if (rounded <= 25) return { text: `±${rounded} m (Strong GPS)`, tone: 'good' }
  if (rounded <= 100) return { text: `±${rounded} m (Fair GPS)`, tone: 'fair' }
  return { text: `±${rounded} m (Low accuracy — move outdoors if safe)`, tone: 'poor' }
}
