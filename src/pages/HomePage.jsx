import { useNavigate, Link } from 'react-router-dom'
import {
  ArrowRight,
  Compass,
  MapPin,
  ShieldCheck,
  Sparkles,
  Route,
  Globe2,
  LocateFixed,
  Layers,
  BookmarkCheck,
  ChevronDown,
} from 'lucide-react'
import heroImage from '../assets/hero-landscape.jpg'
import destKyoto from '../assets/dest-kyoto.jpg'
import destBanff from '../assets/dest-banff.jpg'
import destLisbon from '../assets/dest-lisbon.jpg'
import destMunnar from '../assets/dest-munnar.jpg'
import catWaterfall from '../assets/cat-waterfall.jpg'
import catHistorical from '../assets/cat-historical.jpg'
import catBeach from '../assets/cat-beach.jpg'
import catAdventure from '../assets/cat-adventure.jpg'
import catRestaurant from '../assets/cat-restaurant.jpg'
import catHotel from '../assets/cat-hotel.jpg'
import LocationSearchBar from '../components/LocationSearchBar'
import { POPULAR_DESTINATIONS } from '../utils/constants'
import { useApp } from '../context/AppContext'

const DEST_IMAGES = {
  kyoto: destKyoto,
  banff: destBanff,
  lisbon: destLisbon,
  munnar: destMunnar,
}

const EDITORIAL_CATEGORIES = [
  {
    title: 'Nature',
    subtitle: 'Botanical gardens, forests & reserves',
    to: '/explore?category=park',
    image: destMunnar,
  },
  {
    title: 'Mountains',
    subtitle: 'Elevated vistas & alpine horizons',
    to: '/explore?category=viewpoint',
    image: destBanff,
  },
  {
    title: 'Waterfalls',
    subtitle: 'Cascades & secluded jungle pools',
    to: '/explore?category=waterfall',
    image: catWaterfall,
  },
  {
    title: 'Historical Places',
    subtitle: 'Palaces, forts & timeless heritage',
    to: '/explore?category=historic',
    image: catHistorical,
  },
  {
    title: 'Temples',
    subtitle: 'Sacred shrines & serene sanctuaries',
    to: '/explore?category=worship',
    image: destKyoto,
  },
  {
    title: 'Adventure',
    subtitle: 'Trails, peaks & outdoor thrills',
    to: '/explore?category=adventure',
    image: catAdventure,
  },
  {
    title: 'Beaches',
    subtitle: 'Coastal coves & sunset shorelines',
    to: '/explore?category=attraction',
    image: catBeach,
  },
  {
    title: 'Restaurants',
    subtitle: 'Artisan cafés & unforgettable dining',
    to: '/restaurants',
    image: catRestaurant,
  },
  {
    title: 'Hotels',
    subtitle: 'Retreats, boutique stays & resorts',
    to: '/hotels',
    image: catHotel,
  },
]

const PILLARS = [
  {
    icon: Globe2,
    title: 'Authentic Open Data',
    desc: 'Every attraction, stay, café, and verified photograph comes directly from OpenStreetMap, Wikipedia, and Wikimedia Commons.',
  },
  {
    icon: ShieldCheck,
    title: 'Private & Zero-Key',
    desc: 'No accounts, no paid APIs, and no tracking. Your favourites, travel mode, and itineraries remain safely on your device.',
  },
  {
    icon: Sparkles,
    title: 'Curated Smart Picks',
    desc: 'Transparent rule-based recommendations tuned to your interests, available time, budget preference, and distance.',
  },
  {
    icon: Route,
    title: 'Seamless Navigation',
    desc: 'Explore pins on interactive maps, organize optimized day routes, and launch Google Maps navigation in one tap.',
  },
]

const STEPS = [
  {
    num: '01',
    icon: LocateFixed,
    title: 'Choose Your Horizon',
    desc: 'Allow live GPS detection or search any city, hillside town, or coastal escape worldwide.',
  },
  {
    num: '02',
    icon: Layers,
    title: 'Discover Visually',
    desc: 'Browse real nearby destinations with verified photography, concise guides, and interactive map pins.',
  },
  {
    num: '03',
    icon: BookmarkCheck,
    title: 'Save & Navigate',
    desc: 'Bookmark favourites, arrange your itinerary, and launch Google Maps turn-by-turn directions anytime.',
  },
]

