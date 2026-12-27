import { Link } from 'react-router-dom'
import heroImage from '../assets/hero-landscape.jpg'
import Logo from './Logo'

/**
 * Shared visual backdrop and translucent dark forest-green card for
 * Login, Register, and Forgot Password / Reset Password pages.
 * Matches WelcomePage exactly (hero-landscape.jpg, overlays, palette, typography, Logo).
 */
export default function AuthShell({ children }) {
  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#10251F] px-4 py-10 sm:px-6">
      {/* Existing cinematic hero background */}
      <img
        src={heroImage}
        alt="Scenic mountain lake and forest horizon"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Existing gradient overlays from WelcomePage */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#10251F]/80 via-[#10251F]/58 to-[#10251F]/88" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#10251F]/50 via-transparent to-[#10251F]/40" />

      <div className="relative z-10 w-full max-w-md animate-fade-up space-y-6">
        <div className="flex justify-center">
          <Link to="/welcome" className="focus:outline-none">
            <Logo tone="light" />
          </Link>
        </div>

        <div className="rounded-3xl border border-[#C69B60]/35 bg-[#10251F]/80 p-6 sm:p-8 shadow-[0_28px_70px_rgba(0,0,0,0.45)] backdrop-blur-xl space-y-6">
          {children}
        </div>
      </div>
    </section>
  )
}
