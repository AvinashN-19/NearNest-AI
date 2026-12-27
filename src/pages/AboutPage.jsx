import { Link } from 'react-router-dom'
import {
  Globe2,
  ShieldCheck,
  Database,
  Compass,
  Code2,
  ArrowRight,
  ExternalLink,
} from 'lucide-react'

const STACK = [
  { name: 'React + Vite', role: 'Modern component architecture & fast bundling' },
  { name: 'Tailwind CSS', role: 'Luxury editorial deep-forest & cream design system' },
  { name: 'OpenStreetMap', role: 'Community-maintained global map data' },
  { name: 'Leaflet & React Leaflet', role: 'Interactive markers, popups & route maps' },
  { name: 'Overpass API', role: 'Live queries for attractions, stays & dining' },
  { name: 'Nominatim', role: 'Throttled forward & reverse geocoding' },
  { name: 'Wikipedia & Wikidata APIs', role: 'Verified place summaries & entity links' },
  { name: 'Wikimedia Commons API', role: 'Geotagged real photographs with credits' },
  { name: 'Google Maps URLs', role: 'Zero-key directions & turn-by-turn navigation' },
  { name: 'localStorage', role: 'Client-side favourites, cache & trip planner' },
]

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-26 pb-24 sm:px-6 lg:px-8">
      <div className="border-b border-[#DFD4BC] pb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C69B60]">
          About NearNest AI
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold text-[#10251F] sm:text-5xl leading-tight">
          Built on Open Data.{' '}
          <span className="italic font-medium text-[#1E4034]">
            Designed for Real Travellers.
          </span>
        </h1>
        <p className="mt-5 max-w-3xl text-base leading-relaxed text-[#505D57]">
          Arriving in an unfamiliar city shouldn’t require paid subscriptions, cluttered
          directories, or guesswork. NearNest AI unites magazine-quality clarity with open
          geographical knowledge so anyone can discover places, stays, dining, and smart
          routes anywhere in the world.
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        <div className="surface-card rounded-2xl p-6">
          <Globe2 className="h-6 w-6 text-[#1E4034]" />
          <h2 className="mt-4 font-display text-2xl font-bold text-[#10251F]">
            Honest Data Only
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#58655E]">
            We never invent star ratings, reviews, room prices, or fake nearby places.
            Only verified fields from OpenStreetMap, Wikipedia, and Wikidata are shown.
          </p>
        </div>

        <div className="surface-card rounded-2xl p-6">
          <ShieldCheck className="h-6 w-6 text-[#C69B60]" />
          <h2 className="mt-4 font-display text-2xl font-bold text-[#10251F]">
            Privacy First
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#58655E]">
            No forced accounts, no tracking cookies, and no paid backend. Your favourites,
            travel mode, and itineraries live privately in your browser’s localStorage.
          </p>
        </div>

        <div className="surface-card rounded-2xl p-6">
          <Database className="h-6 w-6 text-[#1E4034]" />
          <h2 className="mt-4 font-display text-2xl font-bold text-[#10251F]">
            Respectful API Usage
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#58655E]">
            Lazy viewport loading, concurrency limits, fallback mirrors, and aggressive
            local caching ensure smooth performance without straining public APIs.
          </p>
        </div>
      </div>

      <div className="mt-14">
        <div className="flex items-center gap-2">
          <Code2 className="h-5 w-5 text-[#C69B60]" />
          <h2 className="font-display text-3xl font-bold text-[#10251F]">
            Open-Source Technology Stack
          </h2>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {STACK.map((item) => (
            <div
              key={item.name}
              className="surface-card flex items-center justify-between gap-4 rounded-2xl px-5 py-4"
            >
              <div>
                <h3 className="font-display text-lg font-bold text-[#10251F]">
                  {item.name}
                </h3>
                <p className="mt-0.5 text-xs text-[#5E6B65]">{item.role}</p>
              </div>
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#C69B60]" />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-14 rounded-3xl bg-[#10251F] p-8 sm:p-10 text-[#F6F3EB] shadow-[0_20px_50px_rgba(16,37,31,0.22)]">
        <div className="flex items-start gap-4">
          <Compass className="mt-1 h-7 w-7 shrink-0 text-[#C69B60]" />
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">
              About Smart Recommendations & Photos
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#E9DFC9]/80">
              Recommendations are produced by a transparent, rule-based client-side
              scorer — never fabricated AI opinions. Photographs are sourced dynamically
              from Wikimedia Commons, Wikipedia, Wikidata, and OpenStreetMap tags with
              attribution credits whenever available.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/explore"
                className="btn-gold inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
              >
                Start Exploring
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="https://www.openstreetmap.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E9DFC9]/30 px-6 py-2.5 text-sm font-medium text-[#F6F3EB] hover:bg-white/10 transition"
              >
                Contribute to OpenStreetMap
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
