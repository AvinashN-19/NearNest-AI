import { createClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

const PLACEHOLDER_URL = /your-project-ref/i
const PLACEHOLDER_KEY = /your_supabase/i

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('https://') &&
    !PLACEHOLDER_URL.test(supabaseUrl) &&
    !PLACEHOLDER_KEY.test(supabaseAnonKey)
)

/**
 * Official Supabase browser client using the public anon / publishable key ONLY.
 * NEVER pass a service_role / secret key into frontend code.
 * Returns null when env vars are not yet configured so guest browsing still works.
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null
