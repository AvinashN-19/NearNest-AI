import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserPlus, User, Mail, Lock, Loader2, AlertCircle, CheckCircle2, Compass } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { useAuth } from '../context/AuthContext'
import { useApp } from '../context/AppContext'

export default function RegisterPage({ onContinueAsGuest }) {
  const { signUp, isAuthenticated, isConfigured } = useAuth()
  const { showToast } = useApp()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [verificationSent, setVerificationSent] = useState(false)

  useEffect(() => {
    if (isAuthenticated && !verificationSent) {
      navigate('/', { replace: true })
    }
  }, [isAuthenticated, verificationSent, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please check and try again.')
      return
    }

    setSubmitting(true)
    try {
      const res = await signUp({ fullName, email, password })
      if (res.needsVerification) {
        setVerificationSent(true)
      } else {
        showToast('Account created! Welcome to NearNest AI.')
        navigate('/', { replace: true })
      }
    } catch (err) {
      setError(err?.message || 'Unable to create account. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (verificationSent) {
    return (
      <AuthShell>
        <div className="text-center space-y-4 py-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-900/50 text-emerald-300">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#F6F3EB]">Verify Your Email</h1>
          <p className="text-sm text-[#E9DFC9]/85 leading-relaxed">
            We sent a verification link to <strong className="text-[#F6F3EB]">{email}</strong>.
            Click the link in your inbox to activate your account, then sign in.
          </p>
          <div className="pt-2 flex flex-col gap-2.5">
            <Link to="/login" className="btn-gold rounded-full py-3 text-sm font-semibold shadow-lg">
              Go to Sign In
            </Link>
            <Link
              to="/"
              onClick={() => onContinueAsGuest?.()}
              className="rounded-full border border-[#E9DFC9]/35 bg-[#10251F]/60 py-2.5 text-xs font-semibold text-[#F6F3EB] transition hover:border-[#C69B60] hover:bg-[#1E4034]/80"
            >
              Continue Exploring as Guest
            </Link>
          </div>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell>
      <div className="text-center space-y-2">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-[#C69B60]/40 bg-[#1E4034]/75 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#E9DFC9]">
          <UserPlus className="h-3 w-3 text-[#C69B60]" />
          Join NearNest AI
        </p>
        <h1 className="font-display text-3xl font-bold text-[#F6F3EB]">Create Your Account</h1>
        <p className="text-xs sm:text-sm text-[#E9DFC9]/80">
          Keep your favourites, travel history, and visited places synced securely.
        </p>
      </div>

      {!isConfigured && (
        <div className="rounded-2xl border border-[#C69B60]/45 bg-[#C69B60]/15 p-3.5 text-xs text-[#E9DFC9]/90">
          Supabase credentials are not set in{' '}
          <code className="rounded bg-[#0B1B16]/70 px-1 text-[#E9DFC9]">.env.local</code> yet. You
          can still browse as a guest.
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-400/45 bg-red-950/60 px-3.5 py-3 text-xs text-red-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="space-y-1">
          <label htmlFor="reg-name" className="text-xs font-semibold text-[#E9DFC9]">
            Full Name
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C69B60]" />
            <input
              id="reg-name"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className="w-full rounded-xl border border-[#E9DFC9]/22 bg-[#0B1B16]/65 py-2.5 pl-10 pr-3.5 text-sm text-[#F6F3EB] placeholder:text-[#E9DFC9]/45 focus:border-[#C69B60] focus:outline-none focus:ring-1 focus:ring-[#C69B60]/50 transition"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="reg-email" className="text-xs font-semibold text-[#E9DFC9]">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C69B60]" />
            <input
              id="reg-email"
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

        <div className="space-y-1">
          <label htmlFor="reg-password" className="text-xs font-semibold text-[#E9DFC9]">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C69B60]" />
            <input
              id="reg-password"
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-xl border border-[#E9DFC9]/22 bg-[#0B1B16]/65 py-2.5 pl-10 pr-3.5 text-sm text-[#F6F3EB] placeholder:text-[#E9DFC9]/45 focus:border-[#C69B60] focus:outline-none focus:ring-1 focus:ring-[#C69B60]/50 transition"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="reg-confirm" className="text-xs font-semibold text-[#E9DFC9]">
            Confirm Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C69B60]" />
            <input
              id="reg-confirm"
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="w-full rounded-xl border border-[#E9DFC9]/22 bg-[#0B1B16]/65 py-2.5 pl-10 pr-3.5 text-sm text-[#F6F3EB] placeholder:text-[#E9DFC9]/45 focus:border-[#C69B60] focus:outline-none focus:ring-1 focus:ring-[#C69B60]/50 transition"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || !isConfigured}
          className="btn-gold flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold shadow-lg disabled:opacity-55"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          {submitting ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      <div className="space-y-3 border-t border-[#E9DFC9]/15 pt-4 text-center">
        <p className="text-xs text-[#E9DFC9]/80">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-[#F6F3EB] underline decoration-[#C69B60] underline-offset-4 hover:text-[#E9DFC9]"
          >
            Sign in
          </Link>
        </p>
        <Link
          to="/"
          onClick={() => onContinueAsGuest?.()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#E9DFC9]/35 bg-[#10251F]/60 py-2.5 text-xs font-semibold text-[#F6F3EB] transition hover:border-[#C69B60] hover:bg-[#1E4034]/80"
        >
          <Compass className="h-4 w-4 text-[#C69B60]" />
          Browse as Guest
        </Link>
      </div>
    </AuthShell>
  )
}
