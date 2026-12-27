import { useState, useEffect } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X, Compass, ShieldAlert, User } from 'lucide-react'
import Logo from './Logo'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/explore', label: 'Explore' },
  { to: '/hotels', label: 'Hotels' },
  { to: '/restaurants', label: 'Restaurants' },
  { to: '/planner', label: 'Trip Planner' },
  { to: '/favourites', label: 'Favourites' },
]

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { favourites, tripStops } = useApp()
  const { isAuthenticated, profile, user } = useAuth()
  const { pathname } = useLocation()
  const accountLabel =
    (profile?.full_name || user?.user_metadata?.full_name || '').split(' ')[0] || 'Account'

  const isHeroOverlay = pathname === '/' && !scrolled && !menuOpen

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isHeroOverlay
          ? 'bg-gradient-to-b from-[#10251F]/80 via-[#10251F]/35 to-transparent'
          : 'bg-[#10251F]/97 backdrop-blur-md border-b border-[#C69B60]/20 shadow-[0_8px_30px_rgba(16,37,31,0.22)]'
      }`}
    >
      <div className="mx-auto flex h-19 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="shrink-0 focus:outline-none">
          <Logo tone="light" />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1">
          {NAV_LINKS.map((link) => {
            const count =
              link.to === '/favourites'
                ? favourites.length
                : link.to === '/planner'
                ? tripStops.length
                : 0
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13.5px] font-medium transition-all duration-200 ${
                    isActive
                      ? 'text-[#E9DFC9] bg-[#1E4034]/90'
                      : 'text-[#F6F3EB]/85 hover:text-[#F6F3EB] hover:bg-white/8'
                  }`
                }
              >
                <span>{link.label}</span>
                {count > 0 && (
                  <span className="inline-flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#C69B60] px-1 text-[10px] font-bold text-[#10251F]">
                    {count}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Prominent Emergency + Account + Explore CTAs */}
        <div className="hidden lg:flex items-center gap-2">
          <Link
            to={isAuthenticated ? '/account' : '/login'}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E9DFC9]/35 bg-white/8 px-3.5 py-2.5 text-[13px] font-medium text-[#F6F3EB] hover:bg-white/15 transition"
          >
            <User className="h-3.5 w-3.5 text-[#C69B60]" />
            <span>{isAuthenticated ? accountLabel : 'Sign In'}</span>
          </Link>
          <Link
            to="/emergency"
            className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-4 py-2.5 text-[13px] font-bold tracking-wide text-white shadow hover:bg-red-700 transition"
          >
            <ShieldAlert className="h-4 w-4" />
            SOS
          </Link>
          <Link
            to="/explore"
            className="btn-gold inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-semibold tracking-wide"
          >
            <Compass className="h-4 w-4" />
            Explore
          </Link>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Toggle navigation menu"
          className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-full border border-[#E9DFC9]/30 bg-[#10251F]/65 text-[#F6F3EB]"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Collapsible Menu */}
      {menuOpen && (
        <div className="lg:hidden border-t border-[#C69B60]/20 bg-[#10251F] px-4 pb-6 pt-3 shadow-2xl">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const count =
                link.to === '/favourites'
                  ? favourites.length
                  : link.to === '/planner'
                  ? tripStops.length
                  : 0
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    `flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition ${
                      isActive
                        ? 'bg-[#1E4034] text-[#F6F3EB]'
                        : 'text-[#E9DFC9]/85 hover:bg-white/6 hover:text-white'
                    }`
                  }
                >
                  <span>{link.label}</span>
                  {count > 0 && (
                    <span className="rounded-full bg-[#C69B60] px-2 py-0.5 text-[11px] font-bold text-[#10251F]">
                      {count}
                    </span>
                  )}
                </NavLink>
              )
            })}
          </div>
          <Link
            to={isAuthenticated ? '/account' : '/login'}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-[#E9DFC9]/35 bg-white/10 py-3 text-sm font-semibold text-[#F6F3EB] hover:bg-white/15 transition"
          >
            <User className="h-4 w-4 text-[#C69B60]" />
            {isAuthenticated ? `My Account (${accountLabel})` : 'Sign In / Register'}
          </Link>
          <Link
            to="/emergency"
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-full bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700 transition"
          >
            <ShieldAlert className="h-4 w-4" />
            SOS – Emergency Help
          </Link>
          <Link
            to="/explore"
            className="btn-gold mt-2.5 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold"
          >
            <Compass className="h-4 w-4" />
            Explore Destinations
          </Link>
        </div>
      )}
    </header>
  )
}
