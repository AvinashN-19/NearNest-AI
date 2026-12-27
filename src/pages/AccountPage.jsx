import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  User,
  History,
  Bookmark,
  CheckCircle2,
  LogOut,
  Trash2,
  Loader2,
  MapPin,
  Navigation,
  ExternalLink,
  Search,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useApp } from '../context/AppContext'
import {
  fetchSearchHistory,
  deleteSearchHistoryItem,
  clearSearchHistory,
} from '../services/userDataService'
import { buildGoogleMapsDirectionsUrl } from '../utils/geo'

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'history', label: 'My Travel History', icon: History },
  { id: 'saved', label: 'Saved Places', icon: Bookmark },
  { id: 'visited', label: 'Visited Places', icon: CheckCircle2 },
]

function formatDateGroup(iso) {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return 'Earlier'
  }
}

function formatTime(val) {
  try {
    return new Date(val).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export default function AccountPage() {
  const { user, profile, updateProfile, signOut } = useAuth()
  const {
    favourites,
    removeFavourite,
    visitedPlaces,
    isVisited,
    toggleVisited,
    removeVisited,
    setLocation,
    openPlaceDetails,
    showToast,
    travelMode,
  } = useApp()
  const navigate = useNavigate()

  const [tab, setTab] = useState('profile')
  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [savingProfile, setSavingProfile] = useState(false)

  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState(null)

  useEffect(() => {
    setFullName(profile?.full_name || user?.user_metadata?.full_name || '')
  }, [profile?.full_name, user?.user_metadata?.full_name])

  const loadHistory = async () => {
    if (!user?.id) return
    setHistoryLoading(true)
    setHistoryError(null)
    try {
      const rows = await fetchSearchHistory(user.id)
      setHistory(rows)
    } catch (err) {
      setHistoryError(
        err?.message ||
          'Could not load travel history yet. Ensure the SQL migration has been applied in Supabase.'
      )
    } finally {
      setHistoryLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 'history') {
      loadHistory()
    }
  }, [tab, user?.id])

  const groupedHistory = useMemo(() => {
    const groups = new Map()
    for (const row of history) {
      const label = formatDateGroup(row.searched_at)
      if (!groups.has(label)) groups.set(label, [])
      groups.get(label).push(row)
    }
    return [...groups.entries()]
  }, [history])

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    if (fullName.trim().length < 2) {
      showToast('Please enter a valid full name', 'neutral')
      return
    }
    setSavingProfile(true)
    try {
      await updateProfile({ fullName })
      showToast('Profile updated!')
    } catch (err) {
      showToast(err?.message || 'Could not update profile', 'neutral')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleLogout = async () => {
    try {
      await signOut()
      showToast('Signed out safely', 'neutral')
      navigate('/')
    } catch {
      showToast('Could not sign out right now', 'neutral')
    }
  }

  const handleDeleteHistory = async (id) => {
    try {
      await deleteSearchHistoryItem(user.id, id)
      setHistory((prev) => prev.filter((item) => item.id !== id))
      showToast('Search removed from history', 'neutral')
    } catch {
      showToast('Could not delete entry', 'neutral')
    }
  }

  const handleClearHistory = async () => {
    try {
      await clearSearchHistory(user.id)
      setHistory([])
      showToast('Travel history cleared', 'neutral')
    } catch {
      showToast('Could not clear history', 'neutral')
    }
  }

  const handleReExplore = (row) => {
    if (row.lat != null && row.lon != null) {
      setLocation({
        name: row.city || row.query_text,
        subtitle: [row.state, row.country].filter(Boolean).join(', '),
        displayName: row.query_text,
        city: row.city || row.query_text,
        state: row.state || '',
        country: row.country || '',
        lat: Number(row.lat),
        lon: Number(row.lon),
        source: 'history',
      })
      navigate('/explore')
    }
  }

  const displayName = profile?.full_name || user?.user_metadata?.full_name || 'Traveller'
  const isVerified = Boolean(user?.email_confirmed_at)

  return (
    <div className="min-h-screen bg-[#F6F3EB] px-4 pt-26 pb-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DFD4BC] pb-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C69B60]">
              My Account
            </p>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#10251F]">
              Hello, {displayName}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#58655E]">
              {user?.email} ·{' '}
              <span className={isVerified ? 'font-semibold text-emerald-700' : 'text-amber-700'}>
                {isVerified ? 'Email verified' : 'Email verification pending'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-full border border-[#D4C7AD] bg-[#FFFDFA] px-5 py-2.5 text-xs font-bold text-[#10251F] hover:border-red-300 hover:bg-red-50 hover:text-red-700 transition"
          >
            <LogOut className="h-4 w-4" />
            Log Out
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex flex-wrap gap-2">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition ${
                tab === id
                  ? 'bg-[#10251F] text-[#F6F3EB] shadow'
                  : 'border border-[#DFD4BC] bg-[#FFFDFA] text-[#10251F] hover:bg-[#E9DFC9]'
              }`}
            >
              <Icon className="h-4 w-4 text-[#C69B60]" />
              {label}
              {id === 'saved' && favourites.length > 0 && (
                <span className="rounded-full bg-[#C69B60] px-1.5 text-[10px] font-bold text-[#10251F]">
                  {favourites.length}
                </span>
              )}
              {id === 'visited' && visitedPlaces.length > 0 && (
                <span className="rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white">
                  {visitedPlaces.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* TAB 1: PROFILE */}
        {tab === 'profile' && (
          <div className="rounded-3xl border border-[#DFD4BC] bg-[#FFFDFA] p-6 sm:p-8 shadow-sm space-y-6 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              Your profile, history, saved places, and visited places are protected by Supabase Row Level Security.
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="profile-name" className="text-xs font-semibold text-[#10251F]">
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD4BC] bg-[#F6F3EB]/60 px-4 py-2.5 text-sm text-[#10251F] focus:border-[#1E4034] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#10251F]">Email Address</label>
                <input
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full rounded-xl border border-[#ECE4D3] bg-[#F6F3EB] px-4 py-2.5 text-sm text-[#64706A]"
                />
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Changes
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: MY TRAVEL HISTORY */}
        {tab === 'history' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#58655E]">
                Searches are saved automatically while logged in. Searched places are{' '}
                <strong>never</strong> marked as visited automatically.
              </p>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear History
                </button>
              )}
            </div>

            {historyLoading ? (
              <div className="flex items-center justify-center py-14">
                <Loader2 className="h-6 w-6 animate-spin text-[#1E4034]" />
              </div>
            ) : historyError ? (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-xs text-amber-950">
                {historyError}
              </div>
            ) : groupedHistory.length === 0 ? (
              <div className="rounded-3xl border border-[#DFD4BC] bg-[#FFFDFA] p-10 text-center space-y-2">
                <Search className="mx-auto h-8 w-8 text-[#C69B60]" />
                <p className="font-bold text-[#10251F]">No searches recorded yet</p>
                <p className="text-xs text-[#58655E]">
                  Start exploring cities or detecting your location — your searches will appear here by date.
                </p>
              </div>
            ) : (
              groupedHistory.map(([dateLabel, items]) => (
                <div key={dateLabel} className="space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#64706A]">
                    {dateLabel}
                  </h2>
                  <div className="space-y-2">
                    {items.map((row) => (
                      <div
                        key={row.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFD4BC] bg-[#FFFDFA] p-4 shadow-sm"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[#E9DFC9] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#10251F]">
                              {(row.search_type || 'search').replace(/_/g, ' ')}
                            </span>
                            <span className="text-[11px] text-[#64706A]">
                              {formatTime(row.searched_at)}
                            </span>
                          </div>
                          <p className="mt-1 font-bold text-sm text-[#10251F] truncate">
                            {row.query_text}
                          </p>
                          {(row.state || row.country) && (
                            <p className="text-xs text-[#58655E]">
                              {[row.city, row.state, row.country].filter(Boolean).join(', ')}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {row.lat != null && row.lon != null && (
                            <button
                              type="button"
                              onClick={() => handleReExplore(row)}
                              className="inline-flex items-center gap-1 rounded-full bg-[#10251F] px-3.5 py-1.5 text-xs font-semibold text-[#F6F3EB] hover:bg-[#1E4034]"
                            >
                              <MapPin className="h-3 w-3 text-[#C69B60]" />
                              Explore
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteHistory(row.id)}
                            aria-label="Delete search entry"
                            className="rounded-full border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: SAVED PLACES */}
        {tab === 'saved' && (
          <div className="space-y-4">
            {favourites.length === 0 ? (
              <div className="rounded-3xl border border-[#DFD4BC] bg-[#FFFDFA] p-10 text-center space-y-2">
                <Bookmark className="mx-auto h-8 w-8 text-[#C69B60]" />
                <p className="font-bold text-[#10251F]">No saved places yet</p>
                <p className="text-xs text-[#58655E]">
                  Tap the heart icon on any attraction, hotel, or café to save it here.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {favourites.map((place) => {
                  const visited = isVisited(place.id)
                  return (
                    <div
                      key={place.id}
                      className="rounded-2xl border border-[#DFD4BC] bg-[#FFFDFA] p-4 shadow-sm space-y-3"
                    >
                      <div>
                        <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#C69B60]">
                          {place.category}
                        </p>
                        <h3 className="font-display text-lg font-bold text-[#10251F]">
                          {place.name}
                        </h3>
                        {place.address && (
                          <p className="mt-0.5 text-xs text-[#58655E] line-clamp-2">
                            {place.address}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openPlaceDetails(place)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#D4C7AD] bg-[#F6F3EB] px-3 py-1.5 text-xs font-semibold text-[#10251F]"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleVisited(place)}
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                            visited
                              ? 'bg-emerald-700 text-white'
                              : 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {visited ? 'Visited' : 'Mark Visited'}
                        </button>
                        <a
                          href={buildGoogleMapsDirectionsUrl(place, { travelMode, navigate: true })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-[#10251F] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          <Navigation className="h-3 w-3" />
                          Go
                        </a>
                        <button
                          type="button"
                          onClick={() => removeFavourite(place.id)}
                          aria-label="Remove saved place"
                          className="ml-auto rounded-full border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: VISITED PLACES */}
        {tab === 'visited' && (
          <div className="space-y-4">
            <p className="text-xs text-[#58655E]">
              Only places you explicitly marked as <strong>Visited</strong> appear here.
            </p>
            {visitedPlaces.length === 0 ? (
              <div className="rounded-3xl border border-[#DFD4BC] bg-[#FFFDFA] p-10 text-center space-y-2">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-700" />
                <p className="font-bold text-[#10251F]">No visited places recorded yet</p>
                <p className="text-xs text-[#58655E]">
                  Open any place card or Saved Place and tap <strong>Mark Visited</strong> once you’ve been there.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {visitedPlaces.map((place) => (
                  <div
                    key={place.id}
                    className="rounded-2xl border border-emerald-200 bg-[#FFFDFA] p-4 shadow-sm space-y-3"
                  >
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Visited {place.visitedAt ? formatDateGroup(place.visitedAt) : ''}
                      </span>
                      <h3 className="mt-1.5 font-display text-lg font-bold text-[#10251F]">
                        {place.name}
                      </h3>
                      {place.address && (
                        <p className="mt-0.5 text-xs text-[#58655E] line-clamp-2">
                          {place.address}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openPlaceDetails(place)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#D4C7AD] bg-[#F6F3EB] px-3 py-1.5 text-xs font-semibold text-[#10251F]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Details
                      </button>
                      <a
                        href={buildGoogleMapsDirectionsUrl(place, { travelMode, navigate: true })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-[#10251F] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        <Navigation className="h-3 w-3" />
                        Directions
                      </a>
                      <button
                        type="button"
                        onClick={() => removeVisited(place.id)}
                        aria-label="Remove visited place"
                        className="ml-auto rounded-full border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
