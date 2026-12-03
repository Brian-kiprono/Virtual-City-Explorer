export type TimeOfDay = 'morning' | 'afternoon' | 'sunset' | 'night';
export type WeatherCondition = 'clear' | 'cloudy' | 'rain' | 'fog';
export type PerformanceProfile = 'high' | 'balanced' | 'performance';
export type NavigationMode = 'walk' | 'drive';
export type CameraMode = 'third-person' | 'first-person' | 'free-fly' | 'top-down' | 'cinematic';

export type BuildingCategory =
  | 'landmark'
  | 'skyscraper'
  | 'office'
  | 'residential'
  | 'commercial'
  | 'hotel'
  | 'historic'
  | 'museum'
  | 'civic'
  | 'transit'
  | 'industrial'
  | 'park_pavilion';

export type ArchitecturalStyle =
  | 'beaux_arts'
  | 'modern_curtain_wall'
  | 'brutalist_tapered'
  | 'art_deco'
  | 'brick_warehouse'
  | 'victorian_bay'
  | 'haussmann'
  | 'machiya_timber'
  | 'contemporary_sculpted';

export type PoiCategory =
  | 'landmark'
  | 'museum'
  | 'restaurant'
  | 'hotel'
  | 'park'
  | 'shopping'
  | 'transit'
  | 'historic'
  | 'civic';

export interface GeoCoord {
  lat: number;
  lng: number;
}

export interface BoundingBox {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface Neighborhood {
  id: string;
  name: string;
  center: GeoCoord;
  radiusMeters: number;
  architecturalIdentity: ArchitecturalStyle[];
  description: string;
  averageHeightMeters: number;
}

export interface RoadNode {
  x: number;
  z: number;
}

export type RoadType = 'boulevard' | 'avenue' | 'street' | 'promenade' | 'highway';

export interface RoadSegment {
  id: string;
  name: string;
  type: RoadType;
  lanes: number;
  widthMeters: number;
  hasSidewalk: boolean;
  hasMedian?: boolean;
  isOneWay?: boolean;
  points: RoadNode[];
  dataOrigin: 'openstreetmap_derived' | 'curated_gis';
}

export interface InteriorInteractiveObject {
  id: string;
  name: string;
  description: string;
  position: [number, number, number];
  type: 'plaque' | 'sculpture' | 'terminal' | 'arch_detail' | 'viewpoint';
}

export interface InteriorFurniture {
  id: string;
  kind: 'bench' | 'desk' | 'display_case' | 'table' | 'column' | 'lamp' | 'plant' | 'archway' | 'stairs';
  position: [number, number, number];
  size: [number, number, number];
  rotationY?: number;
  color?: string;
}

export interface InteriorRoom {
  id: string;
  name: string;
  floorLevel: number;
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    floorY: number;
    ceilingY: number;
  };
  wallColor: string;
  floorColor: string;
  ceilingColor: string;
  ambientLightColor: string;
  furniture: InteriorFurniture[];
  interactives: InteriorInteractiveObject[];
  hasUpperStairs?: boolean;
  doorwayTo?: { x: number; z: number; label: string }[];
}

export interface BuildingInterior {
  id: string;
  buildingId: string;
  buildingName: string;
  title: string;
  architecturalNotes: string;
  spawnPoint: [number, number, number];
  rooms: InteriorRoom[];
}

export interface BuildingFootprint {
  id: string;
  name: string;
  category: BuildingCategory;
  style: ArchitecturalStyle;
  center: GeoCoord;
  localX: number;
  localZ: number;
  width: number;
  depth: number;
  height: number;
  rotationY: number;
  floors: number;
  yearBuilt?: number;
  architect?: string;
  description: string;
  dataOrigin: 'verified_gis' | 'osm_live' | 'procedural_infill';
  isLandmark?: boolean;
  landmarkId?: string;
  hasInterior?: boolean;
  interiorId?: string;
  primaryColor: string;
  accentColor: string;
  glassTint: string;
  chunkKey: string;
}

