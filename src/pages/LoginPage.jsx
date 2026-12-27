import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { LogIn, Mail, Lock, Loader2, AlertCircle, Compass, KeyRound } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { useAuth } from '../context/AuthContext'
import { useApp } from '../context/AppContext'

export default function LoginPage({ onContinueAsGuest }) {
  const { signIn, isAuthenticated, isConfigured } = useAuth()
  const { showToast } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = location.state?.from || '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true })
    }
  }, [isAuthenticated, navigate, redirectTo])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await signIn({ email, password })
      showToast('Welcome back to NearNest AI!')
      navigate(redirectTo, { replace: true })
    } catch (err) {
      const msg = err?.message || 'Unable to sign in. Please check your credentials.'
      if (/email not confirmed/i.test(msg)) {
        setError(
          'Your email address is not verified yet. Please check your inbox and click the verification link before signing in.'
        )
      } else {
        setError(msg)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell>
      <div className="text-center space-y-2">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-[#C69B60]/40 bg-[#1E4034]/75 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#E9DFC9]">
          <LogIn className="h-3 w-3 text-[#C69B60]" />
          Traveller Account
        </p>
        <h1 className="font-display text-3xl font-bold text-[#F6F3EB]">Welcome Back</h1>
        <p className="text-xs sm:text-sm text-[#E9DFC9]/80">
          Sign in to sync your saved places, travel history, and visited spots.
        </p>
      </div>

      {!isConfigured && (
        <div className="rounded-2xl border border-[#C69B60]/45 bg-[#C69B60]/15 p-4 text-xs text-[#F6F3EB] space-y-1.5">
          <p className="flex items-center gap-1.5 font-bold text-[#E9DFC9]">
            <KeyRound className="h-4 w-4 text-[#C69B60]" />
            Supabase Configuration Pending
          </p>
          <p className="leading-relaxed text-[#E9DFC9]/85">
            Add <code className="rounded bg-[#0B1B16]/70 px-1 text-[#E9DFC9]">VITE_SUPABASE_URL</code>{' '}
            and <code className="rounded bg-[#0B1B16]/70 px-1 text-[#E9DFC9]">VITE_SUPABASE_ANON_KEY</code>{' '}
            to <code className="rounded bg-[#0B1B16]/70 px-1 text-[#E9DFC9]">.env.local</code> (and
            Vercel Environment Variables) to enable accounts. Guest browsing works right now.
          </p>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-400/45 bg-red-950/60 px-3.5 py-3 text-xs text-red-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="login-email" className="text-xs font-semibold text-[#E9DFC9]">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C69B60]" />
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#E9DFC9]/22 bg-[#0B1B16]/65 py-2.5 pl-10 pr-3.5 text-sm text-[#F6F3EB] placeholder:text-[#E9DFC9]/45 focus:border-[#C69B60] focus:outline-none focus:ring-1 focus:ring-[#C69B60]/50 transition"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="text-xs font-semibold text-[#E9DFC9]">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-[#C69B60] hover:text-[#E9DFC9] hover:underline transition"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C69B60]" />
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-[#E9DFC9]/22 bg-[#0B1B16]/65 py-2.5 pl-10 pr-3.5 text-sm text-[#F6F3EB] placeholder:text-[#E9DFC9]/45 focus:border-[#C69B60] focus:outline-none focus:ring-1 focus:ring-[#C69B60]/50 transition"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || !isConfigured}
          className="btn-gold flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold shadow-lg disabled:opacity-55"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          {submitting ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <div className="space-y-3 border-t border-[#E9DFC9]/15 pt-4 text-center">
        <p className="text-xs text-[#E9DFC9]/80">
          New to NearNest AI?{' '}
          <Link
            to="/register"
            className="font-semibold text-[#F6F3EB] underline decoration-[#C69B60] underline-offset-4 hover:text-[#E9DFC9]"
          >
            Create an account
          </Link>
        </p>

        <Link
          to="/"
          onClick={() => onContinueAsGuest?.()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#E9DFC9]/35 bg-[#10251F]/60 py-2.5 text-xs font-semibold text-[#F6F3EB] transition hover:border-[#C69B60] hover:bg-[#1E4034]/80"
        >
          <Compass className="h-4 w-4 text-[#C69B60]" />
          Continue as Guest (No Sign-Up Needed)
        </Link>
      </div>
    </AuthShell>
  )
}
