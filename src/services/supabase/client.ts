import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ExplorationHistoryEntry, SavedLocation, UserProfile } from '../../types/city';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('https://') &&
    supabaseAnonKey.length > 20,
);

let clientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) return null;
  if (!clientInstance) {
    clientInstance = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return clientInstance;
}

const DEMO_STORAGE_KEYS = {
  USER: 'vce_demo_user_v1',
  FAVORITE_CITIES: 'vce_demo_fav_cities_v1',
  SAVED_LOCATIONS: 'vce_demo_saved_locations_v1',
  HISTORY: 'vce_demo_history_v1',
};

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export interface AuthResult {
  user: UserProfile | null;
  error: string | null;
  notice?: string;
}

export async function getCurrentSessionUser(): Promise<UserProfile | null> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      const email = data.user.email || 'explorer@virtualcity.app';
      const displayName =
        (data.user.user_metadata?.display_name as string) || email.split('@')[0];
      return {
        id: data.user.id,
        email,
        displayName,
        role: 'explorer',
        avatarInitials: displayName.slice(0, 2).toUpperCase(),
        createdAt: data.user.created_at,
        mode: 'supabase',
      };
    }
    return null;
  }

  return readLocalJson<UserProfile | null>(DEMO_STORAGE_KEYS.USER, null);
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { user: null, error: 'Please enter a valid email address.' };
  }
  if (!password || password.length < 6) {
    return { user: null, error: 'Password must be at least 6 characters.' };
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error || !data.user) {
      return { user: null, error: error?.message || 'Sign-in failed.' };
    }
    const displayName =
      (data.user.user_metadata?.display_name as string) || cleanEmail.split('@')[0];
    return {
      user: {
        id: data.user.id,
        email: cleanEmail,
        displayName,
        role: 'explorer',
        avatarInitials: displayName.slice(0, 2).toUpperCase(),
        createdAt: data.user.created_at,
        mode: 'supabase',
      },
      error: null,
    };
  }

  // Local demonstration mode profile
  const displayName = cleanEmail.split('@')[0];
  const demoUser: UserProfile = {
    id: `demo-${cleanEmail}`,
    email: cleanEmail,
    displayName,
    role: 'explorer',
    avatarInitials: displayName.slice(0, 2).toUpperCase(),
    createdAt: new Date().toISOString(),
    mode: 'local_demo',
  };
  writeLocalJson(DEMO_STORAGE_KEYS.USER, demoUser);
  return {
    user: demoUser,
    error: null,
    notice: 'Signed in via Local Demonstration Mode (configure Supabase env vars for cloud sync).',
  };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string,
): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = displayName.trim() || cleanEmail.split('@')[0];
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { user: null, error: 'Please enter a valid email address.' };
  }
  if (!password || password.length < 6) {
    return { user: null, error: 'Password must be at least 6 characters.' };
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: { data: { display_name: cleanName } },
    });
    if (error) {
      return { user: null, error: error.message };
    }
    if (!data.user) {
      return {
        user: null,
        error: null,
        notice: 'Check your email inbox to confirm your registration.',
      };
    }
    return {
      user: {
        id: data.user.id,
        email: cleanEmail,
        displayName: cleanName,
        role: 'explorer',
        avatarInitials: cleanName.slice(0, 2).toUpperCase(),
        createdAt: data.user.created_at,
        mode: 'supabase',
      },
      error: null,
    };
  }

  const demoUser: UserProfile = {
    id: `demo-${Date.now()}`,
    email: cleanEmail,
    displayName: cleanName,
    role: 'explorer',
    avatarInitials: cleanName.slice(0, 2).toUpperCase(),
    createdAt: new Date().toISOString(),
    mode: 'local_demo',
  };
  writeLocalJson(DEMO_STORAGE_KEYS.USER, demoUser);
  return {
    user: demoUser,
    error: null,
    notice: 'Demo explorer account created locally.',
  };
}

export async function signInWithGoogleOAuth(): Promise<{ error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      error:
        'Google OAuth requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY with Google provider enabled in Supabase Dashboard.',
    };
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  return { error: error?.message ?? null };
}

export async function requestPasswordReset(email: string): Promise<{ error: string | null; notice?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes('@')) {
    return { error: 'Enter a valid email address.' };
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      error: null,
      notice:
        'Local Demo Mode: Password reset emails require a configured Supabase project.',
    };
  }
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: window.location.origin,
  });
  return {
    error: error?.message ?? null,
    notice: error ? undefined : 'Password reset link sent to your email.',
  };
}

export async function signOutUser(): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(DEMO_STORAGE_KEYS.USER);
  }
}