export interface PointOfInterest {
  id: string;
  cityId: string;
  name: string;
  category: PoiCategory;
  coord: GeoCoord;
  localX: number;
  localZ: number;
  elevationY: number;
  summary: string;
  details: string;
  architect?: string;
  yearBuilt?: number;
  heightMeters?: number;
  address: string;
  dataOrigin: 'verified_real_world' | 'demonstration_infill';
  hasInterior?: boolean;
  interiorId?: string;
  buildingId?: string;
  relatedIds: string[];
  tags: string[];
  accentColor: string;
}

export interface ParkZone {
  id: string;
  name: string;
  localX: number;
  localZ: number;
  width: number;
  depth: number;
  rotationY?: number;
  hasFountain?: boolean;
  hasMonument?: boolean;
  treeDensity: number;
}

export interface WaterZone {
  id: string;
  name: string;
  kind: 'bay' | 'river' | 'canal';
  points: [number, number][]; // local X, Z polygon or bounding box
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  rotationY?: number;
  waterLevelY: number;
}

export interface HillFeature {
  id: string;
  name: string;
  centerX: number;
  centerZ: number;
  radius: number;
  peakHeight: number;
}

export interface CityDefinition {
  id: string;
  name: string;
  country: string;
  region: string;
  tagline: string;
  description: string;
  origin: GeoCoord;
  bounds: BoundingBox;
  worldRadiusMeters: number;
  chunkSizeMeters: number;
  defaultSpawn: {
    x: number;
    y: number;
    z: number;
    yaw: number;
  };
  defaultCarSpawn: {
    x: number;
    y: number;
    z: number;
    yaw: number;
  };
  themePalette: {
    primary: string;
    secondary: string;
    skyTint: string;
    waterTint: string;
  };
  neighborhoods: Neighborhood[];
  roads: RoadSegment[];
  landmarks: BuildingFootprint[];
  pois: PointOfInterest[];
  parks: ParkZone[];
  waterZones: WaterZone[];
  hills: HillFeature[];
  interiors: Record<string, BuildingInterior>;
  dataAttribution: string;
}

export interface CityChunkData {
  chunkKey: string;
  cx: number;
  cz: number;
  buildings: BuildingFootprint[];
  treePositions: Array<{ x: number; y: number; z: number; scale: number; variant: number }>;
  streetlightPositions: Array<{ x: number; y: number; z: number; rotY: number }>;
  benchPositions: Array<{ x: number; y: number; z: number; rotY: number }>;
  hydrantPositions: Array<{ x: number; y: number; z: number }>;
}

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  coord: GeoCoord;
}

export interface NavigationRoute {
  id: string;
  mode: NavigationMode;
  origin: GeoCoord;
  destination: GeoCoord;
  destinationName: string;
  distanceMeters: number;
  durationSeconds: number;
  geometry: GeoCoord[];
  localPoints: Array<{ x: number; z: number }>;
  steps: RouteStep[];
  source: 'osrm_live' | 'local_street_graph';
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: 'explorer' | 'curator';
  avatarInitials: string;
  createdAt: string;
  mode: 'supabase' | 'local_demo';
}

export interface SavedLocation {
  id: string;
  cityId: string;
  poiId?: string;
  name: string;
  category: string;
  coord: GeoCoord;
  notes?: string;
  savedAt: string;
}

export interface ExplorationHistoryEntry {
  id: string;
  cityId: string;
  cityName: string;
  locationName: string;
  coord: GeoCoord;
  visitedAt: string;
}

export interface BackendStatus {
  supabaseConfigured: boolean;
  postgisReady: boolean;
  authMode: 'supabase' | 'local_demo';
  mapTileProvider: 'carto_osm_free' | 'custom_style';
  routingProvider: 'osrm_public' | 'local_graph_fallback';
  geocodingProvider: 'nominatim_osm' | 'local_index';
  weatherProvider: 'open_meteo_free';
  serverOnline: boolean;
}
