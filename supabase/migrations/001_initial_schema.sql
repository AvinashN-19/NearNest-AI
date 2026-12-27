-- =============================================================================
-- NearNest AI — Initial Supabase Schema Migration
-- File: supabase/migrations/001_initial_schema.sql
--
-- How to apply:
--   1. Open your Supabase Dashboard -> SQL Editor -> New Query
--   2. Paste the contents of this file and click "Run"
--   3. Verify under Authentication -> Tables & Policies that RLS is ENABLED
--      on all 4 tables (profiles, search_history, favourite_places, visited_places).
--
-- Security notes:
--   - Uses auth.users(id) UUID as the single user identity everywhere.
--   - Row Level Security (RLS) is enabled on every user-owned table.
--   - Users can ONLY SELECT, INSERT, UPDATE, and DELETE their own rows.
--   - NEVER expose your Supabase service_role/secret key in frontend code.
-- =============================================================================

-- Enable pgcrypto for gen_random_uuid() if not already enabled
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. USER PROFILES
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Securely create a profile row automatically when a new user registers
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), SPLIT_PART(COALESCE(NEW.email, ''), '@', 1)),
    NEW.email
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. SEARCH HISTORY
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.search_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  query_text TEXT NOT NULL,
  search_type TEXT NOT NULL DEFAULT 'city_search',
  city TEXT,
  state TEXT,
  country TEXT,
  lat DOUBLE PRECISION,
  lon DOUBLE PRECISION,
  place_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  searched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_history_user_date
  ON public.search_history(user_id, searched_at DESC);

CREATE INDEX IF NOT EXISTS idx_search_history_user_type
  ON public.search_history(user_id, search_type);

-- -----------------------------------------------------------------------------
-- 3. SAVED / FAVOURITE PLACES
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.favourite_places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT,
  place_group TEXT,
  address TEXT,
  lat DOUBLE PRECISION,
  lon DOUBLE PRECISION,
  website TEXT,
  image_url TEXT,
  description TEXT,
  place_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_favourite_user_place UNIQUE (user_id, place_id)
);

CREATE INDEX IF NOT EXISTS idx_favourite_places_user_saved
  ON public.favourite_places(user_id, saved_at DESC);

-- -----------------------------------------------------------------------------
-- 4. VISITED PLACES (explicitly marked by user — never auto-added from searches)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.visited_places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT,
  place_group TEXT,
  address TEXT,
  lat DOUBLE PRECISION,
  lon DOUBLE PRECISION,
  notes TEXT,
  place_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_visited_user_place UNIQUE (user_id, place_id)
);

CREATE INDEX IF NOT EXISTS idx_visited_places_user_date
  ON public.visited_places(user_id, visited_at DESC);

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favourite_places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visited_places ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
CREATE POLICY "profiles_delete_own"
  ON public.profiles FOR DELETE
  USING (auth.uid() = id);

-- Search history policies
DROP POLICY IF EXISTS "search_history_select_own" ON public.search_history;
CREATE POLICY "search_history_select_own"
  ON public.search_history FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "search_history_insert_own" ON public.search_history;
CREATE POLICY "search_history_insert_own"
  ON public.search_history FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "search_history_update_own" ON public.search_history;
CREATE POLICY "search_history_update_own"
  ON public.search_history FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "search_history_delete_own" ON public.search_history;
CREATE POLICY "search_history_delete_own"
  ON public.search_history FOR DELETE
  USING (auth.uid() = user_id);

-- Favourite places policies
DROP POLICY IF EXISTS "favourite_places_select_own" ON public.favourite_places;
CREATE POLICY "favourite_places_select_own"
  ON public.favourite_places FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "favourite_places_insert_own" ON public.favourite_places;
CREATE POLICY "favourite_places_insert_own"
  ON public.favourite_places FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "favourite_places_update_own" ON public.favourite_places;
CREATE POLICY "favourite_places_update_own"
  ON public.favourite_places FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "favourite_places_delete_own" ON public.favourite_places;
CREATE POLICY "favourite_places_delete_own"
  ON public.favourite_places FOR DELETE
  USING (auth.uid() = user_id);

-- Visited places policies
DROP POLICY IF EXISTS "visited_places_select_own" ON public.visited_places;
CREATE POLICY "visited_places_select_own"
  ON public.visited_places FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "visited_places_insert_own" ON public.visited_places;
CREATE POLICY "visited_places_insert_own"
  ON public.visited_places FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "visited_places_update_own" ON public.visited_places;
CREATE POLICY "visited_places_update_own"
  ON public.visited_places FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "visited_places_delete_own" ON public.visited_places;
CREATE POLICY "visited_places_delete_own"
  ON public.visited_places FOR DELETE
  USING (auth.uid() = user_id);
