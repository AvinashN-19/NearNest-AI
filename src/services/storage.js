import { STORAGE_KEYS } from '../utils/constants'

const memoryCache = new Map()
const DEFAULT_TTL_MS = 15 * 60 * 1000 // 15 minutes

export function getCached(key, ttlMs = DEFAULT_TTL_MS) {
  const fullKey = `${STORAGE_KEYS.CACHE_PREFIX}${key}`
  const mem = memoryCache.get(fullKey)
  if (mem && Date.now() - mem.timestamp < ttlMs) {
    return mem.data
  }

  try {
    const raw = localStorage.getItem(fullKey)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (Date.now() - parsed.timestamp < ttlMs) {
      memoryCache.set(fullKey, parsed)
      return parsed.data
    }
    localStorage.removeItem(fullKey)
  } catch {
    return null
  }
  return null
}

export function setCached(key, data) {
  const fullKey = `${STORAGE_KEYS.CACHE_PREFIX}${key}`
  const entry = { timestamp: Date.now(), data }
  memoryCache.set(fullKey, entry)

  try {
    localStorage.setItem(fullKey, JSON.stringify(entry))
  } catch {
    // Prune oldest cache entries if localStorage quota is tight
    try {
      const keys = []
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (k && k.startsWith(STORAGE_KEYS.CACHE_PREFIX)) {
          keys.push(k)
        }
      }
      keys.slice(0, Math.ceil(keys.length / 2)).forEach((k) => localStorage.removeItem(k))
      localStorage.setItem(fullKey, JSON.stringify(entry))
    } catch {
      // Memory cache still holds the value
    }
  }
}

export function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}
