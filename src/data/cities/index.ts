import type {
  ArchitecturalStyle,
  BuildingCategory,
  BuildingFootprint,
  CityChunkData,
  CityDefinition,
  WaterZone,
} from '../../types/city';
import {
  getNearestRoadInfo,
  getTerrainHeightAt,
  hashString,
  localToLatLng,
  mulberry32,
} from '../../utils/geo';
import { KYOTO_CITY } from './kyoto';
import { PARIS_CITY } from './paris';
import { SAN_FRANCISCO_CITY } from './sanFrancisco';

export const BUILTIN_CITIES: CityDefinition[] = [SAN_FRANCISCO_CITY, PARIS_CITY, KYOTO_CITY];

const customCities: CityDefinition[] = [];

export function getAllCities(): CityDefinition[] {
  return [...BUILTIN_CITIES, ...customCities];
}

export function getCityById(cityId: string): CityDefinition {
  return getAllCities().find((c) => c.id === cityId) ?? SAN_FRANCISCO_CITY;
}

export function registerCustomCity(city: CityDefinition): void {
  const existingIdx = customCities.findIndex((c) => c.id === city.id);
  if (existingIdx >= 0) {
    customCities[existingIdx] = city;
  } else {
    customCities.push(city);
  }
}

export function isPointInWater(x: number, z: number, waterZones: WaterZone[], padding = 8): boolean {
  for (let i = 0; i < waterZones.length; i++) {
    const w = waterZones[i];
    const dx = x - w.centerX;
    const dz = z - w.centerZ;
    const angle = -(w.rotationY || 0);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) < w.width * 0.5 + padding && Math.abs(lz) < w.depth * 0.5 + padding) {
      return true;
    }
  }
  return false;
}

function isPointInPark(x: number, z: number, city: CityDefinition, padding = 6): boolean {
  for (let i = 0; i < city.parks.length; i++) {
    const p = city.parks[i];
    const dx = x - p.localX;
    const dz = z - p.localZ;
    const angle = -(p.rotationY || 0);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) < p.width * 0.5 + padding && Math.abs(lz) < p.depth * 0.5 + padding) {
      return true;
    }
  }
  return false;
}

function overlapsLandmark(x: number, z: number, radius: number, landmarks: BuildingFootprint[]): boolean {
  for (let i = 0; i < landmarks.length; i++) {
    const lm = landmarks[i];
    const halfDiag = Math.hypot(lm.width, lm.depth) * 0.52 + radius;
    if (Math.hypot(x - lm.localX, z - lm.localZ) < halfDiag) {
      return true;
    }
  }
  return false;
}

const STYLE_PALETTES: Record<
  ArchitecturalStyle,
  { primary: string[]; accent: string[]; glass: string[]; cat: BuildingCategory[] }
> = {
  modern_curtain_wall: {
    primary: ['#8BA4BA', '#738CA3', '#A6BACB', '#64798C'],
    accent: ['#475569', '#334155', '#64748B'],
    glass: ['#608CB3', '#4A7599', '#7AA6C9'],
    cat: ['skyscraper', 'office'],
  },
  brutalist_tapered: {
    primary: ['#C8C2B8', '#B8B1A6', '#D4CEC3'],
    accent: ['#78716C', '#57534E'],
    glass: ['#384B5E', '#475D73'],
    cat: ['office', 'commercial'],
  },
  beaux_arts: {
    primary: ['#D9CBB8', '#CCBEA9', '#E0D4C1'],
    accent: ['#8C7E6A', '#6E6353'],
    glass: ['#5D788C', '#4E677A'],
    cat: ['historic', 'hotel', 'civic'],
  },
  art_deco: {
    primary: ['#D6CFC2', '#C5BBAE', '#B8AF9E'],
    accent: ['#8A795D', '#6E5F48'],
    glass: ['#4D677D', '#3F5669'],
    cat: ['office', 'historic'],
  },
  brick_warehouse: {
    primary: ['#9C5642', '#8A4A38', '#AB624D', '#7E4B3C'],
    accent: ['#4B3D36', '#3A2E28'],
    glass: ['#4E616E', '#3E4F5B'],
    cat: ['commercial', 'industrial', 'residential'],
  },
  victorian_bay: {
    primary: ['#C9B7A2', '#B5C4BA', '#D9C2B0', '#A3B1BD'],
    accent: ['#635147', '#4B5563'],
    glass: ['#566D7E', '#465B6B'],
    cat: ['residential', 'commercial'],
  },
  haussmann: {
    primary: ['#E4DBC8', '#DCD2BE', '#EBE3D3'],
    accent: ['#475569', '#334155'],
    glass: ['#5B7285', '#475B6C'],
    cat: ['residential', 'commercial', 'hotel'],
  },
  machiya_timber: {
    primary: ['#5C402C', '#4F3625', '#6E4D36', '#7A5A42'],
    accent: ['#292524', '#1C1917'],
    glass: ['#F5D08A', '#D9B066'],
    cat: ['residential', 'commercial'],
  },
  contemporary_sculpted: {
    primary: ['#DCE3EA', '#CBD5E1', '#E2E8F0'],
    accent: ['#475569', '#0F172A'],
    glass: ['#5F8CB0', '#4A7396'],
    cat: ['commercial', 'office', 'hotel'],
  },
};

