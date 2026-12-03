import { create } from 'zustand';
import { getCityById } from '../data/cities';
import {
  fetchFavoriteCities,
  fetchSavedLocations,
  getCurrentSessionUser,
  getExplorationHistory,
  isSupabaseConfigured,
  persistSavedLocation,
  recordExplorationHistory,
  removeSavedLocation,
  signOutUser,
  toggleFavoriteCityStorage,
} from '../services/supabase/client';
import type {
  BuildingFootprint,
  CameraMode,
  ExplorationHistoryEntry,
  GeoCoord,
  NavigationMode,
  NavigationRoute,
  PerformanceProfile,
  PoiCategory,
  PointOfInterest,
  SavedLocation,
  TimeOfDay,
  UserProfile,
  WeatherCondition,
} from '../types/city';
import { localToLatLng } from '../utils/geo';
import { detectWebGLCapabilities } from '../utils/webgl';

/**
 * Mutable per-frame player & vehicle telemetry kept outside Zustand state
 * so the 60fps Three.js loop never triggers React re-renders.
 */
export const playerTelemetry = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  speed: 0,
  fps: 60,
  activeChunks: 0,
  isDriving: false,
  nearestInteractable: null as { kind: 'interior' | 'poi' | 'car'; id: string; label: string } | null,
};

export const mobileInputState = {
  moveX: 0, // -1..1
  moveY: 0, // -1..1 (forward positive)
  lookDeltaX: 0,
  lookDeltaY: 0,
  jumpRequested: false,
};

export type DrawerPanel =
  | null
  | 'cities'
  | 'search'
  | 'map'
  | 'inspector'
  | 'settings'
  | 'account';

interface ExplorerState {
  cityId: string;
  activeInteriorId: string | null;
  navigationMode: NavigationMode;
  cameraMode: CameraMode;
  timeOfDay: TimeOfDay;
  weather: WeatherCondition;
  weatherLiveMeta: { tempC: number; windKmh: number; isLive: boolean } | null;
  performanceProfile: PerformanceProfile;
  trafficDensity: number; // 0..1
  pedestrianDensity: number; // 0..1
  enableWeatherEffects: boolean;
  prefer2DFallback: boolean;

  selectedBuilding: BuildingFootprint | null;
  selectedPoi: PointOfInterest | null;
  hiddenPoiCategories: PoiCategory[];
  activeRoute: NavigationRoute | null;

  teleportTarget: { x: number; y: number; z: number; yaw?: number; nonce: number } | null;
  resetViewNonce: number;

  activeDrawer: DrawerPanel;
  hudCollapsed: boolean;
  audioEnabled: boolean;
  audioVolume: number;
  loadingProgress: number;
  loadingLabel: string;

  user: UserProfile | null;
  favoriteCityIds: string[];
  savedLocations: SavedLocation[];
  history: ExplorationHistoryEntry[];
  backendConfigured: boolean;

  setCity: (cityId: string) => void;
  enterInterior: (interiorId: string) => void;
  exitInterior: () => void;
  setNavigationMode: (mode: NavigationMode) => void;
  setCameraMode: (mode: CameraMode) => void;
  setTimeOfDay: (tod: TimeOfDay) => void;
  setWeather: (weather: WeatherCondition, liveMeta?: { tempC: number; windKmh: number; isLive: boolean } | null) => void;
  setPerformanceProfile: (profile: PerformanceProfile) => void;
  setTrafficDensity: (v: number) => void;
  setPedestrianDensity: (v: number) => void;
  setEnableWeatherEffects: (v: boolean) => void;
  setPrefer2DFallback: (v: boolean) => void;

  selectBuilding: (building: BuildingFootprint | null) => void;
  selectPoi: (poi: PointOfInterest | null, flyTo?: boolean) => void;
  togglePoiCategoryVisibility: (cat: PoiCategory) => void;
  setActiveRoute: (route: NavigationRoute | null) => void;
  teleportTo: (x: number, y: number, z: number, yaw?: number) => void;
  triggerResetView: () => void;

  setActiveDrawer: (drawer: DrawerPanel) => void;
  setHudCollapsed: (v: boolean) => void;
  setAudioState: (enabled: boolean, volume?: number) => void;
  setLoadingStatus: (progress: number, label: string) => void;

