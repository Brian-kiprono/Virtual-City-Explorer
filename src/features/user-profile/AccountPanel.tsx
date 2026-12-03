import { Compass, History, LogOut, MapPin, ShieldCheck, Trash2, User, X } from 'lucide-react';
import { useState } from 'react';
import { getCityById } from '../../data/cities';
import {
  isSupabaseConfigured,
  requestPasswordReset,
  signInWithEmail,
  signInWithGoogleOAuth,
  signUpWithEmail,
} from '../../services/supabase/client';
import { useExplorerStore } from '../../stores/useExplorerStore';
import { formatCoord, latLngToLocal } from '../../utils/geo';

export function AccountPanel() {
  const activeDrawer = useExplorerStore((s) => s.activeDrawer);
  const user = useExplorerStore((s) => s.user);
  const savedLocations = useExplorerStore((s) => s.savedLocations);
  const history = useExplorerStore((s) => s.history);

  const setActiveDrawer = useExplorerStore((s) => s.setActiveDrawer);
  const setUser = useExplorerStore((s) => s.setUser);
  const logout = useExplorerStore((s) => s.logout);
  const deleteSavedLocation = useExplorerStore((s) => s.deleteSavedLocation);
  const setCity = useExplorerStore((s) => s.setCity);
  const teleportTo = useExplorerStore((s) => s.teleportTo);

  const [authTab, setAuthTab] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (activeDrawer !== 'account') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusy(true);

    if (authTab === 'login') {
      const res = await signInWithEmail(email, password);
      if (res.error) setErrorMsg(res.error);
      if (res.notice) setNoticeMsg(res.notice);
      if (res.user) setUser(res.user);
    } else if (authTab === 'register') {
      const res = await signUpWithEmail(email, password, displayName);
      if (res.error) setErrorMsg(res.error);
      if (res.notice) setNoticeMsg(res.notice);
      if (res.user) setUser(res.user);
    } else {
      const res = await requestPasswordReset(email);
      if (res.error) setErrorMsg(res.error);
      if (res.notice) setNoticeMsg(res.notice);
    }
    setBusy(false);
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    const res = await signInWithGoogleOAuth();
    if (res.error) setErrorMsg(res.error);
  };

  const jumpToSaved = (cityId: string, lat: number, lng: number) => {
    const targetCity = getCityById(cityId);
    if (useExplorerStore.getState().cityId !== cityId) {
      setCity(cityId);
    }
    const local = latLngToLocal({ lat, lng }, targetCity.origin);
    teleportTo(local.x - 24, 0, local.z + 24);
    setActiveDrawer(null);
  };

  return (
    <aside
      aria-label="Account and Saved Locations"
      className="pointer-events-auto fixed bottom-24 right-4 top-20 z-20 flex w-[min(420px,calc(100vw-2rem))] flex-col rounded-xl border border-white/10 bg-[#090d16]/95 p-5 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Explorer Account</h2>
          <p className="text-xs text-slate-400">
            {isSupabaseConfigured
              ? 'Connected to Supabase PostgreSQL + PostGIS'
              : 'Local Demonstration Mode (Zero-config persistence)'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveDrawer(null)}
          className="rounded-lg border border-white/10 p-2 text-slate-400 hover:text-white"
          aria-label="Close account panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 flex-1 space-y-5 overflow-y-auto pr-1">
        {/* Backend Status Banner */}
        <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-slate-900/70 p-3 text-xs text-slate-300">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          <div>
            <div className="font-medium text-white">
              {isSupabaseConfigured ? 'Supabase Cloud Auth Active' : 'Local Demo Storage Active'}
            </div>
            <p className="mt-0.5 text-slate-400">
              {isSupabaseConfigured
                ? 'Profiles, bookmarks, and PostGIS queries sync directly to your Supabase project.'
                : 'Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in .env to enable cloud sync and Google OAuth.'}
            </p>
          </div>
        </div>

        {/* Auth Form or Signed-In Profile */}
        {!user ? (
          <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4">
            <div className="mb-3 flex gap-1 rounded-lg bg-slate-950 p-1">
              {(['login', 'register', 'reset'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setAuthTab(tab);
                    setErrorMsg(null);
                    setNoticeMsg(null);
                  }}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium capitalize ${
                    authTab === tab ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab === 'login' ? 'Sign In' : tab === 'register' ? 'Sign Up' : 'Reset'}
                </button>
              ))}
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
              {authTab === 'register' && (
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Display Name</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs text-slate-300">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="explorer@example.com"
                  className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              {authTab !== 'reset' && (
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>
              )}

              {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}
              {noticeMsg && <p className="text-xs text-sky-300">{noticeMsg}</p>}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-sky-500 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
              >
                {busy
                  ? 'Please wait...'
                  : authTab === 'login'
                  ? 'Sign In'
                  : authTab === 'register'
                  ? 'Create Explorer Account'
                  : 'Send Reset Link'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              className="mt-2.5 w-full rounded-lg border border-white/15 bg-slate-950 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Continue with Google OAuth
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/75 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-500/20 font-display text-sm font-semibold text-sky-300">
                {user.avatarInitials}
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  <User className="h-3.5 w-3.5 text-sky-400" />
                  {user.displayName}
                </div>
                <div className="text-xs text-slate-400">{user.email}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        )}

        {/* Saved Locations */}
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-sky-400" />
            Saved Locations ({savedLocations.length})
          </h3>
          {savedLocations.length === 0 ? (
            <p className="mt-2 text-xs text-slate-400">
              Select any landmark or building and click “Save Location” to bookmark it here.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {savedLocations.map((loc) => (
                <div
                  key={loc.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/60 p-2.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => jumpToSaved(loc.cityId, loc.coord.lat, loc.coord.lng)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate font-medium text-white">{loc.name}</div>
                    <div className="text-slate-400">
                      {loc.cityId} · <span className="font-mono">{formatCoord(loc.coord)}</span>
                    </div>
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => jumpToSaved(loc.cityId, loc.coord.lat, loc.coord.lng)}
                      className="rounded p-1.5 text-sky-400 hover:bg-slate-800"
                      aria-label={`Fly to ${loc.name}`}
                    >
                      <Compass className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteSavedLocation(loc.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                      aria-label={`Remove ${loc.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Exploration History */}
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <History className="h-3.5 w-3.5 text-amber-400" />
            Exploration History ({history.length})
          </h3>
          {history.length === 0 ? (
            <p className="mt-2 text-xs text-slate-400">Locations you visit appear here automatically.</p>
          ) : (
            <div className="mt-2 space-y-1.5">
              {history.slice(0, 6).map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between rounded-lg border border-white/5 bg-slate-900/40 px-3 py-1.5 text-xs"
                >
                  <span className="truncate text-slate-200">{h.locationName}</span>
                  <span className="ml-2 shrink-0 text-slate-500">{h.cityName}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
