import { Link } from 'react-router-dom'
import { Compass, ExternalLink, MapPin } from 'lucide-react'
import Logo from './Logo'

export default function Footer() {
  return (
    <footer className="bg-[#10251F] text-[#D7CFC0] border-t border-[#C69B60]/20">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo tone="light" />
            <p className="mt-4 text-sm leading-relaxed text-[#E9DFC9]/75">
              A refined travel discovery platform connecting curious travellers with
              extraordinary places, boutique stays, dining, and real open-source maps.
            </p>
            <p className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-[#C69B60]/35 bg-[#1E4034]/65 px-3 py-1 text-[11px] font-medium text-[#E9DFC9]">
              <Compass className="h-3.5 w-3.5 text-[#C69B60]" />
              Open-Data Travel Discovery
            </p>
          </div>

          <div>
            <h4 className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C69B60]">
              Explore
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-[#E9DFC9]/80">
              <li>
                <Link to="/explore" className="hover:text-[#F6F3EB] transition">
                  Nearby Places
                </Link>
              </li>
              <li>
                <Link to="/hotels" className="hover:text-[#F6F3EB] transition">
                  Hotels & Stays
                </Link>
              </li>
              <li>
                <Link to="/restaurants" className="hover:text-[#F6F3EB] transition">
                  Restaurants & Cafés
                </Link>
              </li>
              <li>
                <Link to="/planner" className="hover:text-[#F6F3EB] transition">
                  Trip Planner
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C69B60]">
              Journal & Tools
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-[#E9DFC9]/80">
              <li>
                <Link to="/favourites" className="hover:text-[#F6F3EB] transition">
                  Saved Favourites
                </Link>
              </li>
              <li>
                <Link to="/planner?tab=smart" className="hover:text-[#F6F3EB] transition">
                  Smart Recommendations
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#F6F3EB] transition">
                  About NearNest AI
                </Link>
              </li>
              <li>
                <Link to="/" className="hover:text-[#F6F3EB] transition">
                  Home
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C69B60]">
              Open Attribution
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-[#E9DFC9]/80">
              <li>
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#F6F3EB] transition"
                >
                  OpenStreetMap
                  <ExternalLink className="h-3 w-3 opacity-70" />
                </a>
              </li>
              <li>
                <a
                  href="https://commons.wikimedia.org/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#F6F3EB] transition"
                >
                  Wikimedia Commons
                  <ExternalLink className="h-3 w-3 opacity-70" />
                </a>
              </li>
              <li>
                <a
                  href="https://www.wikipedia.org/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#F6F3EB] transition"
                >
                  Wikipedia & Wikidata
                  <ExternalLink className="h-3 w-3 opacity-70" />
                </a>
              </li>
              <li>
                <a
                  href="https://leafletjs.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#F6F3EB] transition"
                >
                  Leaflet Maps
                  <ExternalLink className="h-3 w-3 opacity-70" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-[#E9DFC9]/14 pt-6 text-xs text-[#E9DFC9]/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} NearNest AI. Map data © OpenStreetMap contributors (ODbL).</p>
          <p className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#C69B60]" />
            Crafted for curious travellers • Zero paid APIs
          </p>
        </div>
      </div>
    </footer>
  )
}
