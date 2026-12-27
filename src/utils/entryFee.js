const ATTRACTION_CATEGORIES = new Set([
  'attraction',
  'park',
  'historic',
  'worship',
  'museum',
  'waterfall',
  'viewpoint',
  'adventure',
])

export function isTicketRelevantPlace(place) {
  if (!place || typeof place !== 'object') return false
  if (ATTRACTION_CATEGORIES.has(place.category)) return true
  if (place.group === 'places') return true
  return false
}

function parseOsmChargeCategories(chargeStr) {
  if (!chargeStr || typeof chargeStr !== 'string') return null
  const clean = chargeStr.trim()
  if (!clean) return null

  const currencyMatch = clean.match(/\b(INR|USD|EUR|GBP|JPY|CAD|AUD|₹|\$|€|£)\b/i)
  const currency = currencyMatch ? currencyMatch[1].toUpperCase() : null

  return {
    adult: clean,
    child: null,
    foreign: null,
    senior: null,
    camera: null,
    currency,
  }
}

/**
 * Honest Entry Ticket & Booking resolver for ANY attraction worldwide.
 * Never invents ticket prices, booking links, discounts, or verification dates.
 */
export function getEntryFeeInfo(place, officialWebsiteOverride = null) {
  if (!place || typeof place !== 'object') {
    return {
      status: 'unverified',
      shortLabel: 'Entry fee not verified',
      summary: 'Entry fee not verified. Please check with the attraction before visiting.',
      details: null,
      bookingUrl: null,
      officialUrl: null,
      sourceLabel: null,
      sourceUrl: null,
      lastVerified: null,
      currency: null,
      searchOfficialUrl: null,
    }
  }

  const tags = place.tags || {}
  const fee = place.fee || tags.fee || null
  const charge = tags.charge || tags['fee:amount'] || null
  const conditional = tags['fee:conditional'] || null
  const feeDesc = tags['fee:description'] || null
  const osmUrl =
    place.osmType && place.osmId
      ? `https://www.openstreetmap.org/${place.osmType}/${place.osmId}`
      : null

  const bookingUrl = place.ticketUrl || tags.ticket_url || null
  const officialUrl = officialWebsiteOverride || place.website || null
  const searchQuery = [place.name, tags.city || place.address, 'official entry ticket price']
    .filter(Boolean)
    .join(' ')
  const searchOfficialUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`

  if (fee === 'no') {
    return {
      status: 'free',
      shortLabel: 'Free entry',
      summary: 'Free entry is listed on OpenStreetMap. Please confirm directly before visiting.',
      details: {
        freeEntry: true,
        adult: 'Free',
        child: 'Free',
        foreign: null,
        senior: null,
        camera: null,
      },
      bookingUrl,
      officialUrl,
      sourceLabel: 'OpenStreetMap',
      sourceUrl: officialUrl || osmUrl,
      lastVerified: null,
      currency: null,
      conditional,
      feeDesc,
      searchOfficialUrl,
    }
  }

  const parsedCharge = parseOsmChargeCategories(charge)
  if (parsedCharge) {
    return {
      status: 'listed',
      shortLabel: `Listed: ${charge.trim()}`,
      summary: `OpenStreetMap lists a charge of ${charge.trim()}. Verify exact category prices directly with the attraction.`,
      details: {
        freeEntry: false,
        adult: parsedCharge.adult,
        child: parsedCharge.child,
        foreign: parsedCharge.foreign,
        senior: parsedCharge.senior,
        camera: parsedCharge.camera,
      },
      bookingUrl,
      officialUrl,
      sourceLabel: 'OpenStreetMap',
      sourceUrl: bookingUrl || officialUrl || osmUrl,
      lastVerified: null,
      currency: parsedCharge.currency,
      conditional,
      feeDesc,
      searchOfficialUrl,
    }
  }

  if (fee === 'yes') {
    return {
      status: 'paid_unknown',
      shortLabel: 'Paid entry · check price',
      summary:
        'Entry fee not verified. Please check with the attraction before visiting.',
      details: null,
      bookingUrl,
      officialUrl,
      sourceLabel: officialUrl ? 'Official website' : osmUrl ? 'OpenStreetMap' : null,
      sourceUrl: bookingUrl || officialUrl || osmUrl,
      lastVerified: null,
      currency: null,
      conditional,
      feeDesc,
      searchOfficialUrl,
    }
  }

  return {
    status: 'unverified',
    shortLabel: 'Entry fee not verified',
    summary: 'Entry fee not verified. Please check with the attraction before visiting.',
    details: null,
    bookingUrl,
    officialUrl,
    sourceLabel: bookingUrl || officialUrl ? 'Official website' : null,
    sourceUrl: bookingUrl || officialUrl || null,
    lastVerified: null,
    currency: null,
    conditional,
    feeDesc,
    searchOfficialUrl,
  }
}
