import { useState, useEffect, useRef } from 'react'
import { Search, LocateFixed, Loader2, MapPin, X, AlertCircle } from 'lucide-react'
import { searchLocations } from '../services/nominatimService'
import { useApp } from '../context/AppContext'

export default function LocationSearchBar({
  onLocationSelected,
  showExploreButton = false,
  onExploreClick,
  placeholder = 'Search a city, town, or destination...',
  autoFocus = false,
  className = '',
  compact = false,
  hero = false,
}) {
  const {
    location,
    setLocation,
    detectCurrentLocation,
    locationLoading,
    locationError,
    setLocationError,
  } = useApp()

  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState(null)
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    if (autoFocus && inputRef.current) inputRef.current.focus()
  }, [autoFocus])

  useEffect(() => {
    const onClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 3) {
      setResults([])
      setSearchError(null)
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setSearching(true)
      setSearchError(null)
      try {
        const items = await searchLocations(trimmed, controller.signal)
        setResults(items)
        setOpen(true)
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setSearchError('Search service temporarily busy. Try pressing Enter.')
        }
      } finally {
        setSearching(false)
      }
    }, 500)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const handleSelect = (item) => {
    const nextLoc = {
      name: item.name,
      subtitle: item.subtitle,
      displayName: item.displayName,
      city: item.city || item.name,
      state: item.state || '',
      country: item.country || '',
      lat: item.lat,
      lon: item.lon,
      source: 'search',
    }
    setLocation(nextLoc)
    setQuery('')
    setResults([])
    setOpen(false)
    setSearchError(null)
    if (onLocationSelected) onLocationSelected(nextLoc)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) {
      if (location && onExploreClick) onExploreClick(location)
      return
    }
    if (results.length > 0) {
      handleSelect(results[0])
      return
    }
    setSearching(true)
    setSearchError(null)
    try {
      const items = await searchLocations(trimmed)
      if (items.length > 0) {
        handleSelect(items[0])
      } else {
        setSearchError(`No location found for "${trimmed}". Try a nearby city name.`)
        setOpen(true)
      }
    } catch (err) {
      setSearchError(err?.message || 'Unable to search right now.')
    } finally {
      setSearching(false)
    }
  }

  const handleDetect = async () => {
    const res = await detectCurrentLocation()
    if (res.ok && onLocationSelected) {
      onLocationSelected(res.location)
    } else if (!res.ok && inputRef.current) {
      inputRef.current.focus()
    }
  }

  const displayError = searchError || locationError

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <form
        onSubmit={handleSubmit}
        className={`flex flex-col gap-2.5 sm:flex-row sm:items-center ${
          hero
            ? 'rounded-2xl sm:rounded-full bg-[#F6F3EB]/96 p-2.5 sm:p-2 shadow-[0_24px_60px_rgba(16,37,31,0.38)] border border-[#E9DFC9]'
            : compact
            ? 'rounded-2xl border border-[#DFD4BC] bg-[#FFFDFA] p-2 shadow-[0_8px_24px_rgba(16,37,31,0.06)]'
            : 'rounded-2xl sm:rounded-full border border-[#DFD4BC] bg-[#FFFDFA] p-2 shadow-[0_12px_32px_rgba(16,37,31,0.09)]'
        }`}
      >
        <div className="relative flex flex-1 items-center min-w-0">
          <Search className="pointer-events-none ml-3.5 h-4.5 w-4.5 shrink-0 text-[#1E4034]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              if (locationError) setLocationError(null)
            }}
            onFocus={() => results.length > 0 && setOpen(true)}
            placeholder={
              location
                ? `Current: ${location.name} — search another place`
                : placeholder
            }
            aria-label="Search destination"
            className="w-full bg-transparent py-2.5 pl-3 pr-8 text-sm text-[#242A27] placeholder:text-[#6E7A74] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setResults([])
                setOpen(false)
              }}
              aria-label="Clear search"
              className="mr-2 rounded-full p-1 text-[#6B7771] hover:bg-[#E9DFC9] hover:text-[#10251F]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {searching && (
            <Loader2 className="mr-3 h-4 w-4 shrink-0 animate-spin text-[#1E4034]" />
          )}
        </div>

        <div className="flex items-center gap-2 sm:shrink-0">
          <button
            type="button"
            onClick={handleDetect}
            disabled={locationLoading}
            className="flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl sm:rounded-full border border-[#D4C7AD] bg-[#E9DFC9]/70 px-4 py-2.5 text-sm font-medium text-[#10251F] hover:border-[#C69B60] hover:bg-[#E9DFC9] transition disabled:opacity-60"
          >
            {locationLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#1E4034]" />
            ) : (
              <LocateFixed className="h-4 w-4 text-[#1E4034]" />
            )}
            <span className="whitespace-nowrap">
              {locationLoading ? 'Detecting...' : 'Detect My Location'}
            </span>
          </button>

          {showExploreButton ? (
            <button
              type="submit"
              className="btn-primary flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl sm:rounded-full px-6 py-2.5 text-sm font-semibold whitespace-nowrap"
            >
              Explore Now
            </button>
          ) : (
            <button
              type="submit"
              className="btn-primary hidden sm:inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold"
            >
              Search
            </button>
          )}
        </div>
      </form>

      {/* Autocomplete dropdown */}
      {open && results.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-[#DFD4BC] bg-[#FFFDFA] p-1.5 shadow-[0_22px_50px_rgba(16,37,31,0.18)]"
        >
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleSelect(item)}
                className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[#F1EBDD] transition"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E9DFC9] text-[#10251F]">
                  <MapPin className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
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

      {displayError && (
        <div
          className={`mt-2.5 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            hero
              ? 'border-[#C69B60]/50 bg-[#10251F]/90 text-[#F6F3EB] backdrop-blur-md'
              : 'border-[#D4B07A] bg-[#FAF2E4] text-[#5C3D18]'
          }`}
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C69B60]" />
          <span>{displayError}</span>
        </div>
      )}
    </div>
  )
}
