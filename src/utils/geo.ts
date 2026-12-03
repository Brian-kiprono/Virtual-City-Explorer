import type { GeoCoord, HillFeature, RoadSegment } from '../types/city';

const METERS_PER_DEG_LAT = 110574;

/**
 * Tangent-plane projection converting WGS84 (lat, lng) into local 3D world meters.
 * +X = East, -Z = North (so standard right-handed Three.js +Z = South).
 */
export function latLngToLocal(coord: GeoCoord, origin: GeoCoord): { x: number; z: number } {
  const cosLat = Math.cos((origin.lat * Math.PI) / 180);
  const metersPerDegLng = 111320 * cosLat;
  const x = (coord.lng - origin.lng) * metersPerDegLng;
  const z = -(coord.lat - origin.lat) * METERS_PER_DEG_LAT;
  return { x, z };
}

/**
 * Inverse projection from local 3D meters (x, z) back to WGS84 (lat, lng).
 */
export function localToLatLng(x: number, z: number, origin: GeoCoord): GeoCoord {
  const cosLat = Math.cos((origin.lat * Math.PI) / 180);
  const metersPerDegLng = 111320 * cosLat;
  const lat = origin.lat - z / METERS_PER_DEG_LAT;
  const lng = origin.lng + x / metersPerDegLng;
  return { lat, lng };
}

/**
 * Great-circle distance in meters using the Haversine formula.
 */
export function haversineDistanceMeters(a: GeoCoord, b: GeoCoord): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatCoord(coord: GeoCoord): string {
  const latDir = coord.lat >= 0 ? 'N' : 'S';
  const lngDir = coord.lng >= 0 ? 'E' : 'W';
  return `${Math.abs(coord.lat).toFixed(4)}° ${latDir}, ${Math.abs(coord.lng).toFixed(4)}° ${lngDir}`;
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} sec`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

/**
 * Spatial chunk key helper for streaming city tiles.
 */
export function getChunkCoords(x: number, z: number, chunkSize: number): { cx: number; cz: number; key: string } {
  const cx = Math.floor((x + chunkSize * 0.5) / chunkSize);
  const cz = Math.floor((z + chunkSize * 0.5) / chunkSize);
  return { cx, cz, key: `${cx}:${cz}` };
}

/**
 * Evaluates terrain elevation at any (x, z) world coordinate using smooth Gaussian hills.
 */
export function getTerrainHeightAt(x: number, z: number, hills: HillFeature[]): number {
  let height = 0;
  for (let i = 0; i < hills.length; i++) {
    const hill = hills[i];
    const dx = x - hill.centerX;
    const dz = z - hill.centerZ;
    const distSq = dx * dx + dz * dz;
    const radiusSq = hill.radius * hill.radius;
    if (distSq < radiusSq * 2.2) {
      const falloff = Math.exp(-distSq / (0.45 * radiusSq));
      height += hill.peakHeight * falloff;
    }
  }
  return height;
}

/**
 * Shortest distance from point (px, pz) to line segment (ax, az)-(bx, bz).
 */
export function pointToSegmentDistance(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): { dist: number; t: number; closestX: number; closestZ: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) {
    return { dist: Math.hypot(px - ax, pz - az), t: 0, closestX: ax, closestZ: az };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return { dist: Math.hypot(px - cx, pz - cz), t, closestX: cx, closestZ: cz };
}

/**
 * Checks minimum distance from (x, z) to any road centerline in the city.
 */
export function getNearestRoadInfo(
  x: number,
  z: number,
  roads: RoadSegment[],
): { distance: number; road: RoadSegment | null; onRoad: boolean; onSidewalk: boolean } {
  let minDist = Infinity;
  let nearest: RoadSegment | null = null;

  for (let i = 0; i < roads.length; i++) {
    const road = roads[i];
    for (let j = 0; j < road.points.length - 1; j++) {
      const a = road.points[j];
      const b = road.points[j + 1];
      const res = pointToSegmentDistance(x, z, a.x, a.z, b.x, b.z);
      const halfWidth = road.widthMeters * 0.5;
      const edgeDist = res.dist - halfWidth;
      if (edgeDist < minDist) {
        minDist = edgeDist;
        nearest = road;
      }
    }
  }

  const onRoad = minDist <= 0;
  const onSidewalk = minDist > 0 && minDist <= 4.0;
  return { distance: minDist, road: nearest, onRoad, onSidewalk };
}

/**
 * Deterministic PRNG for repeatable procedural city architecture and street furniture.
 */
export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