export default function HomePage() {
  const navigate = useNavigate()
  const { setLocation } = useApp()

  const handleJumpDestination = (dest) => {
    setLocation({
      name: dest.name,
      subtitle: dest.country,
      displayName: `${dest.name}, ${dest.country}`,
      city: dest.name,
      state: '',
      country: dest.country,
      lat: dest.lat,
      lon: dest.lon,
      source: 'preset',
    })
    navigate('/explore')
  }

  return (
    <div className="w-full overflow-x-clip bg-[#F6F3EB]">
      {/* CINEMATIC FULL-SCREEN HERO */}
      <section className="relative min-h-[96vh] flex items-center justify-center pt-24 pb-20">
        <div className="absolute inset-0">
          <img
            src={heroImage}
            alt="Scenic alpine valley and mountain landscape at twilight"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#10251F]/65 via-[#10251F]/38 to-[#10251F]/80" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#10251F]/65 via-transparent to-[#10251F]/35" />
        </div>

        <div className="relative z-10 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#C69B60]/50 bg-[#10251F]/55 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E9DFC9] backdrop-blur-md">
              <Compass className="h-3.5 w-3.5 text-[#C69B60]" />
              NearNest AI · Discover Nearby. Explore Everywhere.
            </p>

            <h1 className="mt-7 font-display text-4xl sm:text-6xl lg:text-[72px] font-bold leading-[1.06] tracking-tight text-[#F6F3EB] drop-shadow-[0_4px_24px_rgba(0,0,0,0.28)]">
              The World Is Yours{' '}
              <span className="italic font-medium text-[#E9DFC9]">to Explore.</span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base sm:text-lg leading-relaxed text-[#E9DFC9]/90 font-normal">
              Discover hidden gems, unforgettable stays and extraordinary experiences
              wherever you go.
            </p>

            <div className="mx-auto mt-10 max-w-3xl text-left">
              <LocationSearchBar
                hero
                showExploreButton
                onLocationSelected={() => navigate('/explore')}
                onExploreClick={() => navigate('/explore')}
              />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/return"
                className="inline-flex items-center gap-2 rounded-full border border-[#C69B60]/70 bg-[#10251F]/80 px-5 py-2.5 text-xs font-bold tracking-wide text-[#F6F3EB] backdrop-blur-sm hover:bg-[#1E4034] transition"
              >
                <Compass className="h-4 w-4 text-[#C69B60]" />
                OFFLINE RETURN NAVIGATION
              </Link>
              <Link
                to="/emergency"
                className="inline-flex items-center gap-2 rounded-full border border-red-400/70 bg-red-600/90 px-5 py-2.5 text-xs font-bold tracking-wide text-white backdrop-blur-sm hover:bg-red-700 transition"
              >
                SOS / EMERGENCY HELP
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium tracking-wide text-[#E9DFC9]/80">
              <span>Live OpenStreetMap Discovery</span>
              <span className="hidden sm:inline text-[#C69B60]">•</span>
              <span>Verified Place Photography</span>
              <span className="hidden sm:inline text-[#C69B60]">•</span>
              <span>Google Maps Navigation</span>
            </div>
          </div>
        </div>

        {/* Smooth scroll indicator */}
        <a
          href="#explore-categories"
          aria-label="Scroll to explore categories"
          className="absolute bottom-7 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[#E9DFC9]/75 hover:text-[#F6F3EB] transition"
        >
          <span>Discover</span>
          <ChevronDown className="h-4 w-4 animate-bounce text-[#C69B60]" />
        </a>
      </section>

      {/* EXPLORE BY CATEGORY (9 Photographed Editorial Cards) */}
      <section
        id="explore-categories"
        className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C69B60]">
              Curated Themes
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-5xl font-bold text-[#10251F]">
              Explore by Landscape & Mood
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#58655E]">
              From misty mountain ridges and hidden waterfalls to heritage palaces,
              sanctuaries, and candlelit dining.
            </p>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#10251F] border-b border-[#C69B60] pb-1 hover:text-[#1E4034] transition w-fit"
          >
            View All Nearby
            <ArrowRight className="h-4 w-4 text-[#C69B60]" />
          </Link>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {EDITORIAL_CATEGORIES.map((cat) => (
            <Link
              key={cat.title}
              to={cat.to}
              className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#10251F] shadow-[0_12px_32px_rgba(16,37,31,0.12)]"
            >
              <img
                src={cat.image}
                alt={cat.title}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-108"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#10251F]/88 via-[#10251F]/22 to-transparent transition-opacity duration-300 group-hover:from-[#10251F]/92" />
              <div className="absolute inset-x-0 bottom-0 p-6 flex items-end justify-between gap-3">
                <div>
                  <h3 className="font-display text-2xl font-bold text-[#F6F3EB]">
                    {cat.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#E9DFC9]/85">{cat.subtitle}</p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E9DFC9]/40 bg-[#10251F]/55 text-[#F6F3EB] backdrop-blur-sm transition-all duration-300 group-hover:border-[#C69B60] group-hover:bg-[#C69B60] group-hover:text-[#10251F]">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* FEATURED DESTINATIONS (Warm Sand Band) */}
      <section className="border-y border-[#DFD4BC] bg-[#EFEADF]">
        <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#9E6E2E]">
              Editor’s Shortcuts
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-5xl font-bold text-[#10251F]">
              Iconic Destinations to Start With
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#56625C]">
              Select a destination to immediately load real attractions, stays, dining,
              and interactive maps from OpenStreetMap.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {POPULAR_DESTINATIONS.map((dest) => (
              <button
                key={dest.id}
                type="button"
                onClick={() => handleJumpDestination(dest)}
                className="surface-card surface-card-hover group flex flex-col overflow-hidden rounded-2xl text-left"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  <img
                    src={DEST_IMAGES[dest.imageKey]}
                    alt={`${dest.name}, ${dest.country}`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-106"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-[#F6F3EB]/92 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#10251F] backdrop-blur-sm">
                    {dest.region}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-2xl font-bold text-[#10251F]">
                        {dest.name}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-[#9E6E2E]">
                        <MapPin className="h-3 w-3" />
                        {dest.country}
                      </p>
                    </div>
                    <ArrowRight className="mt-1.5 h-4 w-4 text-[#1E4034] transition-transform group-hover:translate-x-1" />
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[#55615B]">
                    {dest.tagline}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* WHY NEARNEST AI (Deep Forest Editorial Section) */}
      <section className="bg-[#10251F] text-[#F6F3EB]">
        <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C69B60]">
                Built for Real Travellers
              </p>
              <h2 className="mt-3 font-display text-3xl sm:text-5xl font-bold leading-tight text-[#F6F3EB]">
                Thoughtful discovery, grounded in{' '}
                <span className="italic font-medium text-[#E9DFC9]">open truth.</span>
              </h2>
              <p className="mt-5 text-sm sm:text-base leading-relaxed text-[#E9DFC9]/78">
                NearNest AI combines editorial clarity with live OpenStreetMap data,
                legitimate Wikimedia photography, and one-tap Google Maps navigation —
                free from invented ratings or cluttered ads.
              </p>
              <Link
                to="/about"
                className="btn-gold mt-8 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
              >
                Our Open-Data Story
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="lg:col-span-7 grid gap-5 sm:grid-cols-2">
              {PILLARS.map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-[#E9DFC9]/14 bg-[#1E4034]/42 p-6 backdrop-blur-sm"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#C69B60]/40 bg-[#10251F]/65 text-[#C69B60]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-5 font-display text-xl font-bold text-[#F6F3EB]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#E9DFC9]/75">
                      {item.desc}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS + FINAL CTA */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C69B60]">
            The Journey
          </p>
          <h2 className="mt-2 font-display text-3xl sm:text-5xl font-bold text-[#10251F]">
            Three Steps to Better Travel
          </h2>
        </div>

        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {STEPS.map((step) => {
            const Icon = step.icon
            return (
              <div
                key={step.num}
                className="relative border-t-2 border-[#DFD4BC] pt-7 transition hover:border-[#C69B60]"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#10251F] text-[#E9DFC9]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-display text-4xl font-bold text-[#DDD2B8]">
                    {step.num}
                  </span>
                </div>
                <h3 className="mt-6 font-display text-2xl font-bold text-[#10251F]">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#58655E]">
                  {step.desc}
                </p>
              </div>
            )
          })}
        </div>

        {/* Editorial CTA Card */}
        <div className="mt-20 overflow-hidden rounded-3xl bg-[#10251F] p-9 sm:p-14 text-[#F6F3EB] shadow-[0_24px_60px_rgba(16,37,31,0.24)] relative">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#C69B60]/12 blur-3xl" />
          <div className="relative flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C69B60]">
                Start Your Next Chapter
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#F6F3EB]">
                Ready to uncover somewhere unforgettable?
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#E9DFC9]/80">
                Open the live explorer to browse real places, compare stays on the map,
                and craft a tailored day itinerary.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/explore"
                className="btn-gold inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold"
              >
                Explore Now
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/planner"
                className="inline-flex items-center gap-2 rounded-full border border-[#E9DFC9]/35 px-7 py-3.5 text-sm font-semibold text-[#F6F3EB] hover:bg-white/10 transition"
              >
                Open Trip Planner
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
