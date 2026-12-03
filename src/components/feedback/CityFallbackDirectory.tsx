import { Compass, DoorOpen, MapPin, Navigation } from 'lucide-react';
import { getCityById } from '../../data/cities';
import { useExplorerStore } from '../../stores/useExplorerStore';
import { formatCoord } from '../../utils/geo';

/**
 * Accessible, non-WebGL conventional exploration directory.
 * Guarantees the app never shows a blank screen if WebGL is unavailable or disabled.
 */
export function CityFallbackDirectory() {
  const cityId = useExplorerStore((s) => s.cityId);
  const selectPoi = useExplorerStore((s) => s.selectPoi);
  const setActiveDrawer = useExplorerStore((s) => s.setActiveDrawer);
  const setPrefer2DFallback = useExplorerStore((s) => s.setPrefer2DFallback);

  const city = getCityById(cityId);

  return (
    <div className="h-full w-full overflow-y-auto bg-[#090d16] px-6 pb-28 pt-24 text-slate-100">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-xs font-medium text-sky-400">
              {city.country} · {city.region}
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold text-white">
              {city.name} Architectural & POI Directory
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">{city.description}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveDrawer('map')}
              className="flex items-center gap-2 rounded-lg border border-white/15 bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              <Compass className="h-4 w-4 text-sky-400" />
              Open MapLibre View
            </button>
            <button
              type="button"
              onClick={() => setPrefer2DFallback(false)}
              className="flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400"
            >
              <Navigation className="h-4 w-4" />
              Return to 3D World
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {city.pois.map((poi) => (
            <article
              key={poi.id}
              className="flex flex-col justify-between rounded-xl border border-white/10 bg-slate-900/75 p-5 transition-colors hover:border-sky-400/40"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="capitalize">{poi.category}</span>
                  <span className="font-mono">{formatCoord(poi.coord)}</span>
                </div>
                <h2 className="mt-2 font-display text-lg font-semibold text-white">{poi.name}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{poi.summary}</p>
                <p className="mt-2 text-xs text-slate-400">{poi.address}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={() => selectPoi(poi, false)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Inspect Details
                </button>
                {poi.hasInterior && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-400">
                    <DoorOpen className="h-3.5 w-3.5" />
                    Interior Ready
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