export async function fetchSavedLocations(userId?: string): Promise<SavedLocation[]> {
  const supabase = getSupabaseClient();
  if (supabase && userId) {
    const { data, error } = await supabase
      .from('saved_locations')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (!error && data) {
      return data.map((row) => ({
        id: String(row.id),
        cityId: String(row.city_id),
        poiId: row.poi_id ? String(row.poi_id) : undefined,
        name: String(row.name),
        category: String(row.category || 'landmark'),
        coord: { lat: Number(row.lat), lng: Number(row.lng) },
        notes: row.notes ? String(row.notes) : undefined,
        savedAt: String(row.created_at),
      }));
    }
  }
  return readLocalJson<SavedLocation[]>(DEMO_STORAGE_KEYS.SAVED_LOCATIONS, []);
}

export async function persistSavedLocation(
  location: Omit<SavedLocation, 'id' | 'savedAt'>,
  userId?: string,
): Promise<SavedLocation> {
  const supabase = getSupabaseClient();
  if (supabase && userId) {
    const { data, error } = await supabase
      .from('saved_locations')
      .insert({
        user_id: userId,
        city_id: location.cityId,
        poi_id: location.poiId ?? null,
        name: location.name,
        category: location.category,
        lat: location.coord.lat,
        lng: location.coord.lng,
        notes: location.notes ?? null,
      })
      .select()
      .single();

    if (!error && data) {
      return {
        id: String(data.id),
        cityId: String(data.city_id),
        poiId: data.poi_id ? String(data.poi_id) : undefined,
        name: String(data.name),
        category: String(data.category),
        coord: { lat: Number(data.lat), lng: Number(data.lng) },
        notes: data.notes ? String(data.notes) : undefined,
        savedAt: String(data.created_at),
      };
    }
  }

  const existing = readLocalJson<SavedLocation[]>(DEMO_STORAGE_KEYS.SAVED_LOCATIONS, []);
  const item: SavedLocation = {
    ...location,
    id: `loc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
  };
  const updated = [item, ...existing.filter((x) => x.name !== location.name || x.cityId !== location.cityId)];
  writeLocalJson(DEMO_STORAGE_KEYS.SAVED_LOCATIONS, updated);
  return item;
}

export async function removeSavedLocation(id: string, userId?: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase && userId) {
    await supabase.from('saved_locations').delete().eq('id', id).eq('user_id', userId);
    return;
  }
  const existing = readLocalJson<SavedLocation[]>(DEMO_STORAGE_KEYS.SAVED_LOCATIONS, []);
  writeLocalJson(
    DEMO_STORAGE_KEYS.SAVED_LOCATIONS,
    existing.filter((item) => item.id !== id),
  );
}

export async function fetchFavoriteCities(userId?: string): Promise<string[]> {
  const supabase = getSupabaseClient();
  if (supabase && userId) {
    const { data, error } = await supabase
      .from('favorite_cities')
      .select('city_id')
      .eq('user_id', userId);
    if (!error && data) {
      return data.map((r) => String(r.city_id));
    }
  }
  return readLocalJson<string[]>(DEMO_STORAGE_KEYS.FAVORITE_CITIES, ['san-francisco']);
}

export async function toggleFavoriteCityStorage(cityId: string, userId?: string): Promise<string[]> {
  const current = await fetchFavoriteCities(userId);
  const exists = current.includes(cityId);
  const next = exists ? current.filter((c) => c !== cityId) : [...current, cityId];

  const supabase = getSupabaseClient();
  if (supabase && userId) {
    if (exists) {
      await supabase.from('favorite_cities').delete().eq('user_id', userId).eq('city_id', cityId);
    } else {
      await supabase.from('favorite_cities').insert({ user_id: userId, city_id: cityId });
    }
    return next;
  }

  writeLocalJson(DEMO_STORAGE_KEYS.FAVORITE_CITIES, next);
  return next;
}

export function recordExplorationHistory(entry: Omit<ExplorationHistoryEntry, 'id' | 'visitedAt'>): ExplorationHistoryEntry[] {
  const current = readLocalJson<ExplorationHistoryEntry[]>(DEMO_STORAGE_KEYS.HISTORY, []);
  const item: ExplorationHistoryEntry = {
    ...entry,
    id: `hist-${Date.now()}`,
    visitedAt: new Date().toISOString(),
  };
  const next = [item, ...current.filter((h) => h.locationName !== entry.locationName)].slice(0, 25);
  writeLocalJson(DEMO_STORAGE_KEYS.HISTORY, next);
  return next;
}

export function getExplorationHistory(): ExplorationHistoryEntry[] {
  return readLocalJson<ExplorationHistoryEntry[]>(DEMO_STORAGE_KEYS.HISTORY, []);
}