const chunkCache = new Map<string, CityChunkData>();

export function clearChunkCache(): void {
  chunkCache.clear();
}

/**
 * Generates or retrieves a cached spatial city chunk containing context buildings,
 * street trees, streetlights, benches, and hydrants aligned to roads and terrain.
 */
export function getOrGenerateCityChunk(city: CityDefinition, cx: number, cz: number): CityChunkData {
  const fullKey = `${city.id}:${cx}:${cz}`;
  const cached = chunkCache.get(fullKey);
  if (cached) return cached;

  const size = city.chunkSizeMeters;
  const minX = cx * size - size * 0.5;
  const minZ = cz * size - size * 0.5;
  const rand = mulberry32(hashString(fullKey));

  const buildings: BuildingFootprint[] = [];
  const treePositions: CityChunkData['treePositions'] = [];
  const streetlightPositions: CityChunkData['streetlightPositions'] = [];
  const benchPositions: CityChunkData['benchPositions'] = [];
  const hydrantPositions: CityChunkData['hydrantPositions'] = [];

  const gridStep = city.id === 'kyoto' ? 28 : 38;

  for (let gx = minX + 16; gx < minX + size - 10; gx += gridStep) {
    for (let gz = minZ + 16; gz < minZ + size - 10; gz += gridStep) {
      const wx = gx + (rand() - 0.5) * 8;
      const wz = gz + (rand() - 0.5) * 8;

      if (Math.hypot(wx, wz) > city.worldRadiusMeters) continue;
      if (isPointInWater(wx, wz, city.waterZones, 14)) continue;

      const roadInfo = getNearestRoadInfo(wx, wz, city.roads);
      const inPark = isPointInPark(wx, wz, city, 4);

      if (inPark) {
        if (rand() < 0.78) {
          const y = getTerrainHeightAt(wx, wz, city.hills);
          treePositions.push({
            x: wx,
            y,
            z: wz,
            scale: 0.85 + rand() * 0.45,
            variant: Math.floor(rand() * 3),
          });
        }
        if (rand() < 0.25 && roadInfo.distance > 4) {
          benchPositions.push({
            x: wx + 3,
            y: getTerrainHeightAt(wx + 3, wz, city.hills),
            z: wz,
            rotY: rand() * Math.PI * 2,
          });
        }
        continue;
      }

      // Skip if directly on roadway or sidewalk curb
      if (roadInfo.distance < 11) {
        // Place sidewalk trees or streetlights near road edge
        if (roadInfo.onSidewalk && rand() < 0.35) {
          const y = getTerrainHeightAt(wx, wz, city.hills);
          treePositions.push({
            x: wx,
            y,
            z: wz,
            scale: 0.75 + rand() * 0.3,
            variant: Math.floor(rand() * 3),
          });
        }
        continue;
      }

      // Check proximity to verified landmarks
      if (overlapsLandmark(wx, wz, 24, city.landmarks)) continue;

      // Determine neighborhood & architectural style
      const coord = localToLatLng(wx, wz, city.origin);
      let chosenNeighborhood = city.neighborhoods[0];
      let bestDist = Infinity;
      for (const n of city.neighborhoods) {
        const nx = n.center.lng - coord.lng;
        const nz = n.center.lat - coord.lat;
        const d = Math.hypot(nx, nz);
        if (d < bestDist) {
          bestDist = d;
          chosenNeighborhood = n;
        }
      }

      const styles = chosenNeighborhood?.architecturalIdentity || ['modern_curtain_wall'];
      const style = styles[Math.floor(rand() * styles.length)];
      const palette = STYLE_PALETTES[style] || STYLE_PALETTES.modern_curtain_wall;

      // Align building rotation with nearest road direction if close, else neighborhood grid
      let rotationY = 0;
      if (roadInfo.road && roadInfo.road.points.length >= 2) {
        const p0 = roadInfo.road.points[0];
        const p1 = roadInfo.road.points[1];
        rotationY = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      }

      const width = city.id === 'kyoto' ? 12 + rand() * 10 : 18 + rand() * 14;
      const depth = city.id === 'kyoto' ? 12 + rand() * 10 : 18 + rand() * 14;
      const baseAvg = chosenNeighborhood?.averageHeightMeters ?? 28;
      const heightJitter = 0.55 + rand() * 0.95;
      const height = Math.max(8, Math.round(baseAvg * heightJitter));
      const floors = Math.max(2, Math.round(height / 3.6));

      const primaryColor = palette.primary[Math.floor(rand() * palette.primary.length)];
      const accentColor = palette.accent[Math.floor(rand() * palette.accent.length)];
      const glassTint = palette.glass[Math.floor(rand() * palette.glass.length)];
      const category = palette.cat[Math.floor(rand() * palette.cat.length)];

      // Verify bounding corners don't clip into nearby roads
      const cornerRadius = Math.hypot(width, depth) * 0.5;
      if (roadInfo.distance < cornerRadius + 2.5) continue;
      if (overlapsLandmark(wx, wz, cornerRadius + 4, city.landmarks)) continue;

      buildings.push({
        id: `proc-${cx}-${cz}-${buildings.length}`,
        name: `${chosenNeighborhood?.name || city.name} Block ${buildings.length + 1}`,
        category,
        style,
        center: coord,
        localX: wx,
        localZ: wz,
        width,
        depth,
        height,
        rotationY,
        floors,
        description: `Procedural ${style.replace(/_/g, ' ')} urban infill structure matching ${chosenNeighborhood?.name || city.name} scale and proportions.`,
        dataOrigin: 'procedural_infill',
        primaryColor,
        accentColor,
        glassTint,
        chunkKey: `${cx}:${cz}`,
      });
    }
  }

  // Generate streetlights & hydrants along roads that pass through this chunk
  for (const road of city.roads) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const segLen = Math.hypot(b.x - a.x, b.z - a.z);
      if (segLen < 1) continue;
      const dirX = (b.x - a.x) / segLen;
      const dirZ = (b.z - a.z) / segLen;
      const perpX = -dirZ;
      const perpZ = dirX;
      const rotY = Math.atan2(dirX, dirZ);

      const step = 42;
      for (let d = 15; d < segLen - 10; d += step) {
        const px = a.x + dirX * d;
        const pz = a.z + dirZ * d;
        const side = Math.floor(d / step) % 2 === 0 ? 1 : -1;
        const offset = road.widthMeters * 0.5 + 1.4;
        const lx = px + perpX * offset * side;
        const lz = pz + perpZ * offset * side;

        if (lx >= minX && lx < minX + size && lz >= minZ && lz < minZ + size) {
          if (!isPointInWater(lx, lz, city.waterZones, 2)) {
            const ly = getTerrainHeightAt(lx, lz, city.hills);
            streetlightPositions.push({
              x: lx,
              y: ly,
              z: lz,
              rotY: side > 0 ? rotY + Math.PI * 0.5 : rotY - Math.PI * 0.5,
            });
            if (Math.floor(d / step) % 4 === 0) {
              hydrantPositions.push({ x: lx + dirX * 2.5, y: ly, z: lz + dirZ * 2.5 });
            }
          }
        }
      }
    }
  }

  const chunkData: CityChunkData = {
    chunkKey: `${cx}:${cz}`,
    cx,
    cz,
    buildings,
    treePositions,
    streetlightPositions,
    benchPositions,
    hydrantPositions,
  };

  if (chunkCache.size > 80) {
    const firstKey = chunkCache.keys().next().value;
    if (firstKey) chunkCache.delete(firstKey);
  }
  chunkCache.set(fullKey, chunkData);

  return chunkData;
}
