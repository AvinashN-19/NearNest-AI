import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Heart, Search, Trash2, Compass } from 'lucide-react'
import PlaceCard from '../components/PlaceCard'
import { EmptyState } from '../components/StateViews'
import { useApp } from '../context/AppContext'
import { ALL_CATEGORY_META } from '../utils/constants'

export default function FavouritesPage() {
  const { favourites, clearFavourites } = useApp()
  const [filterText, setFilterText] = useState('')
  const [catFilter, setCatFilter] = useState('all')
  const [confirmClear, setConfirmClear] = useState(false)

  const categoriesPresent = useMemo(() => {
    const set = new Set(favourites.map((f) => f.category))
    return [...set]
  }, [favourites])

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase()
    return favourites.filter((item) => {
      if (catFilter !== 'all' && item.category !== catFilter) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        (item.address && item.address.toLowerCase().includes(q))
      )
    })
  }, [favourites, filterText, catFilter])

  return (
    <div className="mx-auto max-w-7xl px-4 pt-26 pb-20 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#DFD4BC] pb-7">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C69B60]">
            Personal Collection
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold text-[#10251F] sm:text-5xl">
            Saved Favourites
          </h1>
          <p className="mt-2 text-sm text-[#58655E]">
            Destinations you bookmark stay safely stored in your browser even after refreshing.
          </p>
        </div>

        {favourites.length > 0 && (
          <div>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="btn-secondary-cream inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold hover:text-[#8E352B]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear All ({favourites.length})
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    clearFavourites()
                    setConfirmClear(false)
                  }}
                  className="rounded-full bg-[#8E352B] px-4 py-2 text-xs font-semibold text-white"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="btn-secondary-cream rounded-full px-3.5 py-2 text-xs"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {favourites.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={Heart}
            title="No favourites saved yet"
            description="Tap the heart icon on any attraction, stay, café, or viewpoint to curate your travel wishlist."
            action={
              <Link
                to="/explore"
                className="btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
              >
                <Compass className="h-4 w-4 text-[#C69B60]" />
                Explore Destinations
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7771]" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Search saved places..."
                className="w-full rounded-xl border border-[#DFD4BC] bg-[#FFFDFA] py-2 pl-8.5 pr-3 text-xs text-[#242A27] placeholder:text-[#7A847E] focus:border-[#1E4034] focus:outline-none"
              />
            </div>

            {categoriesPresent.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCatFilter('all')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
                    catFilter === 'all'
                      ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                      : 'border-[#DFD4BC] bg-[#FFFDFA] text-[#35403B] hover:border-[#C69B60]'
                  }`}
                >
                  All
                </button>
                {categoriesPresent.map((catId) => {
                  const meta = ALL_CATEGORY_META[catId]
                  return (
                    <button
                      key={catId}
                      type="button"
                      onClick={() => setCatFilter(catId)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
                        catFilter === catId
                          ? 'border-[#10251F] bg-[#10251F] text-[#F6F3EB]'
                          : 'border-[#DFD4BC] bg-[#FFFDFA] text-[#35403B] hover:border-[#C69B60]'
                      }`}
                    >
                      {meta?.shortLabel || catId}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((place) => (
              <PlaceCard key={place.id} place={place} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
