import { supabase, isSupabaseConfigured } from '../lib/supabase'

function ensureClient(userId) {
  return Boolean(isSupabaseConfigured && supabase && userId)
}

// ===== Profiles =====

export async function fetchUserProfile(userId) {
  if (!ensureClient(userId)) return null
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, avatar_url, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function upsertUserProfile(userId, { fullName, email }) {
  if (!ensureClient(userId)) return null
  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: userId,
        full_name: String(fullName || '').trim(),
        ...(email ? { email } : {}),
      },
      { onConflict: 'id' }
    )
    .select()
    .single()
  if (error) throw error
  return data
}

// ===== Search History =====

export async function recordSearchHistory(
  userId,
  { queryText, searchType = 'city_search', city = null, state = null, country = null, lat = null, lon = null, placeMeta = {} }
) {
  if (!ensureClient(userId) || !queryText) return null
  const { data, error } = await supabase
    .from('search_history')
    .insert({
      user_id: userId,
      query_text: String(queryText).trim().slice(0, 200),
      search_type: String(searchType || 'city_search').slice(0, 50),
      city: city || null,
      state: state || null,
      country: country || null,
      lat: Number.isFinite(Number(lat)) ? Number(lat) : null,
      lon: Number.isFinite(Number(lon)) ? Number(lon) : null,
      place_meta: placeMeta && typeof placeMeta === 'object' ? placeMeta : {},
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function fetchSearchHistory(userId, limit = 100) {
  if (!ensureClient(userId)) return []
  const { data, error } = await supabase
    .from('search_history')
    .select('*')
    .eq('user_id', userId)
    .order('searched_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return Array.isArray(data) ? data : []
}

export async function deleteSearchHistoryItem(userId, id) {
  if (!ensureClient(userId) || !id) return
  const { error } = await supabase
    .from('search_history')
    .delete()
    .eq('user_id', userId)
    .eq('id', id)
  if (error) throw error
}

export async function clearSearchHistory(userId) {
  if (!ensureClient(userId)) return
  const { error } = await supabase
    .from('search_history')
    .delete()
    .eq('user_id', userId)
  if (error) throw error
}

// ===== Saved / Favourite Places =====

function rowToPlace(row, timestampField = 'saved_at') {
  const base = row?.place_data && typeof row.place_data === 'object' ? row.place_data : {}
  return {
    ...base,
    id: row.place_id,
    name: row.name || base.name,
    category: row.category || base.category || 'attraction',
    group: row.place_group || base.group || 'places',
    address: row.address ?? base.address ?? null,
    lat: row.lat ?? base.lat ?? null,
    lon: row.lon ?? base.lon ?? null,
    website: row.website ?? base.website ?? null,
    imageUrl: row.image_url ?? base.imageUrl ?? null,
    description: row.description ?? base.description ?? null,
    notes: row.notes ?? base.notes ?? null,
    savedAt: row[timestampField] ? new Date(row[timestampField]).getTime() : Date.now(),
    visitedAt: row.visited_at ? new Date(row.visited_at).getTime() : undefined,
  }
}

export async function fetchCloudFavourites(userId) {
  if (!ensureClient(userId)) return []
  const { data, error } = await supabase
    .from('favourite_places')
    .select('*')
    .eq('user_id', userId)
    .order('saved_at', { ascending: false })
  if (error) throw error
  return (Array.isArray(data) ? data : []).map((row) => rowToPlace(row, 'saved_at'))
}

export async function upsertCloudFavourite(userId, place) {
  if (!ensureClient(userId) || !place?.id || !place?.name) return null
  const { data, error } = await supabase
    .from('favourite_places')
    .upsert(
      {
        user_id: userId,
        place_id: String(place.id),
        name: String(place.name),
        category: place.category || null,
        place_group: place.group || null,
        address: place.address || null,
        lat: Number.isFinite(Number(place.lat)) ? Number(place.lat) : null,
        lon: Number.isFinite(Number(place.lon)) ? Number(place.lon) : null,
        website: place.website || null,
        image_url: place.imageUrl || null,
        description: place.description || null,
        place_data: place,
      },
      { onConflict: 'user_id,place_id' }
    )
    .select()
    .single()
  if (error) throw error
  return data
}

export async function removeCloudFavourite(userId, placeId) {
  if (!ensureClient(userId) || !placeId) return
  const { error } = await supabase
    .from('favourite_places')
    .delete()
    .eq('user_id', userId)
    .eq('place_id', String(placeId))
  if (error) throw error
}

export async function clearCloudFavourites(userId) {
  if (!ensureClient(userId)) return
  const { error } = await supabase
    .from('favourite_places')
    .delete()
    .eq('user_id', userId)
  if (error) throw error
}

// ===== Visited Places (strictly explicit user action — never auto-added from searches) =====

export async function fetchVisitedPlaces(userId) {
  if (!ensureClient(userId)) return []
  const { data, error } = await supabase
    .from('visited_places')
    .select('*')
    .eq('user_id', userId)
    .order('visited_at', { ascending: false })
  if (error) throw error
  return (Array.isArray(data) ? data : []).map((row) => rowToPlace(row, 'visited_at'))
}

export async function upsertVisitedPlace(userId, place, notes = null) {
  if (!ensureClient(userId) || !place?.id || !place?.name) return null
  const { data, error } = await supabase
    .from('visited_places')
    .upsert(
      {
        user_id: userId,
        place_id: String(place.id),
        name: String(place.name),
        category: place.category || null,
        place_group: place.group || null,
        address: place.address || null,
        lat: Number.isFinite(Number(place.lat)) ? Number(place.lat) : null,
        lon: Number.isFinite(Number(place.lon)) ? Number(place.lon) : null,
        notes: notes || null,
        place_data: place,
        visited_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,place_id' }
    )
    .select()
    .single()
  if (error) throw error
  return data
}

export async function removeVisitedPlace(userId, placeId) {
  if (!ensureClient(userId) || !placeId) return
  const { error } = await supabase
    .from('visited_places')
    .delete()
    .eq('user_id', userId)
    .eq('place_id', String(placeId))
  if (error) throw error
}
