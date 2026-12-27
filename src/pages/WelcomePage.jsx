import { useNavigate, Link } from 'react-router-dom'
import { LogIn, Compass, UserPlus } from 'lucide-react'
import heroImage from '../assets/hero-landscape.jpg'
import Logo from '../components/Logo'

/**
 * Full-screen Welcome / Entry page shown first to logged-out visitors.
 * Preserves NearNest AI's exact hero photography, forest-green/gold palette,
 * typography, Logo, and button styles.
 */
export default function WelcomePage({ onContinueAsGuest }) {
  const navigate = useNavigate()

  const handleGuest = () => {
    onContinueAsGuest?.()
    navigate('/')
  }

  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#10251F] px-4 py-12 sm:px-6">
      {/* Existing cinematic hero background */}
      <img
        src={heroImage}
        alt="Scenic mountain lake and forest horizon"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Existing gradient overlays for contrast & brand atmosphere */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#10251F]/80 via-[#10251F]/58 to-[#10251F]/88" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#10251F]/50 via-transparent to-[#10251F]/40" />

      {/* Centered entry card */}
      <div className="relative z-10 w-full max-w-xl animate-fade-up text-center">
        <div className="flex justify-center">
          <Logo tone="light" />
        </div>

        <h1 className="mt-7 font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#F6F3EB] sm:text-6xl">
          Discover Nearby.{' '}
          <span className="italic font-medium text-[#E9DFC9]">Explore Everywhere.</span>
        </h1>

        <p className="mx-auto mt-5 max-w-md text-sm sm:text-base leading-relaxed text-[#E9DFC9]/90">
          Your personal travel companion for hidden gems, stays, dining, smart itineraries, and
          safer journeys.
        </p>

        {/* Two clear entry options */}
        <div className="mx-auto mt-9 flex max-w-sm flex-col gap-3.5">
          <Link
            to="/login"
            className="btn-gold inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold tracking-wide shadow-lg"
          >
            <LogIn className="h-4.5 w-4.5" />
            Sign Up / Login
          </Link>

          <button
            type="button"
            onClick={handleGuest}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#E9DFC9]/45 bg-[#10251F]/65 px-6 py-3.5 text-sm font-semibold text-[#F6F3EB] backdrop-blur-md transition hover:border-[#C69B60] hover:bg-[#1E4034]/85"
          >
            <Compass className="h-4.5 w-4.5 text-[#C69B60]" />
            Continue as Guest
          </button>
        </div>

        <p className="mt-5 text-xs text-[#E9DFC9]/80">
          New to NearNest AI?{' '}
          <Link
            to="/register"
            className="inline-flex items-center gap-1 font-semibold text-[#F6F3EB] underline decoration-[#C69B60] underline-offset-4 hover:text-[#E9DFC9]"
          >
            <UserPlus className="h-3.5 w-3.5 text-[#C69B60]" />
            Create an account
          </Link>
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-medium tracking-wide text-[#E9DFC9]/70">
          <span>Sync favourites &amp; history when signed in</span>
          <span className="hidden sm:inline text-[#C69B60]">•</span>
          <span>Full guest discovery with no sign-up</span>
        </div>
      </div>
    </section>
  )
}
