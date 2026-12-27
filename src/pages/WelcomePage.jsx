import { useLayoutEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { LogIn, Compass } from 'lucide-react'
import gsap from 'gsap'
import heroImage from '../assets/hero-landscape.jpg'
import Logo from '../components/Logo'

const LINE_ONE_WORDS = ['Discover', 'Nearby.']
const LINE_TWO_WORDS = ['Explore', 'Everywhere.']

/**
 * Full-screen cinematic Welcome / Entry page powered by GSAP.
 * - Uses existing hero-landscape.jpg, Logo, Playfair Display / Inter, and forest-green + gold palette.
 * - Preserves exact props & actions: Sign Up / Login (/login) and Continue as Guest.
 * - Respects prefers-reduced-motion and cleans up cleanly under React Strict Mode.
 */
export default function WelcomePage({ onContinueAsGuest }) {
  const navigate = useNavigate()
  const rootRef = useRef(null)
  const bgRef = useRef(null)

  const handleGuest = () => {
    onContinueAsGuest?.()
    navigate('/')
  }

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return

    let removeParallax = null

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia()

      // Reduced motion: display everything immediately without movement
      mm.add('(prefers-reduced-motion: reduce)', () => {
        gsap.set(
          [
            '.welcome-bg',
            '.welcome-overlay',
            '.welcome-logo',
            '.welcome-rule',
            '.welcome-word-1',
            '.welcome-word-2',
            '.welcome-desc',
            '.welcome-btn-primary',
            '.welcome-btn-secondary',
          ],
          { opacity: 1, y: 0, yPercent: 0, scale: 1, scaleX: 1, clearProps: 'transform' }
        )
      })

      // Standard cinematic GSAP entrance sequence
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Explicit initial states for flicker-free, layout-shift-free entrance
        gsap.set('.welcome-bg', { scale: 1.12, x: 0, y: 0 })
        gsap.set('.welcome-overlay', { opacity: 0 })
        gsap.set('.welcome-logo', { opacity: 0, y: 18 })
        gsap.set('.welcome-rule', { scaleX: 0, opacity: 0 })
        gsap.set(['.welcome-word-1', '.welcome-word-2'], { opacity: 0, yPercent: 105 })
        gsap.set('.welcome-desc', { opacity: 0, y: 16 })
        gsap.set(['.welcome-btn-primary', '.welcome-btn-secondary'], { opacity: 0, y: 20 })

        const tl = gsap.timeline({
          defaults: { ease: 'power3.out' },
        })

        // 1. Background gradual cinematic zoom-in
        tl.to(
          '.welcome-bg',
          {
            scale: 1.0,
            duration: 2.2,
            ease: 'power2.out',
          },
          0
        )
          // 2. Dark forest-green overlay smooth fade-in
          .to(
            '.welcome-overlay',
            {
              opacity: 1,
              duration: 1.05,
              ease: 'power2.out',
            },
            0
          )
          // 3. NearNest AI logo/name elegant fade-in + slight upward motion
          .to(
            '.welcome-logo',
            {
              opacity: 1,
              y: 0,
              duration: 0.75,
            },
            0.22
          )
          // Subtle gold hairline accent
          .to(
            '.welcome-rule',
            {
              scaleX: 1,
              opacity: 1,
              duration: 0.65,
              ease: 'power2.out',
            },
            0.42
          )
          // 4. "Discover Nearby." smooth word-by-word reveal
          .to(
            '.welcome-word-1',
            {
              opacity: 1,
              yPercent: 0,
              duration: 0.75,
              stagger: 0.14,
            },
            0.48
          )
          // 5. "Explore Everywhere." reveal right after the first headline
          .to(
            '.welcome-word-2',
            {
              opacity: 1,
              yPercent: 0,
              duration: 0.75,
              stagger: 0.14,
            },
            '-=0.38'
          )
          // 6. Description fade-in with slight upward movement
          .to(
            '.welcome-desc',
            {
              opacity: 1,
              y: 0,
              duration: 0.7,
            },
            '-=0.32'
          )
          // 7. Sign Up / Login button smooth upward entrance
          .to(
            '.welcome-btn-primary',
            {
              opacity: 1,
              y: 0,
              duration: 0.6,
            },
            '-=0.28'
          )
          // 8. Continue as Guest button smooth upward entrance right after
          .to(
            '.welcome-btn-secondary',
            {
              opacity: 1,
              y: 0,
              duration: 0.6,
            },
            '-=0.38'
          )

        // Subtle desktop pointer parallax on the background photo
        if (bgRef.current && window.matchMedia('(pointer: fine)').matches) {
          const xTo = gsap.quickTo(bgRef.current, 'x', { duration: 1.2, ease: 'power2.out' })
          const yTo = gsap.quickTo(bgRef.current, 'y', { duration: 1.2, ease: 'power2.out' })

          const onPointerMove = (e) => {
            const normX = e.clientX / window.innerWidth - 0.5
            const normY = e.clientY / window.innerHeight - 0.5
            xTo(-normX * 18)
            yTo(-normY * 14)
          }
          const onPointerLeave = () => {
            xTo(0)
            yTo(0)
          }

          window.addEventListener('pointermove', onPointerMove, { passive: true })
          window.addEventListener('pointerleave', onPointerLeave)
          removeParallax = () => {
            window.removeEventListener('pointermove', onPointerMove)
            window.removeEventListener('pointerleave', onPointerLeave)
          }
        }
      })
    }, root)

    return () => {
      removeParallax?.()
      ctx.revert()
    }
  }, [])

  return (
    <section
      ref={rootRef}
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#10251F] px-5 py-14 sm:px-8"
    >
      {/* 1. Full-screen travel landscape background (oversized slightly to avoid parallax edges) */}
      <div
        ref={bgRef}
        className="welcome-bg pointer-events-none absolute -inset-6 will-change-transform"
      >
        <img
          src={heroImage}
          alt="Scenic mountain lake and forest horizon"
          className="h-full w-full object-cover object-center"
        />
      </div>

      {/* 2. Dark emerald & forest-green cinematic overlays */}
      <div className="welcome-overlay pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0A1A15]/82 via-[#10251F]/54 to-[#07130F]/92" />
      <div className="welcome-overlay pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0A1A15]/55 via-transparent to-[#0A1A15]/50" />
      <div className="welcome-overlay pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_25%,rgba(7,19,15,0.6)_100%)]" />

      {/* Centered editorial content (buttons always interactive) */}
      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center text-center">
        {/* 3. NearNest AI logo & name */}
        <div className="welcome-logo will-change-transform">
          <Logo tone="light" />
        </div>

        {/* Subtle muted-gold hairline */}
        <div
          aria-hidden="true"
          className="welcome-rule mt-7 h-px w-20 origin-center bg-gradient-to-r from-transparent via-[#C69B60]/85 to-transparent"
        />

        {/* 4 & 5. Cinematic headline in exact required order */}
        <h1 className="mt-7 font-display text-[2.5rem] font-bold leading-[1.08] tracking-tight sm:text-6xl lg:text-[4.25rem]">
          <span className="block overflow-hidden pb-1 text-[#F6F3EB]">
            {LINE_ONE_WORDS.map((word, idx) => (
              <span
                key={word}
                className={`welcome-word-1 inline-block will-change-transform ${
                  idx < LINE_ONE_WORDS.length - 1 ? 'mr-[0.28em]' : ''
                }`}
              >
                {word}
              </span>
            ))}
          </span>
          <span className="mt-1 block overflow-hidden pb-1 italic font-medium text-[#E9DFC9]">
            {LINE_TWO_WORDS.map((word, idx) => (
              <span
                key={word}
                className={`welcome-word-2 inline-block will-change-transform ${
                  idx < LINE_TWO_WORDS.length - 1 ? 'mr-[0.28em]' : ''
                }`}
              >
                {word}
              </span>
            ))}
          </span>
        </h1>

        {/* 6. Supporting description */}
        <p className="welcome-desc mx-auto mt-6 max-w-lg text-sm leading-relaxed text-[#E9DFC9]/90 sm:text-[1.05rem] will-change-transform">
          Your personal travel companion for hidden gems, stays, smart itineraries and safe
          journeys.
        </p>

        {/* 7 & 8. Action buttons (always clickable, subtle luxury hover motion) */}
        <div className="mt-10 flex w-full max-w-sm flex-col gap-3.5 sm:max-w-md sm:flex-row sm:justify-center sm:gap-4">
          <Link
            to="/login"
            className="welcome-btn-primary btn-gold group inline-flex w-full items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold tracking-wide shadow-[0_14px_34px_rgba(198,155,96,0.28)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgba(198,155,96,0.38)] active:translate-y-0 sm:w-auto sm:min-w-[195px]"
          >
            <LogIn className="h-4.5 w-4.5 transition-transform duration-300 group-hover:translate-x-0.5" />
            Sign Up / Login
          </Link>

          <button
            type="button"
            onClick={handleGuest}
            className="welcome-btn-secondary group inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#E9DFC9]/40 bg-[#10251F]/60 px-7 py-3.5 text-sm font-semibold tracking-wide text-[#F6F3EB] backdrop-blur-md shadow-[0_12px_28px_rgba(0,0,0,0.28)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C69B60] hover:bg-[#1E4034]/85 active:translate-y-0 sm:w-auto sm:min-w-[195px]"
          >
            <Compass className="h-4.5 w-4.5 text-[#C69B60] transition-transform duration-300 group-hover:rotate-12" />
            Continue as Guest
          </button>
        </div>
      </div>
    </section>
  )
}
