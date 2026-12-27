import { getCached, setCached } from '../services/storage'
import { roundCoord } from '../utils/geo'

const WEATHER_TTL_MS = 3 * 60 * 60 * 1000 // 3 hours

const WMO_LABELS = {
  0: { label: 'Clear sky', rainy: false, icon: 'sun' },
  1: { label: 'Mainly clear', rainy: false, icon: 'sun' },
  2: { label: 'Partly cloudy', rainy: false, icon: 'cloud-sun' },
  3: { label: 'Cloudy', rainy: false, icon: 'cloud' },
  45: { label: 'Foggy', rainy: false, icon: 'cloud' },
  48: { label: 'Misty fog', rainy: false, icon: 'cloud' },
  51: { label: 'Light drizzle', rainy: true, icon: 'rain' },
  53: { label: 'Drizzle', rainy: true, icon: 'rain' },
  55: { label: 'Heavy drizzle', rainy: true, icon: 'rain' },
  61: { label: 'Light rain', rainy: true, icon: 'rain' },
  63: { label: 'Rain', rainy: true, icon: 'rain' },
  65: { label: 'Heavy rain', rainy: true, icon: 'rain' },
  71: { label: 'Light snow', rainy: true, icon: 'snow' },
  73: { label: 'Snow', rainy: true, icon: 'snow' },
  75: { label: 'Heavy snow', rainy: true, icon: 'snow' },
  80: { label: 'Rain showers', rainy: true, icon: 'rain' },
  81: { label: 'Moderate showers', rainy: true, icon: 'rain' },
  82: { label: 'Heavy showers', rainy: true, icon: 'rain' },
  95: { label: 'Thunderstorm', rainy: true, icon: 'storm' },
  96: { label: 'Thunderstorm & hail', rainy: true, icon: 'storm' },
  99: { label: 'Severe storm', rainy: true, icon: 'storm' },
}

/**
 * Fetches real daily weather forecast using Open-Meteo (100% free, no API key).
 * Never invents forecasts — returns null/unavailable outside the 16-day window.
 */
export async function fetchWeatherForecast(lat, lon, startDate, days = 1) {
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon))) {
    return { available: false, reason: 'Location coordinates are missing.', byDate: {} }
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const start = startDate ? new Date(`${startDate}T00:00:00`) : new Date(today)
  const diffDays = Math.round((start - today) / (1000 * 60 * 60 * 24))

  if (diffDays > 15 || diffDays < -1) {
    return {
      available: false,
      reason:
        diffDays > 15
          ? 'Weather forecast is only available for dates within the next 16 days.'
          : 'Weather forecast is not available for past dates.',
      byDate: {},
    }
  }

  const end = new Date(start)
  end.setDate(start.getDate() + Math.max(0, Math.min(days - 1, 15 - Math.max(0, diffDays))))

  const fmt = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`
  const startStr = fmt(start < today ? today : start)
  const endStr = fmt(end)
  const cacheKey = `meteo_${roundCoord(lat, 2)}_${roundCoord(lon, 2)}_${startStr}_${endStr}`

  const cached = getCached(cacheKey, WEATHER_TTL_MS)
  if (cached) return cached

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
      `&longitude=${encodeURIComponent(lon)}` +
      `&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=auto&start_date=${startStr}&end_date=${endStr}`

    const res = await fetch(url)
    if (!res.ok) {
      return {
        available: false,
        reason: 'Could not reach the free weather service right now.',
        byDate: {},
      }
    }

    const data = await res.json()
    const daily = data?.daily
    if (!daily || !Array.isArray(daily.time)) {
      return { available: false, reason: 'Forecast data is unavailable for this date.', byDate: {} }
    }

    const byDate = {}
    daily.time.forEach((dateStr, i) => {
      const code = daily.weathercode?.[i]
      const meta = WMO_LABELS[code] || { label: 'Mixed conditions', rainy: false, icon: 'cloud-sun' }
      const rainChance = daily.precipitation_probability_max?.[i]
      const isRainy = meta.rainy || (typeof rainChance === 'number' && rainChance >= 55)
      byDate[dateStr] = {
        date: dateStr,
        code,
        label: meta.label,
        icon: meta.icon,
        tempMax: Math.round(daily.temperature_2m_max?.[i] ?? 0),
        tempMin: Math.round(daily.temperature_2m_min?.[i] ?? 0),
        rainChance: typeof rainChance === 'number' ? rainChance : null,
        rainy: isRainy,
        advice: isRainy
          ? 'Rain is likely. Consider indoor places like museums, palaces, or cafés, and carry an umbrella.'
          : 'Great weather for outdoor sights, parks, and walking around.',
      }
    })

    const result = { available: true, reason: null, byDate }
    setCached(cacheKey, result)
    return result
  } catch {
    return {
      available: false,
      reason: 'Weather information is unavailable right now (you may be offline).',
      byDate: {},
    }
  }
}
