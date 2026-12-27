import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Mail, Lock, Loader2, CheckCircle2, AlertCircle, ArrowLeft, KeyRound } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { useAuth } from '../context/AuthContext'
import { useApp } from '../context/AppContext'

export default function ForgotPasswordPage() {
  const { resetPassword, updatePassword, isRecoveryMode, isConfigured } = useAuth()
  const { showToast } = useApp()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const isResetView = pathname === '/reset-password' || isRecoveryMode

  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(null)

  const handleRequestReset = async (e) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await resetPassword(email)
      setSent(true)
    } catch (err) {
      setError(err?.message || 'Could not send reset link. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdatePassword = async (e) => {
    e.preventDefault()
    setError(null)
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      await updatePassword(newPassword)
      showToast('Password updated! You are signed in.')
      navigate('/account', { replace: true })
    } catch (err) {
      setError(err?.message || 'Could not update password. Please request a fresh reset link.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell>
      <div className="text-center space-y-2">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-[#C69B60]/40 bg-[#1E4034]/75 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#E9DFC9]">
          <KeyRound className="h-3 w-3 text-[#C69B60]" />
          Account Recovery
        </p>
        <h1 className="font-display text-3xl font-bold text-[#F6F3EB]">
          {isResetView ? 'Set New Password' : 'Reset Password'}
        </h1>
        <p className="text-xs sm:text-sm text-[#E9DFC9]/80">
          {isResetView
            ? 'Choose a strong new password for your NearNest AI account.'
            : 'Enter your email and we’ll send you a secure password reset link.'}
        </p>
      </div>

      {!isConfigured && (
        <div className="rounded-2xl border border-[#C69B60]/45 bg-[#C69B60]/15 p-3.5 text-xs text-[#E9DFC9]/90">
          Supabase credentials are not configured in{' '}
          <code className="rounded bg-[#0B1B16]/70 px-1 text-[#E9DFC9]">.env.local</code> yet.
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-400/45 bg-red-950/60 px-3.5 py-3 text-xs text-red-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
          <span>{error}</span>
        </div>
      )}

      {sent && !isResetView ? (
        <div className="rounded-2xl border border-emerald-400/35 bg-emerald-950/50 p-5 text-center space-y-2">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-300" />
          <p className="text-sm font-bold text-[#F6F3EB]">Check your inbox</p>
          <p className="text-xs text-[#E9DFC9]/85">
            If an account exists for <strong className="text-[#F6F3EB]">{email}</strong>, a
            password reset link has been sent.
          </p>
        </div>
      ) : isResetView ? (
        <form onSubmit={handleUpdatePassword} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="new-pw" className="text-xs font-semibold text-[#E9DFC9]">
              New Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C69B60]" />
              <input
                id="new-pw"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-[#E9DFC9]/22 bg-[#0B1B16]/65 py-2.5 pl-10 pr-3.5 text-sm text-[#F6F3EB] placeholder:text-[#E9DFC9]/45 focus:border-[#C69B60] focus:outline-none focus:ring-1 focus:ring-[#C69B60]/50 transition"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="confirm-pw" className="text-xs font-semibold text-[#E9DFC9]">
              Confirm New Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C69B60]" />
              <input
                id="confirm-pw"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-xl border border-[#E9DFC9]/22 bg-[#0B1B16]/65 py-2.5 pl-10 pr-3.5 text-sm text-[#F6F3EB] placeholder:text-[#E9DFC9]/45 focus:border-[#C69B60] focus:outline-none focus:ring-1 focus:ring-[#C69B60]/50 transition"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="btn-gold flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold shadow-lg disabled:opacity-55"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Update Password
          </button>
        </form>
      ) : (
        <form onSubmit={handleRequestReset} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="reset-email" className="text-xs font-semibold text-[#E9DFC9]">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C69B60]" />
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#E9DFC9]/22 bg-[#0B1B16]/65 py-2.5 pl-10 pr-3.5 text-sm text-[#F6F3EB] placeholder:text-[#E9DFC9]/45 focus:border-[#C69B60] focus:outline-none focus:ring-1 focus:ring-[#C69B60]/50 transition"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="btn-gold flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold shadow-lg disabled:opacity-55"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Send Reset Link
          </button>
        </form>
      )}

      <div className="border-t border-[#E9DFC9]/15 pt-4 text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E9DFC9] hover:text-[#C69B60] hover:underline transition"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#C69B60]" />
          Back to Sign In
        </Link>
      </div>
    </AuthShell>
  )
}
