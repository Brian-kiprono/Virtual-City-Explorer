import { Cpu, Eye, EyeOff, Layers, Sliders, Volume2, X } from 'lucide-react';
import { ambientAudio } from '../../services/audio/ambientAudio';
import { isSupabaseConfigured } from '../../services/supabase/client';
import { useExplorerStore } from '../../stores/useExplorerStore';
import type { PerformanceProfile, PoiCategory } from '../../types/city';
import { detectWebGLCapabilities } from '../../utils/webgl';

const ALL_CATEGORIES: Array<{ id: PoiCategory; label: string }> = [
  { id: 'landmark', label: 'Landmarks' },
  { id: 'museum', label: 'Museums' },
  { id: 'historic', label: 'Historic Sites' },
  { id: 'park', label: 'Parks & Plazas' },
  { id: 'restaurant', label: 'Dining' },
  { id: 'hotel', label: 'Hotels' },
  { id: 'transit', label: 'Transit Hubs' },
  { id: 'civic', label: 'Civic Buildings' },
];

export function SettingsPanel() {
  const activeDrawer = useExplorerStore((s) => s.activeDrawer);
  const performanceProfile = useExplorerStore((s) => s.performanceProfile);
  const trafficDensity = useExplorerStore((s) => s.trafficDensity);
  const pedestrianDensity = useExplorerStore((s) => s.pedestrianDensity);
  const enableWeatherEffects = useExplorerStore((s) => s.enableWeatherEffects);
  const hiddenPoiCategories = useExplorerStore((s) => s.hiddenPoiCategories);
  const audioVolume = useExplorerStore((s) => s.audioVolume);
  const prefer2DFallback = useExplorerStore((s) => s.prefer2DFallback);

  const setActiveDrawer = useExplorerStore((s) => s.setActiveDrawer);
  const setPerformanceProfile = useExplorerStore((s) => s.setPerformanceProfile);
  const setTrafficDensity = useExplorerStore((s) => s.setTrafficDensity);
  const setPedestrianDensity = useExplorerStore((s) => s.setPedestrianDensity);
  const setEnableWeatherEffects = useExplorerStore((s) => s.setEnableWeatherEffects);
  const togglePoiCategoryVisibility = useExplorerStore((s) => s.togglePoiCategoryVisibility);
  const setAudioState = useExplorerStore((s) => s.setAudioState);
  const setPrefer2DFallback = useExplorerStore((s) => s.setPrefer2DFallback);

  if (activeDrawer !== 'settings') return null;

  const caps = detectWebGLCapabilities();

  const profiles: Array<{ id: PerformanceProfile; label: string; desc: string }> = [
    { id: 'high', label: 'High Quality', desc: '2048px shadows, full chunk radius, max traffic' },
    { id: 'balanced', label: 'Balanced', desc: '1024px shadows, adaptive DPR, smooth 60 FPS target' },
    { id: 'performance', label: 'Performance', desc: 'Lightweight rendering for mobile & integrated GPUs' },
  ];

  return (
    <aside
      aria-label="Engine Settings and Diagnostics"
      className="pointer-events-auto fixed bottom-24 right-4 top-20 z-20 flex w-[min(420px,calc(100vw-2rem))] flex-col rounded-xl border border-white/10 bg-[#090d16]/95 p-5 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Engine & Display Settings</h2>
          <p className="text-xs text-slate-400">Adaptive rendering, density, filters & diagnostics</p>
        </div>
        <button
          type="button"
          onClick={() => setActiveDrawer(null)}
          className="rounded-lg border border-white/10 p-2 text-slate-400 hover:text-white"
          aria-label="Close settings"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 flex-1 space-y-5 overflow-y-auto pr-1">
        {/* Rendering Quality Profile */}
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Cpu className="h-3.5 w-3.5 text-sky-400" />
            Graphics Quality Profile
          </h3>
          <div className="mt-2 space-y-2">
            {profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPerformanceProfile(p.id)}
                className={`w-full rounded-lg border p-3 text-left transition-colors ${
                  performanceProfile === p.id
                    ? 'border-sky-400/50 bg-sky-500/10'
                    : 'border-white/10 bg-slate-900/60 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">{p.label}</span>
                  {caps.recommendedProfile === p.id && (
                    <span className="text-[11px] text-sky-400">Recommended</span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">{p.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Simulation Density & Effects */}
        <div className="space-y-3 rounded-xl border border-white/10 bg-slate-900/60 p-3.5">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Sliders className="h-3.5 w-3.5 text-sky-400" />
            Simulation & Audio
          </h3>

          <div>
            <div className="flex justify-between text-xs text-slate-300">
              <span>Traffic Density</span>
              <span className="font-mono tabular-nums">{Math.round(trafficDensity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={trafficDensity}
              onChange={(e) => setTrafficDensity(Number(e.target.value))}
              className="mt-1 w-full accent-sky-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-300">
              <span>Pedestrian Density</span>
              <span className="font-mono tabular-nums">{Math.round(pedestrianDensity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={pedestrianDensity}
              onChange={(e) => setPedestrianDensity(Number(e.target.value))}
              className="mt-1 w-full accent-sky-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-300">
              <span className="inline-flex items-center gap-1">
                <Volume2 className="h-3.5 w-3.5" /> Ambient Audio Volume
              </span>
              <span className="font-mono tabular-nums">{Math.round(audioVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audioVolume}
              onChange={(e) => {
                const v = Number(e.target.value);
                ambientAudio.setVolume(v);
                setAudioState(ambientAudio.isEnabled(), v);
              }}
              className="mt-1 w-full accent-sky-400"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between pt-1 text-xs text-slate-200">
            <span>Enable Rain Particle Effects</span>
            <input
              type="checkbox"
              checked={enableWeatherEffects}
              onChange={(e) => setEnableWeatherEffects(e.target.checked)}
              className="h-4 w-4 accent-sky-400"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between pt-1 text-xs text-slate-200">
            <span>Accessible 2D GIS Directory Mode</span>
            <input
              type="checkbox"
              checked={prefer2DFallback}
              onChange={(e) => setPrefer2DFallback(e.target.checked)}
              className="h-4 w-4 accent-sky-400"
            />
          </label>
        </div>

        {/* POI Category Visibility */}
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Layers className="h-3.5 w-3.5 text-sky-400" />
            Point of Interest Categories
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {ALL_CATEGORIES.map((cat) => {
              const hidden = hiddenPoiCategories.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => togglePoiCategoryVisibility(cat.id)}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                    hidden
                      ? 'border-white/5 bg-slate-900/30 text-slate-500'
                      : 'border-white/10 bg-slate-900 text-slate-200'
                  }`}
                >
                  <span>{cat.label}</span>
                  {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5 text-sky-400" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Integrations Summary */}
        <div className="rounded-xl border border-white/10 bg-slate-900/50 p-3 text-[11px] text-slate-400">
          <div className="font-semibold text-slate-200">Environment & Integration Status</div>
          <div className="mt-1.5 space-y-1">
            <div>WebGL GPU: {caps.rendererString}</div>
            <div>Supabase Backend: {isSupabaseConfigured ? 'Configured' : 'Local Demo Fallback'}</div>
            <div>MapLibre Basemap: OpenStreetMap / CARTO (No Key Required)</div>
            <div>Routing & Geocoding: OSRM + Nominatim (Fallback Ready)</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
