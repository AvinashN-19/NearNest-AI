import { useState, useEffect, useCallback } from 'react'
import {
  Ticket,
  ExternalLink,
  CheckCircle2,
  Info,
  Search,
  Loader2,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
  KeyRound,
} from 'lucide-react'
import { getEntryFeeInfo } from '../utils/entryFee'
import { fetchOfficialWebsiteFromWikidata } from '../services/ticketService'
import {
  getCachedTicketResult,
  searchLiveTicketPrice,
} from '../services/ticketSearchService'
import { useApp } from '../context/AppContext'

const CATEGORY_LABELS = [
  ['adult', 'Adult ticket'],
  ['child', "Children's ticket"],
  ['foreign', 'Foreign visitors'],
  ['senior', 'Senior citizens'],
  ['camera', 'Camera charges'],
  ['other', 'Other charges'],
]

function formatCheckedDate(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return String(iso).slice(0, 10)
  }
}

/**
 * Clearly visible strip on Nearby Place cards, AI Trip Planner stops, and Travel Mode.
 * Shows cached live ticket price if already searched, otherwise a clear live search button.
 */
export function EntryTicketCardStrip({ place, onViewTicketDetails }) {
  const { location } = useApp()
  const [, bump] = useState(0)

  useEffect(() => {
    const onUpdated = () => bump((n) => n + 1)
    window.addEventListener('nearnest:ticket-updated', onUpdated)
    return () => window.removeEventListener('nearnest:ticket-updated', onUpdated)
  }, [])

  const cached = getCachedTicketResult(place, location)
  const osmInfo = getEntryFeeInfo(place)

  let label = osmInfo.shortLabel
  let toneClass = 'text-[#58655E]'
  if (cached?.ok && cached.freeEntry) {
    label = 'Free entry (live search)'
    toneClass = 'text-[#1E4034]'
  } else if (cached?.ok && cached.prices?.adult?.value) {
    label = `Adult: ${cached.prices.adult.value}`
    toneClass = 'text-[#10251F]'
  } else if (osmInfo.status === 'free') {
    label = 'Free entry (OpenStreetMap)'
    toneClass = 'text-[#1E4034]'
  } else if (osmInfo.status === 'listed') {
    toneClass = 'text-[#6E4919]'
  }

  return (
    <div className="mt-3 rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#10251F]">
            <Ticket className="h-3 w-3 shrink-0 text-[#C69B60]" />
            Entry Ticket & Booking
          </p>
          <p className={`mt-0.5 truncate text-[11.5px] font-semibold ${toneClass}`}>
            {label}
          </p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onViewTicketDetails?.(place)
          }}
          className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#10251F] bg-[#10251F] px-2.5 py-1 text-[10.5px] font-semibold text-[#F6F3EB] hover:bg-[#1E4034] transition"
        >
          <Search className="h-2.5 w-2.5 text-[#C69B60]" />
          Check Entry Fee
        </button>
      </div>
    </div>
  )
}

/**
 * Full live "ENTRY TICKET INFORMATION" panel inside PlaceDetailModal.
 * Calls secure backend `/api/tickets/search` (Tavily + optional Gemini) and
 * clearly distinguishes official vs third-party sources and price conflicts.
 */
