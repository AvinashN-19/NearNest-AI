import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { fetchUserProfile, upsertUserProfile } from '../services/userDataService'

const AuthContext = createContext(null)

function getRedirectUrl(hashPath) {
  if (typeof window === 'undefined') return undefined
  return `${window.location.origin}/#${hashPath}`
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [isRecoveryMode, setIsRecoveryMode] = useState(false)

  const loadProfile = useCallback(async (authUser) => {
    if (!authUser || !isSupabaseConfigured) {
      setProfile(null)
      return
    }
    try {
      const p = await fetchUserProfile(authUser.id)
      if (p) {
        setProfile(p)
      } else {
        setProfile({
          id: authUser.id,
          full_name: authUser.user_metadata?.full_name || '',
          email: authUser.email || '',
        })
      }
    } catch {
      // Fallback to auth metadata if SQL migration hasn't been applied yet
      setProfile({
        id: authUser.id,
        full_name: authUser.user_metadata?.full_name || '',
        email: authUser.email || '',
      })
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false)
      return
    }

    let active = true

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return
        const nextSession = data?.session || null
        setSession(nextSession)
        setUser(nextSession?.user || null)
        if (nextSession?.user) {
          loadProfile(nextSession.user)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setUser(nextSession?.user || null)
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true)
      } else if (event === 'SIGNED_OUT') {
        setIsRecoveryMode(false)
        setProfile(null)
      }
      if (nextSession?.user) {
        loadProfile(nextSession.user)
      }
      setLoading(false)
    })

    return () => {
      active = false
      listener?.subscription?.unsubscribe()
    }
  }, [loadProfile])

  const ensureConfigured = () => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env.local file (or Vercel Environment Variables).'
      )
    }
  }

  const signUp = useCallback(async ({ fullName, email, password }) => {
    ensureConfigured()
    const cleanName = String(fullName || '').trim()
    const cleanEmail = String(email || '').trim().toLowerCase()

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { full_name: cleanName },
        emailRedirectTo: getRedirectUrl('/login'),
      },
    })
    if (error) throw error

    const needsVerification = Boolean(data?.user && !data?.session)
    return {
      user: data?.user || null,
      session: data?.session || null,
      needsVerification,
    }
  }, [])

  const signIn = useCallback(async ({ email, password }) => {
    ensureConfigured()
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(email || '').trim().toLowerCase(),
      password,
    })
    if (error) throw error
    return data
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setSession(null)
    setUser(null)
    setProfile(null)
    setIsRecoveryMode(false)
  }, [])

  const resetPassword = useCallback(async (email) => {
    ensureConfigured()
    const { error } = await supabase.auth.resetPasswordForEmail(
      String(email || '').trim().toLowerCase(),
      {
        redirectTo: getRedirectUrl('/reset-password'),
      }
    )
    if (error) throw error
  }, [])

  const updatePassword = useCallback(async (newPassword) => {
    ensureConfigured()
    const { data, error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw error
    setIsRecoveryMode(false)
    return data
  }, [])

  const updateProfile = useCallback(
    async ({ fullName }) => {
      ensureConfigured()
      if (!user) throw new Error('You must be signed in to update your profile.')
      const updated = await upsertUserProfile(user.id, {
        fullName,
        email: user.email,
      })
      if (updated) setProfile(updated)
      await supabase.auth.updateUser({ data: { full_name: String(fullName || '').trim() } }).catch(() => {})
      return updated
    },
    [user]
  )

  const refreshProfile = useCallback(() => loadProfile(user), [loadProfile, user])

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        isConfigured: isSupabaseConfigured,
        isAuthenticated: Boolean(user),
        isRecoveryMode,
        signUp,
        signIn,
        signOut,
        resetPassword,
        updatePassword,
        updateProfile,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
