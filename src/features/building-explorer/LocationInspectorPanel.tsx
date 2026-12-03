import { Bookmark, BookmarkCheck, Compass, DoorOpen, Navigation, X } from 'lucide-react';
import { useState } from 'react';
import { getCityById } from '../../data/cities';
import { computeRoute } from '../../services/api/osmService';
import { ambientAudio } from '../../services/audio/ambientAudio';
import { playerTelemetry, useExplorerStore } from '../../stores/useExplorerStore';
import { formatCoord, formatDistance, formatDuration, localToLatLng } from '../../utils/geo';

export function LocationInspectorPanel() {
  const activeDrawer = useExplorerStore((s) => s.activeDrawer);
  const cityId = useExplorerStore((s) => s.cityId);
  const selectedBuilding = useExplorerStore((s) => s.selectedBuilding);
  const selectedPoi = useExplorerStore((s) => s.selectedPoi);
  const savedLocations = useExplorerStore((s) => s.savedLocations);
  const navigationMode = useExplorerStore((s) => s.navigationMode);
  const activeRoute = useExplorerStore((s) => s.activeRoute);

  const setActiveDrawer = useExplorerStore((s) => s.setActiveDrawer);
  const selectPoi = useExplorerStore((s) => s.selectPoi);
  const enterInterior = useExplorerStore((s) => s.enterInterior);
  const teleportTo = useExplorerStore((s) => s.teleportTo);
  const setActiveRoute = useExplorerStore((s) => s.setActiveRoute);
  const saveLocation = useExplorerStore((s) => s.saveLocation);

  const [routingBusy, setRoutingBusy] = useState(false);

  if (activeDrawer !== 'inspector' || (!selectedBuilding && !selectedPoi)) return null;

  const city = getCityById(cityId);
  const title = selectedPoi?.name || selectedBuilding?.name || 'Urban Structure';
  const category = selectedPoi?.category || selectedBuilding?.category || 'building';
  const coord = selectedPoi?.coord || selectedBuilding!.center;
  const description = selectedPoi?.details || selectedBuilding?.description || '';
  const interiorId = selectedPoi?.interiorId || selectedBuilding?.interiorId;
  const hasInterior = Boolean(interiorId && city.interiors[interiorId]);
  const isSaved = savedLocations.some((s) => s.name === title && s.cityId === city.id);

  const isVerifiedReal =
    selectedPoi?.dataOrigin === 'verified_real_world' ||
    selectedBuilding?.dataOrigin === 'verified_gis';

  const handleFlyTo = () => {
    ambientAudio.playUiClick();
    const x = selectedPoi?.localX ?? selectedBuilding!.localX;
    const z = selectedPoi?.localZ ?? selectedBuilding!.localZ;
    teleportTo(x - 32, 0, z + 32, -0.78);
  };

  const handleRouteHere = async () => {
    setRoutingBusy(true);
    const origin = localToLatLng(playerTelemetry.x, playerTelemetry.z, city.origin);
    const route = await computeRoute(origin, coord, title, navigationMode, city);
    setActiveRoute(route);
    setRoutingBusy(false);
  };

  const handleSave = async () => {
    ambientAudio.playUiClick();
    await saveLocation({
      name: title,
      category,
      coord,
      poiId: selectedPoi?.id,
      notes: selectedPoi?.summary || selectedBuilding?.description,
    });
  };

  const relatedPois = (selectedPoi?.relatedIds || [])
    .map((id) => city.pois.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <aside
      aria-label="Location and Building Inspector"
      className="pointer-events-auto fixed bottom-24 right-4 top-20 z-20 flex w-[min(400px,calc(100vw-2rem))] flex-col rounded-xl border border-white/10 bg-[#090d16]/95 p-5 shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="capitalize text-sky-400">{category.replace(/_/g, ' ')}</span>
            <span aria-hidden="true">·</span>
            <span>{isVerifiedReal ? 'Verified Real-World Data' : 'Procedural Context Block'}</span>
          </div>
          <h2 className="mt-1 font-display text-xl font-semibold text-white">{title}</h2>
          <p className="mt-0.5 font-mono text-xs text-slate-400">{formatCoord(coord)}</p>
        </div>

        <button
          type="button"
          onClick={() => setActiveDrawer(null)}
          className="rounded-lg border border-white/10 p-2 text-slate-400 hover:text-white"
          aria-label="Close inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 flex-1 space-y-5 overflow-y-auto pr-1">
        {/* Description */}
        <p className="text-sm leading-relaxed text-slate-300">{description}</p>

        {/* Architectural Specifications */}
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-slate-900/70 p-3.5 text-xs">
          <div>
            <div className="text-slate-400">Height</div>
            <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
              {selectedPoi?.heightMeters ?? selectedBuilding?.height ?? '—'} m
            </div>
          </div>
          <div>
            <div className="text-slate-400">Floors</div>
            <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
              {selectedBuilding?.floors ?? '—'}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Year Built</div>
            <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
              {selectedPoi?.yearBuilt ?? selectedBuilding?.yearBuilt ?? 'Contemporary'}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Architect</div>
            <div className="mt-0.5 truncate font-medium text-white">
              {selectedPoi?.architect ?? selectedBuilding?.architect ?? 'Urban Infill'}
            </div>
          </div>
          {selectedPoi?.address && (
            <div className="col-span-2 border-t border-white/10 pt-2">
              <div className="text-slate-400">Address</div>
              <div className="mt-0.5 text-slate-200">{selectedPoi.address}</div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleFlyTo}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Compass className="h-4 w-4 text-sky-400" />
            Fly To View
          </button>

          <button
            type="button"
            onClick={() => void handleRouteHere()}
            disabled={routingBusy}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Navigation className="h-4 w-4 text-sky-400" />
            {routingBusy ? 'Routing...' : 'Directions'}
          </button>

          <button
            type="button"
            onClick={() => void handleSave()}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              isSaved
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-white/15 bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            {isSaved ? 'Bookmarked' : 'Save Location'}
          </button>

          {hasInterior && interiorId && (
            <button
              type="button"
              onClick={() => {
                ambientAudio.playUiClick();
                enterInterior(interiorId);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
            >
              <DoorOpen className="h-4 w-4" />
              Enter Interior
            </button>
          )}
        </div>

        {/* Active Route Step Summary if routed here */}
        {activeRoute?.destinationName === title && (
          <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-3 text-xs">
            <div className="font-semibold text-sky-300">
              Turn-by-Turn Route ({formatDistance(activeRoute.distanceMeters)} ·{' '}
              {formatDuration(activeRoute.durationSeconds)})
            </div>
            <ol className="mt-2 space-y-1 text-slate-200">
              {activeRoute.steps.slice(0, 4).map((st, idx) => (
                <li key={idx}>
                  {idx + 1}. {st.instruction} ({formatDistance(st.distanceMeters)})
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Related Destinations */}
        {relatedPois.length > 0 && (
          <div className="border-t border-white/10 pt-4">
            <h3 className="text-xs font-semibold text-slate-400">Nearby Related Destinations</h3>
            <div className="mt-2 space-y-2">
              {relatedPois.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => selectPoi(rel, true)}
                  className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-left text-xs hover:border-sky-400/40"
                >
                  <div>
                    <div className="font-medium text-white">{rel.name}</div>
                    <div className="text-slate-400 capitalize">{rel.category}</div>
                  </div>
                  <span className="text-sky-400">Visit</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