export function EntryFeeSection({ place, highlighted = false, autoSearch = false }) {
  const { location } = useApp()
  const [wikidataWebsite, setWikidataWebsite] = useState(null)
  const [searching, setSearching] = useState(false)
  const [liveResult, setLiveResult] = useState(() => getCachedTicketResult(place, location))

  useEffect(() => {
    setWikidataWebsite(null)
    setLiveResult(getCachedTicketResult(place, location))
    if (!place || place.website || !place.tags?.wikidata) return
    let active = true
    fetchOfficialWebsiteFromWikidata(place.tags.wikidata).then((url) => {
      if (active && url) setWikidataWebsite(url)
    })
    return () => {
      active = false
    }
  }, [place?.id, place?.website, place?.tags?.wikidata])

  const runLiveSearch = useCallback(
    async (forceRefresh = false) => {
      if (!place?.name) return
      setSearching(true)
      try {
        const res = await searchLiveTicketPrice(place, {
          locationContext: location,
          officialWebsite: wikidataWebsite || place.website || null,
          forceRefresh,
        })
        setLiveResult(res)
      } finally {
        setSearching(false)
      }
    },
    [place, location, wikidataWebsite]
  )

  // Auto-run once when user explicitly clicked "Check Entry Fee" on a card
  useEffect(() => {
    if (autoSearch && place?.name && !liveResult && !searching) {
      runLiveSearch(false)
    }
  }, [autoSearch, place?.id])

  const osmInfo = getEntryFeeInfo(place, wikidataWebsite)
  const foundCategories =
    liveResult?.ok && liveResult.prices
      ? CATEGORY_LABELS.filter(([key]) => Boolean(liveResult.prices[key]?.value))
      : []

  const bookingUrl =
    (liveResult?.ok && liveResult.officialBookingUrl) ||
    osmInfo.bookingUrl ||
    osmInfo.officialUrl ||
    null

  return (
    <section
      id="entry-ticket-section"
      className={`rounded-2xl border p-5 sm:p-6 space-y-4 transition-all ${
        highlighted
          ? 'border-[#C69B60] bg-[#FAF3E6] ring-2 ring-[#C69B60]/35'
          : 'border-[#DFD4BC] bg-[#FFFDFA]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="inline-flex items-center gap-2 font-display text-xl font-bold text-[#10251F]">
            <Ticket className="h-5 w-5 text-[#C69B60]" />
            Entry Ticket Information
          </h3>
          <p className="mt-0.5 text-xs text-[#64706A]">
            Attraction: <strong className="text-[#10251F]">{place?.name}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => runLiveSearch(Boolean(liveResult))}
          disabled={searching}
          className="btn-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-65"
        >
          {searching ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C69B60]" />
              Searching the internet...
            </>
          ) : liveResult ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 text-[#C69B60]" />
              Search Again
            </>
          ) : (
            <>
              <Search className="h-3.5 w-3.5 text-[#C69B60]" />
              Check Latest Ticket Price
            </>
          )}
        </button>
      </div>

      {/* Loading state */}
      {searching && (
        <div className="rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-4 py-4 text-sm text-[#10251F] flex items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-[#1E4034] shrink-0" />
          <span>
            Searching official tourism sites and the live web for{' '}
            <strong>{place?.name}</strong> ticket prices…
          </span>
        </div>
      )}

      {/* Backend not configured (honest setup guide — never fakes data!) */}
      {!searching && liveResult && liveResult.ok === false && liveResult.configured === false && (
        <div className="rounded-xl border border-[#C69B60]/55 bg-[#FAF1E2] p-4 space-y-2.5 text-xs text-[#4F3515]">
          <p className="flex items-center gap-2 font-bold text-sm text-[#10251F]">
            <KeyRound className="h-4 w-4 text-[#C69B60]" />
            Live Web Search API Key Required
          </p>
          <p className="leading-relaxed">{liveResult.error}</p>
          <ol className="list-decimal ml-5 space-y-1">
            <li>
              Create a free key (1,000 free searches/month, no credit card) at{' '}
              <a
                href={liveResult.setupUrl || 'https://app.tavily.com/'}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline text-[#10251F]"
              >
                app.tavily.com
              </a>
              .
            </li>
            <li>
              Copy <code className="rounded bg-[#E9DFC9] px-1">.env.example</code> to{' '}
              <code className="rounded bg-[#E9DFC9] px-1">.env</code> and set{' '}
              <code className="rounded bg-[#E9DFC9] px-1">TAVILY_API_KEY=...</code>.
            </li>
            <li>
              Start the backend server with{' '}
              <code className="rounded bg-[#E9DFC9] px-1">npm run dev:full</code>.
            </li>
          </ol>
          <a
            href={osmInfo.searchOfficialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#10251F] px-4 py-2 text-xs font-semibold text-[#F6F3EB]"
          >
            <Search className="h-3.5 w-3.5 text-[#C69B60]" />
            View live search results on Google
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {/* Network / rate limit / backend-down error */}
      {!searching && liveResult && liveResult.ok === false && liveResult.configured !== false && (
        <div className="rounded-xl border border-[#DFD4BC] bg-[#FAF1E2] px-4 py-3 text-xs text-[#5C3D18] space-y-2">
          <p className="flex items-start gap-2 font-medium">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9E6E2E]" />
            <span>{liveResult.error}</span>
          </p>
          <a
            href={osmInfo.searchOfficialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#10251F] underline"
          >
            Open live search results in browser
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {/* SUCCESSFUL LIVE SEARCH RESULT */}
      {!searching && liveResult?.ok && (
        <div className="space-y-4">
          {liveResult.freeEntry && (
            <div className="flex items-center gap-2 rounded-xl bg-[#E6EFEA] px-4 py-3 text-sm font-semibold text-[#10251F]">
              <CheckCircle2 className="h-4.5 w-4.5 text-[#1E4034]" />
              Free entry confirmed across retrieved sources.
            </div>
          )}

          {/* Only display categories where actual prices were found */}
          {foundCategories.length > 0 && (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {foundCategories.map(([key, label]) => {
                const entry = liveResult.prices[key]
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-3.5 py-2.5"
                  >
                    <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#64706A]">
                      {label}
                    </span>
                    <strong className="mt-0.5 block text-lg font-bold text-[#10251F]">
                      {entry.value}
                    </strong>
                    <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-[#58655E]">
                      {entry.isOfficial ? (
                        <ShieldCheck className="h-3 w-3 text-[#1E4034]" />
                      ) : (
                        <Info className="h-3 w-3 text-[#9E6E2E]" />
                      )}
                      {entry.isOfficial ? 'Official source' : 'Third-party source'}
                    </span>
                  </div>
                )
              })}
            </div>
          )}

          {/* Conflicting prices warning */}
          {Array.isArray(liveResult.conflicts) && liveResult.conflicts.length > 0 && (
            <div className="rounded-xl border border-[#C69B60] bg-[#FAF1E2] px-4 py-3 text-xs text-[#5C3D18] space-y-1">
              <p className="font-bold flex items-center gap-1.5 text-[#10251F]">
                <AlertTriangle className="h-4 w-4 text-[#C69B60]" />
                Sources disagree — please confirm before visiting:
              </p>
              {liveResult.conflicts.map((c, i) => (
                <p key={i} className="ml-5">
                  <strong className="capitalize">{c.category}:</strong> {c.note}
                </p>
              ))}
            </div>
          )}

          {/* Honest fallback if live search found no explicit prices */}
          {!liveResult.freeEntry && foundCategories.length === 0 && (
            <div className="rounded-xl border border-[#DFD4BC] bg-[#F6F3EB] px-4 py-3 text-xs text-[#4C5852] space-y-2">
              <p className="font-semibold text-[#10251F]">
                Ticket price could not be found. View live search results below.
              </p>
              <a
                href={osmInfo.searchOfficialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#1E4034] underline"
              >
                Open Google Search results
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          {/* Clickable Sources */}
          {Array.isArray(liveResult.sources) && liveResult.sources.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64706A]">
                Price Sources & Live Search Results
              </p>
              <ul className="space-y-1.5">
                {liveResult.sources.map((src, i) => (
                  <li key={`${src.url}_${i}`}>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start justify-between gap-2 rounded-xl border border-[#ECE4D3] bg-[#F6F3EB]/75 px-3 py-2 text-xs hover:border-[#C69B60] transition"
                    >
                      <span className="min-w-0">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#10251F]">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9.5px] uppercase tracking-wider ${
                              src.isOfficial
                                ? 'bg-[#10251F] text-[#E9DFC9]'
                                : 'bg-[#E9DFC9] text-[#4C5852]'
                            }`}
                          >
                            {src.isOfficial ? 'Official' : 'Third-party'}
                          </span>
                          <span className="truncate">{src.title}</span>
                        </span>
                        {src.snippet && (
                          <span className="mt-0.5 block line-clamp-1 text-[11px] text-[#64706A]">
                            {src.snippet}
                          </span>
                        )}
                      </span>
                      <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E4034]" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[11px] text-[#6E7A74]">
            Last checked: <strong className="text-[#10251F]">{formatCheckedDate(liveResult.lastChecked)}</strong>
            {' · '}
            {liveResult.extractionMethod === 'gemini-grounded'
              ? 'Extracted with AI (grounded on live sources)'
              : 'Extracted from live web search results'}
            {liveResult.cached ? ' (cached)' : ''}
          </p>
        </div>
      )}

      {/* Initial prompt before live search is clicked */}
      {!searching && !liveResult && (
        <div className="rounded-xl border border-[#ECE4D3] bg-[#F6F3EB] px-4 py-3 text-xs text-[#55615B] flex flex-wrap items-center justify-between gap-2">
          <span>
            {osmInfo.status === 'free'
              ? osmInfo.summary
              : osmInfo.status === 'listed'
              ? osmInfo.summary
              : 'Click "Check Latest Ticket Price" to search official tourism sites and the live internet.'}
          </span>
        </div>
      )}

      {/* Booking & Official Website Buttons */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-[#ECE4D3]">
        {bookingUrl && (
          <a
            href={bookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-gold inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold"
          >
            <Ticket className="h-3.5 w-3.5" />
            Official Ticket Booking
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
        <a
          href={osmInfo.searchOfficialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary-cream inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
        >
          <Search className="h-3.5 w-3.5 text-[#1E4034]" />
          View Live Search Results
        </a>
      </div>
    </section>
  )
}

export { EntryTicketCardStrip as EntryFeeBadge }