  hydrateUserSession: () => Promise<void>;
  setUser: (user: UserProfile | null) => void;
  logout: () => Promise<void>;
  toggleFavoriteCity: (cityId: string) => Promise<void>;
  saveLocation: (input: { name: string; category: string; coord: GeoCoord; poiId?: string; notes?: string }) => Promise<void>;
  deleteSavedLocation: (id: string) => Promise<void>;
  logHistoryVisit: (locationName: string, coord?: GeoCoord) => void;
}

const initialCity = getCityById('san-francisco');
playerTelemetry.x = initialCity.defaultSpawn.x;
playerTelemetry.y = initialCity.defaultSpawn.y;
playerTelemetry.z = initialCity.defaultSpawn.z;
playerTelemetry.yaw = initialCity.defaultSpawn.yaw;

const caps = detectWebGLCapabilities();

export const useExplorerStore = create<ExplorerState>((set, get) => ({
  cityId: 'san-francisco',
  activeInteriorId: null,
  navigationMode: 'walk',
  cameraMode: 'third-person',
  timeOfDay: 'afternoon',
  weather: 'clear',
  weatherLiveMeta: null,
  performanceProfile: caps.recommendedProfile,
  trafficDensity: 0.75,
  pedestrianDensity: 0.75,
  enableWeatherEffects: true,
  prefer2DFallback: !caps.supported,

  selectedBuilding: null,
  selectedPoi: null,
  hiddenPoiCategories: [],
  activeRoute: null,

  teleportTarget: null,
  resetViewNonce: 0,

  activeDrawer: null,
  hudCollapsed: false,
  audioEnabled: false,
  audioVolume: 0.35,
  loadingProgress: 100,
  loadingLabel: 'Ready',

  user: null,
  favoriteCityIds: ['san-francisco'],
  savedLocations: [],
  history: [],
  backendConfigured: isSupabaseConfigured,

  setCity: (cityId) => {
    const city = getCityById(cityId);
    playerTelemetry.x = city.defaultSpawn.x;
    playerTelemetry.y = city.defaultSpawn.y;
    playerTelemetry.z = city.defaultSpawn.z;
    playerTelemetry.yaw = city.defaultSpawn.yaw;
    playerTelemetry.speed = 0;

    set({
      cityId: city.id,
      activeInteriorId: null,
      navigationMode: 'walk',
      selectedBuilding: null,
      selectedPoi: null,
      activeRoute: null,
      teleportTarget: {
        x: city.defaultSpawn.x,
        y: city.defaultSpawn.y,
        z: city.defaultSpawn.z,
        yaw: city.defaultSpawn.yaw,
        nonce: Date.now(),
      },
      activeDrawer: null,
    });
    get().logHistoryVisit(`${city.name} (${city.region})`, city.origin);
  },

  enterInterior: (interiorId) => {
    set({
      activeInteriorId: interiorId,
      navigationMode: 'walk',
      activeDrawer: null,
    });
  },

  exitInterior: () => {
    set({ activeInteriorId: null });
  },

  setNavigationMode: (mode) => {
    playerTelemetry.isDriving = mode === 'drive';
    set({ navigationMode: mode });
  },

  setCameraMode: (mode) => set({ cameraMode: mode }),

  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),

  setWeather: (weather, liveMeta = null) => set({ weather, weatherLiveMeta: liveMeta }),

  setPerformanceProfile: (performanceProfile) => set({ performanceProfile }),

  setTrafficDensity: (trafficDensity) => set({ trafficDensity: Math.max(0, Math.min(1, trafficDensity)) }),

  setPedestrianDensity: (pedestrianDensity) =>
    set({ pedestrianDensity: Math.max(0, Math.min(1, pedestrianDensity)) }),

  setEnableWeatherEffects: (enableWeatherEffects) => set({ enableWeatherEffects }),

  setPrefer2DFallback: (prefer2DFallback) => set({ prefer2DFallback }),

  selectBuilding: (building) => {
    if (!building) {
      set({ selectedBuilding: null });
      return;
    }
    const city = getCityById(get().cityId);
    const matchingPoi = building.landmarkId
      ? city.pois.find((p) => p.id === building.landmarkId) || null
      : null;
    set({
      selectedBuilding: building,
      selectedPoi: matchingPoi,
      activeDrawer: 'inspector',
    });
    get().logHistoryVisit(building.name, building.center);
  },

  selectPoi: (poi, flyTo = false) => {
    if (!poi) {
      set({ selectedPoi: null });
      return;
    }
    const city = getCityById(get().cityId);
    const matchingBuilding = poi.buildingId
      ? city.landmarks.find((b) => b.id === poi.buildingId) || null
      : null;

    set({
      selectedPoi: poi,
      selectedBuilding: matchingBuilding,
      activeDrawer: 'inspector',
      ...(flyTo
        ? {
            teleportTarget: {
              x: poi.localX - 28,
              y: poi.elevationY,
              z: poi.localZ + 28,
              yaw: -0.75,
              nonce: Date.now(),
            },
          }
        : {}),
    });
    get().logHistoryVisit(poi.name, poi.coord);
  },

  togglePoiCategoryVisibility: (cat) => {
    const current = get().hiddenPoiCategories;
    const next = current.includes(cat) ? current.filter((c) => c !== cat) : [...current, cat];
    set({ hiddenPoiCategories: next });
  },

  setActiveRoute: (activeRoute) => set({ activeRoute }),

  teleportTo: (x, y, z, yaw) =>
    set({
      activeInteriorId: null,
      teleportTarget: { x, y, z, yaw, nonce: Date.now() },
    }),

  triggerResetView: () => {
    const city = getCityById(get().cityId);
    set((s) => ({
      activeInteriorId: null,
      cameraMode: 'third-person',
      navigationMode: 'walk',
      teleportTarget: {
        x: city.defaultSpawn.x,
        y: city.defaultSpawn.y,
        z: city.defaultSpawn.z,
        yaw: city.defaultSpawn.yaw,
        nonce: Date.now(),
      },
      resetViewNonce: s.resetViewNonce + 1,
    }));
  },

  setActiveDrawer: (activeDrawer) => set({ activeDrawer }),

  setHudCollapsed: (hudCollapsed) => set({ hudCollapsed }),

  setAudioState: (audioEnabled, volume) =>
    set((s) => ({ audioEnabled, audioVolume: volume ?? s.audioVolume })),

  setLoadingStatus: (loadingProgress, loadingLabel) => set({ loadingProgress, loadingLabel }),

  hydrateUserSession: async () => {
    const user = await getCurrentSessionUser();
    const [favs, locs] = await Promise.all([
      fetchFavoriteCities(user?.id),
      fetchSavedLocations(user?.id),
    ]);
    const hist = getExplorationHistory();
    set({
      user,
      favoriteCityIds: favs,
      savedLocations: locs,
      history: hist,
    });
  },

  setUser: (user) => {
    set({ user });
    void get().hydrateUserSession();
  },

  logout: async () => {
    await signOutUser();
    set({ user: null });
  },

  toggleFavoriteCity: async (cityId) => {
    const next = await toggleFavoriteCityStorage(cityId, get().user?.id);
    set({ favoriteCityIds: next });
  },

  saveLocation: async (input) => {
    const city = getCityById(get().cityId);
    const saved = await persistSavedLocation(
      {
        cityId: city.id,
        poiId: input.poiId,
        name: input.name,
        category: input.category,
        coord: input.coord,
        notes: input.notes,
      },
      get().user?.id,
    );
    set((s) => ({
      savedLocations: [
        saved,
        ...s.savedLocations.filter((l) => l.name !== saved.name || l.cityId !== saved.cityId),
      ],
    }));
  },

  deleteSavedLocation: async (id) => {
    await removeSavedLocation(id, get().user?.id);
    set((s) => ({
      savedLocations: s.savedLocations.filter((l) => l.id !== id),
    }));
  },

  logHistoryVisit: (locationName, coord) => {
    const city = getCityById(get().cityId);
    const resolvedCoord =
      coord || localToLatLng(playerTelemetry.x, playerTelemetry.z, city.origin);
    const next = recordExplorationHistory({
      cityId: city.id,
      cityName: city.name,
      locationName,
      coord: resolvedCoord,
    });
    set({ history: next });
  },
}));
