import { Car, Footprints, LocateFixed, MapPin, Navigation, Search, X } from 'lucide-react';
import * as maplibregl from 'maplibre-gl';
import type { MapMouseEvent } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getCityById } from '../../data/cities';
import { computeRoute, searchLocations, type SearchSuggestion } from '../../services/api/osmService';
import { ambientAudio } from '../../services/audio/ambientAudio';
import { playerTelemetry, useExplorerStore } from '../../stores/useExplorerStore';
import { formatCoord, formatDistance, formatDuration, latLngToLocal, localToLatLng } from '../../utils/geo';

const DEFAULT_OSM_RASTER_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors © CARTO',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

export function SearchAndMapPanel() {
  const activeDrawer = useExplorerStore((s) => s.activeDrawer);
  const cityId = useExplorerStore((s) => s.cityId);
  const activeRoute = useExplorerStore((s) => s.activeRoute);
  const hiddenPoiCategories = useExplorerStore((s) => s.hiddenPoiCategories);
  const setActiveDrawer = useExplorerStore((s) => s.setActiveDrawer);
  const selectPoi = useExplorerStore((s) => s.selectPoi);
  const teleportTo = useExplorerStore((s) => s.teleportTo);
  const setActiveRoute = useExplorerStore((s) => s.setActiveRoute);

  const city = useMemo(() => getCityById(cityId), [cityId]);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [routeMode, setRouteMode] = useState<'walk' | 'drive'>('walk');
  const [routeError, setRouteError] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const playerMarkerRef = useRef<maplibregl.Marker | null>(null);
  const poiMarkersRef = useRef<maplibregl.Marker[]>([]);

  const isOpen = activeDrawer === 'search' || activeDrawer === 'map';

  // Run search suggestions whenever query or city changes
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsSearching(true);
    const timer = window.setTimeout(() => {
      void searchLocations(query, city, true).then((res) => {
        if (!cancelled) {
          setSuggestions(res);
          setIsSearching(false);
        }
      });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, city, isOpen]);

  // Initialize MapLibre GL map when drawer opens
  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;

    const customStyle = import.meta.env.VITE_MAP_STYLE_URL as string | undefined;
    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: customStyle && customStyle.length > 5 ? customStyle : DEFAULT_OSM_RASTER_STYLE,
      center: [city.origin.lng, city.origin.lat],
      zoom: 14.6,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

    // Click anywhere on map to fly there in 3D
    map.on('click', (e: MapMouseEvent) => {
      const targetLocal = latLngToLocal({ lat: e.lngLat.lat, lng: e.lngLat.lng }, city.origin);
      if (Math.hypot(targetLocal.x, targetLocal.z) <= city.worldRadiusMeters) {
        teleportTo(targetLocal.x, 0, targetLocal.z);
      }
    });

    map.on('load', () => {
      map.addSource('active-route', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [],
        },
      });
      map.addLayer({
        id: 'active-route-line',
        type: 'line',
        source: 'active-route',
        paint: {
          'line-color': '#38bdf8',
          'line-width': 4,
          'line-opacity': 0.9,
        },
      });
    });

    // Player live marker
    const playerEl = document.createElement('div');
    playerEl.className = 'h-4 w-4 rounded-full border-2 border-white bg-sky-400 shadow-md';
    const playerMarker = new maplibregl.Marker({ element: playerEl })
      .setLngLat([city.origin.lng, city.origin.lat])
      .addTo(map);

    mapRef.current = map;
    playerMarkerRef.current = playerMarker;

    return () => {
      poiMarkersRef.current.forEach((m) => m.remove());
      poiMarkersRef.current = [];
      playerMarker.remove();
      map.remove();
      mapRef.current = null;
      playerMarkerRef.current = null;
    };
  }, [isOpen, city, teleportTo]);

  // Sync POI markers & active route geometry on MapLibre
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    poiMarkersRef.current.forEach((m) => m.remove());
    poiMarkersRef.current = [];

    for (const poi of city.pois) {
      if (hiddenPoiCategories.includes(poi.category)) continue;
      const el = document.createElement('button');
      el.type = 'button';
      el.title = poi.name;
      el.className =
        'h-3 w-3 rounded-full border border-slate-950 transition-transform hover:scale-125 focus:outline-none';
      el.style.backgroundColor = poi.accentColor;
      el.onclick = (ev) => {
        ev.stopPropagation();
        selectPoi(poi, true);
      };
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([poi.coord.lng, poi.coord.lat])
        .addTo(map);
      poiMarkersRef.current.push(marker);
    }
  }, [city, hiddenPoiCategories, selectPoi, isOpen]);

  // Update active route GeoJSON line
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const src = map.getSource('active-route') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    if (!activeRoute) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    src.setData({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: activeRoute.geometry.map((c) => [c.lng, c.lat]),
      },
    });
  }, [activeRoute, isOpen]);

  // Live player marker sync on interval while Map is open
  useEffect(() => {
    if (!isOpen) return;
    const id = window.setInterval(() => {
      if (playerMarkerRef.current) {
        const coord = localToLatLng(playerTelemetry.x, playerTelemetry.z, city.origin);
        playerMarkerRef.current.setLngLat([coord.lng, coord.lat]);
      }
    }, 400);
    return () => window.clearInterval(id);
  }, [isOpen, city.origin]);

  if (!isOpen) return null;

  const handleSelectSuggestion = (item: SearchSuggestion) => {
    ambientAudio.playUiClick();
    if (item.poiId) {
      const poi = city.pois.find((p) => p.id === item.poiId);
      if (poi) {
        selectPoi(poi, true);
        mapRef.current?.flyTo({ center: [poi.coord.lng, poi.coord.lat], zoom: 16 });
        return;
      }
    }
    const local = latLngToLocal(item.coord, city.origin);
    teleportTo(local.x, 0, local.z);
    mapRef.current?.flyTo({ center: [item.coord.lng, item.coord.lat], zoom: 16 });
  };

  const handleRouteToSuggestion = async (item: SearchSuggestion) => {
    setRouteError(null);
    const originCoord = localToLatLng(playerTelemetry.x, playerTelemetry.z, city.origin);
    try {
      const route = await computeRoute(originCoord, item.coord, item.label, routeMode, city);
      setActiveRoute(route);
      mapRef.current?.flyTo({ center: [item.coord.lng, item.coord.lat], zoom: 15 });
    } catch {
      setRouteError('Unable to compute route right now.');
    }
  };

  const centerOnPlayer = () => {
    const coord = localToLatLng(playerTelemetry.x, playerTelemetry.z, city.origin);
    mapRef.current?.flyTo({ center: [coord.lng, coord.lat], zoom: 16 });
  };

  return (
    <aside
      aria-label="Search and Map Navigation"
      className="pointer-events-auto fixed bottom-24 left-4 top-20 z-20 flex w-[min(460px,calc(100vw-2rem))] flex-col rounded-xl border border-white/10 bg-[#090d16]/95 p-5 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            {activeDrawer === 'map' ? `${city.name} GIS Map & Routing` : `Search ${city.name}`}
          </h2>
          <p className="text-xs text-slate-400">
            OpenStreetMap coordinates · Click map to teleport in 3D
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveDrawer(null)}
          className="rounded-lg border border-white/10 p-2 text-slate-400 hover:text-white"
          aria-label="Close search and map panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Search Input & Route Mode */}
      <div className="mt-3 space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search landmarks, streets, neighborhoods..."
            className="w-full rounded-lg border border-white/10 bg-slate-900 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setRouteMode('walk')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                routeMode === 'walk' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              <Footprints className="h-3.5 w-3.5" />
              Walk Route
            </button>
            <button
              type="button"
              onClick={() => setRouteMode('drive')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                routeMode === 'drive' ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              <Car className="h-3.5 w-3.5" />
              Drive Route
            </button>
          </div>

          <button
            type="button"
            onClick={centerOnPlayer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <LocateFixed className="h-3.5 w-3.5 text-sky-400" />
            My Position
          </button>
        </div>
      </div>

      {/* Live MapLibre GL Viewport */}
      <div className="relative mt-3 h-56 w-full shrink-0 overflow-hidden rounded-xl border border-white/10 bg-slate-950">
        <div ref={mapContainerRef} className="h-full w-full" />
      </div>

      {/* Active Route Summary */}
      {activeRoute && (
        <div className="mt-3 rounded-lg border border-sky-400/30 bg-sky-500/10 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sky-300">
              Route to {activeRoute.destinationName}
            </span>
            <button
              type="button"
              onClick={() => setActiveRoute(null)}
              className="text-slate-300 hover:text-white"
            >
              Clear
            </button>
          </div>
          <div className="mt-1 flex items-center gap-2 text-slate-200 tabular-nums">
            <span>{formatDistance(activeRoute.distanceMeters)}</span>
            <span aria-hidden="true">·</span>
            <span>{formatDuration(activeRoute.durationSeconds)}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">
              {activeRoute.source === 'osrm_live' ? 'OSRM Street Network' : 'Local Street Grid'}
            </span>
          </div>
        </div>
      )}

      {routeError && <p className="mt-2 text-xs text-rose-400">{routeError}</p>}

      {/* Search Results */}
      <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1">
        {isSearching && (
          <p className="py-2 text-xs text-slate-400">Searching city directory & OpenStreetMap...</p>
        )}
        {suggestions.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/65 p-2.5 hover:border-white/20"
          >
            <button
              type="button"
              onClick={() => handleSelectSuggestion(item)}
              className="min-w-0 flex-1 text-left"
            >
              <div className="truncate text-sm font-medium text-white">{item.label}</div>
              <div className="truncate text-xs text-slate-400">
                {item.sublabel} · <span className="font-mono">{formatCoord(item.coord)}</span>
              </div>
            </button>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                title="Fly to location"
                onClick={() => handleSelectSuggestion(item)}
                className="rounded-md border border-white/10 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <MapPin className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Route here"
                onClick={() => void handleRouteToSuggestion(item)}
                className="rounded-md bg-sky-500/20 p-1.5 text-sky-300 hover:bg-sky-500 hover:text-slate-950"
              >
                <Navigation className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
