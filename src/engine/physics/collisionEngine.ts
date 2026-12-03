import type { BuildingFootprint, CityDefinition, WaterZone } from '../../types/city';
import { getNearestRoadInfo, getTerrainHeightAt } from '../../utils/geo';

export interface CollisionCircle {
  x: number;
  z: number;
  radius: number;
}

/**
 * Checks if a circle (player or vehicle) intersects an oriented rectangular building footprint.
 * Returns push-out vector { dx, dz } if colliding, or null if clear.
 */
export function resolveBuildingCollision(
  px: number,
  pz: number,
  radius: number,
  building: BuildingFootprint,
): { dx: number; dz: number } | null {
  const relX = px - building.localX;
  const relZ = pz - building.localZ;

  // Quick broadphase circle check
  const maxReach = Math.hypot(building.width, building.depth) * 0.5 + radius + 1;
  if (relX * relX + relZ * relZ > maxReach * maxReach) return null;

  const cos = Math.cos(-building.rotationY);
  const sin = Math.sin(-building.rotationY);
  const localX = relX * cos - relZ * sin;
  const localZ = relX * sin + relZ * cos;

  const halfW = building.width * 0.5;
  const halfD = building.depth * 0.5;

  const clampedX = Math.max(-halfW, Math.min(halfW, localX));
  const clampedZ = Math.max(-halfD, Math.min(halfD, localZ));

  const distX = localX - clampedX;
  const distZ = localZ - clampedZ;
  const distSq = distX * distX + distZ * distZ;

  if (distSq >= radius * radius) return null;

  let pushLocalX = 0;
  let pushLocalZ = 0;

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    pushLocalX = (distX / dist) * overlap;
    pushLocalZ = (distZ / dist) * overlap;
  } else {
    // Center is inside footprint — push out through nearest face
    const penX = halfW - Math.abs(localX) + radius;
    const penZ = halfD - Math.abs(localZ) + radius;
    if (penX < penZ) {
      pushLocalX = localX >= 0 ? penX : -penX;
    } else {
      pushLocalZ = localZ >= 0 ? penZ : -penZ;
    }
  }

  // Rotate push vector back to world space
  const cosW = Math.cos(building.rotationY);
  const sinW = Math.sin(building.rotationY);
  return {
    dx: pushLocalX * cosW - pushLocalZ * sinW,
    dz: pushLocalX * sinW + pushLocalZ * cosW,
  };
}

function isOnBridgeOverWater(x: number, z: number, city: CityDefinition): boolean {
  const roadInfo = getNearestRoadInfo(x, z, city.roads);
  return roadInfo.distance <= 3.5;
}

/**
 * Resolves player/vehicle movement against all active buildings, water shorelines,
 * city world bounds, and terrain heightfield. Guarantees player never falls below terrain
 * or walks through structures.
 */
export function resolveWorldMovement(
  nextX: number,
  nextZ: number,
  radius: number,
  city: CityDefinition,
  activeBuildings: BuildingFootprint[],
  isVehicle = false,
): { x: number; y: number; z: number; collided: boolean } {
  let x = nextX;
  let z = nextZ;
  let collided = false;

  // 1. Building OBB collision (landmarks + streamed chunk buildings)
  for (let i = 0; i < city.landmarks.length; i++) {
    const push = resolveBuildingCollision(x, z, radius, city.landmarks[i]);
    if (push) {
      x += push.dx;
      z += push.dz;
      collided = true;
    }
  }

  for (let i = 0; i < activeBuildings.length; i++) {
    const push = resolveBuildingCollision(x, z, radius, activeBuildings[i]);
    if (push) {
      x += push.dx;
      z += push.dz;
      collided = true;
    }
  }

  // 2. Water boundary check (allow bridges!)
  if (!isOnBridgeOverWater(x, z, city)) {
    for (let i = 0; i < city.waterZones.length; i++) {
      const w: WaterZone = city.waterZones[i];
      const dx = x - w.centerX;
      const dz = z - w.centerZ;
      const ang = -(w.rotationY || 0);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const hw = w.width * 0.5 + radius;
      const hd = w.depth * 0.5 + radius;

      if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
        let pushLx = 0;
        let pushLz = 0;

        if (w.kind === 'bay') {
          // Always push toward the city-origin landward shoreline, never out to deep sea
          const originLx = -w.centerX * cos - -w.centerZ * sin;
          pushLx = originLx <= 0 ? -(hw + lx) : hw - lx;
        } else {
          const penX = hw - Math.abs(lx);
          const penZ = hd - Math.abs(lz);
          if (penX < penZ) {
            pushLx = lx >= 0 ? penX : -penX;
          } else {
            pushLz = lz >= 0 ? penZ : -penZ;
          }
        }

        const cosW = Math.cos(w.rotationY || 0);
        const sinW = Math.sin(w.rotationY || 0);
        x += pushLx * cosW - pushLz * sinW;
        z += pushLx * sinW + pushLz * cosW;
        collided = true;
      }
    }
  }

  // 3. Outer city world perimeter
  const maxR = city.worldRadiusMeters - (isVehicle ? 40 : 25);
  const distFromCenter = Math.hypot(x, z);
  if (distFromCenter > maxR) {
    const scale = maxR / distFromCenter;
    x *= scale;
    z *= scale;
    collided = true;
  }

  // 4. Ground elevation
  const y = getTerrainHeightAt(x, z, city.hills);
  return { x, y, z, collided };
}
