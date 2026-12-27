import { Link, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'

/**
 * Always-visible red SOS / Emergency Help button across NearNest AI pages:
 * Homepage, Nearby Places, AI Trip Planner, Travel Mode, Hotels, Restaurants, Maps.
 */
export default function EmergencyFab() {
  const { pathname } = useLocation()
  if (pathname === '/emergency') return null

  return (
    <Link
      to="/emergency"
      aria-label="Open Emergency Help and SOS"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-3.5 text-sm font-black tracking-wide text-white shadow-[0_10px_28px_rgba(220,38,38,0.48)] ring-2 ring-white/90 hover:bg-red-700 active:scale-95 transition"
    >
      <ShieldAlert className="h-5 w-5" />
      <span>SOS</span>
    </Link>
  )
}
