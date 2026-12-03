import { ArrowRight, DoorOpen, Heart, MapPin, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getAllCities } from '../../data/cities';
import { ambientAudio } from '../../services/audio/ambientAudio';
import { useExplorerStore } from '../../stores/useExplorerStore';
import type { CityDefinition } from '../../types/city';
import { formatCoord } from '../../utils/geo';

function CitySkylineIllustration({ city }: { city: CityDefinition }) {
  return (
    <svg
      viewBox="0 0 360 120"
      className="h-28 w-full rounded-lg border border-white/10 bg-slate-950"
      aria-label={`${city.name} architectural silhouette`}
    >
      <defs>
        <linearGradient id={`sky-${city.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={city.themePalette.primary} stopOpacity="0.28" />
          <stop offset="100%" stopColor="#090d16" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <rect width="360" height="120" fill={`url(#sky-${city.id})`} />
      {city.id === 'san-francisco' && (
        <g fill="#cbd5e1" fillOpacity="0.82">
          <rect x="26" y="65" width="22" height="55" />
          <rect x="54" y="42" width="26" height="78" />
          <polygon points="108,18 123,120 93,120" fill="#f8fafc" />
          <rect x="134" y="48" width="28" height="72" />
          <path d="M175,120 L175,14 L189,14 L193,120 Z" fill="#e2e8f0" />
          <rect x="206" y="62" width="38" height="58" />
          <rect x="260" y="76" width="66" height="44" fill="#d6cebf" />
          <rect x="287" y="42" width="12" height="36" fill="#e2dacb" />
        </g>
      )}
      {city.id === 'paris' && (
        <g fill="#e5dccb" fillOpacity="0.84">
          <rect x="20" y="64" width="68" height="56" />
          <rect x="98" y="64" width="54" height="56" />
          <polygon points="180,58 214,120 146,120" fill="#7dd3fc" fillOpacity="0.65" />
          <rect x="228" y="48" width="14" height="72" />
          <rect x="250" y="48" width="14" height="72" />
          <rect x="228" y="72" width="36" height="48" />
          <rect x="278" y="62" width="60" height="58" />
        </g>
      )}
      {city.id === 'kyoto' && (
        <g fill="#d6c2a8" fillOpacity="0.82">
          <path d="M0,120 Q90,72 190,94 T360,82 L360,120 Z" fill="#1e293b" />
          <rect x="44" y="88" width="52" height="32" fill="#5c3a21" />
          <rect x="108" y="84" width="44" height="36" fill="#4a3423" />
          <rect x="182" y="34" width="24" height="86" fill="#5c3a21" />
          <polygon points="194,24 216,38 172,38" fill="#334155" />
          <polygon points="194,40 218,54 170,54" fill="#334155" />
          <polygon points="194,56 220,70 168,70" fill="#334155" />
          <rect x="236" y="78" width="84" height="42" fill="#9e3b2e" />
        </g>
      )}
      <rect x="0" y="114" width="360" height="6" fill={city.themePalette.primary} fillOpacity="0.35" />
    </svg>
  );
}

export function CityDiscoveryPanel() {
  const activeDrawer = useExplorerStore((s) => s.activeDrawer);
  const activeCityId = useExplorerStore((s) => s.cityId);
  const favoriteCityIds = useExplorerStore((s) => s.favoriteCityIds);
  const setCity = useExplorerStore((s) => s.setCity);
  const toggleFavoriteCity = useExplorerStore((s) => s.toggleFavoriteCity);
  const setActiveDrawer = useExplorerStore((s) => s.setActiveDrawer);

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'favorites'>('all');

  const cities = useMemo(() => {
    const all = getAllCities();
    return all.filter((c) => {
      if (filterMode === 'favorites' && !favoriteCityIds.includes(c.id)) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
      );
    });
  }, [query, filterMode, favoriteCityIds]);

  if (activeDrawer !== 'cities') return null;

  return (
    <aside
      aria-label="City Discovery"
      className="pointer-events-auto fixed bottom-24 left-4 top-20 z-20 flex w-[min(440px,calc(100vw-2rem))] flex-col rounded-xl border border-white/10 bg-[#090d16]/95 p-5 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Explore Cities</h2>
          <p className="text-xs text-slate-400">
            Geographically anchored 3D urban twins ready to explore
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveDrawer(null)}
          className="rounded-lg border border-white/10 p-2 text-slate-400 hover:text-white"
          aria-label="Close cities panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Search & Filter Controls */}
      <div className="mt-4 flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by city, country, or district..."
            className="w-full rounded-lg border border-white/10 bg-slate-900 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
              filterMode === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All Cities ({getAllCities().length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('favorites')}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
              filterMode === 'favorites' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Favorites ({favoriteCityIds.length})
          </button>
        </div>
      </div>

      {/* City Cards */}
      <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
        {cities.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No cities match your filter.
          </p>
        ) : (
          cities.map((city) => {
            const isCurrent = city.id === activeCityId;
            const isFav = favoriteCityIds.includes(city.id);
            const interiorCount = Object.keys(city.interiors).length;

            return (
              <div
                key={city.id}
                className={`rounded-xl border p-4 transition-colors ${
                  isCurrent
                    ? 'border-sky-400/50 bg-slate-900/90'
                    : 'border-white/10 bg-slate-900/55 hover:border-white/20'
                }`}
              >
                <CitySkylineIllustration city={city} />

                <div className="mt-3 flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-400">
                      {city.country} · <span className="font-mono">{formatCoord(city.origin)}</span>
                    </div>
                    <h3 className="mt-0.5 font-display text-lg font-semibold text-white">
                      {city.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleFavoriteCity(city.id)}
                    aria-label={isFav ? `Remove ${city.name} from favorites` : `Favorite ${city.name}`}
                    className={`rounded-lg border p-2 transition-colors ${
                      isFav
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-400'
                        : 'border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Heart className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{city.description}</p>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-sky-400" />
                    {city.pois.length} Landmarks & POIs
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <DoorOpen className="h-3.5 w-3.5 text-amber-400" />
                    {interiorCount} Explorable {interiorCount === 1 ? 'Interior' : 'Interiors'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    ambientAudio.playUiClick();
                    setCity(city.id);
                  }}
                  className={`mt-4 flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-slate-800 text-sky-300 hover:bg-slate-700'
                      : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                  }`}
                >
                  {isCurrent ? 'Currently Exploring' : `Enter ${city.name}`}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
