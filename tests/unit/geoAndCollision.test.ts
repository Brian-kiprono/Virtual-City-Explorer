import { describe, expect, it } from 'vitest';
import { getCityById, getOrGenerateCityChunk, isPointInWater } from '../../src/data/cities';
import { resolveBuildingCollision, resolveWorldMovement } from '../../src/engine/physics/collisionEngine';
import {
  formatCoord,
  getChunkCoords,
  getTerrainHeightAt,
  haversineDistanceMeters,
  latLngToLocal,
  localToLatLng,
} from '../../src/utils/geo';

describe('Geospatial Projection & Terrain Utilities', () => {
  it('roundtrips WGS84 coordinates to local meters accurately', () => {
    const origin = { lat: 37.7955, lng: -122.3937 };
    const target = { lat: 37.7952, lng: -122.4028 }; // Transamerica Pyramid
    const local = latLngToLocal(target, origin);
    const back = localToLatLng(local.x, local.z, origin);

    expect(local.x).toBeLessThan(-700); // West of Ferry Building
    expect(Math.abs(back.lat - target.lat)).toBeLessThan(1e-6);
    expect(Math.abs(back.lng - target.lng)).toBeLessThan(1e-6);
  });

  it('computes accurate Haversine distance between San Francisco landmarks', () => {
    const ferry = { lat: 37.7955, lng: -122.3937 };
    const salesforce = { lat: 37.7897, lng: -122.3969 };
    const dist = haversineDistanceMeters(ferry, salesforce);
    expect(dist).toBeGreaterThan(650);
    expect(dist).toBeLessThan(780);
  });

  it('evaluates elevated terrain on Telegraph Hill', () => {
    const sf = getCityById('san-francisco');
    const coit = sf.landmarks.find((l) => l.id === 'sf-coit-tower')!;
    const summitHeight = getTerrainHeightAt(coit.localX, coit.localZ, sf.hills);
    const flatHeight = getTerrainHeightAt(sf.defaultSpawn.x, sf.defaultSpawn.z, sf.hills);

    expect(summitHeight).toBeGreaterThan(45);
    expect(flatHeight).toBeLessThan(5);
  });

  it('formats coordinates cleanly with hemisphere indicators', () => {
    expect(formatCoord({ lat: 37.7955, lng: -122.3937 })).toBe('37.7955° N, 122.3937° W');
    expect(formatCoord({ lat: 48.8566, lng: 2.3522 })).toBe('48.8566° N, 2.3522° E');
  });
});

describe('Spatial Chunk Streaming & Collision Physics', () => {
  it('generates deterministic city chunks without overlapping water or roads', () => {
    const sf = getCityById('san-francisco');
    const chunkA = getOrGenerateCityChunk(sf, -1, 0);
    const chunkB = getOrGenerateCityChunk(sf, -1, 0);

    expect(chunkA.buildings.length).toBe(chunkB.buildings.length);
    for (const b of chunkA.buildings) {
      expect(isPointInWater(b.localX, b.localZ, sf.waterZones, 0)).toBe(false);
    }
  });

  it('prevents walking through rotated building OBB footprints', () => {
    const sf = getCityById('san-francisco');
    const ferry = sf.landmarks.find((l) => l.id === 'sf-ferry-building')!;
    const push = resolveBuildingCollision(ferry.localX + 1, ferry.localZ, 1.0, ferry);

    expect(push).not.toBeNull();
    expect(Math.hypot(push!.dx, push!.dz)).toBeGreaterThan(0);
  });

  it('clamps player safely outside deep water shorelines', () => {
    const sf = getCityById('san-francisco');
    const res = resolveWorldMovement(800, 0, 1.0, sf, [], false);
    expect(res.collided).toBe(true);
    expect(res.x).toBeLessThan(800);
  });

  it('hashes chunk keys cleanly across boundaries', () => {
    const a = getChunkCoords(0, 0, 180);
    const b = getChunkCoords(220, -220, 180);
    expect(a.key).toBe('0:0');
    expect(b.key).not.toBe(a.key);
  });
});
