import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { CityDefinition, RoadSegment, TimeOfDay } from '../../types/city';
import { getTerrainHeightAt, mulberry32 } from '../../utils/geo';

interface TrafficAndPedestriansProps {
  city: CityDefinition;
  trafficCount: number;
  pedestrianCount: number;
  timeOfDay: TimeOfDay;
}

interface VehicleAgent {
  road: RoadSegment;
  segmentIdx: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  laneOffset: number;
  color: string;
}

interface PedestrianAgent {
  road: RoadSegment;
  segmentIdx: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  sidewalkOffset: number;
  shirtColor: string;
  phase: number;
}

const CAR_COLORS = ['#dc2626', '#2563eb', '#e2e8f0', '#334155', '#d97706', '#0d9488', '#4f46e5'];
const SHIRT_COLORS = ['#e11d48', '#0284c7', '#16a34a', '#d97706', '#9333ea', '#cbd5e1', '#475569'];

export function TrafficAndPedestrians({
  city,
  trafficCount,
  pedestrianCount,
  timeOfDay,
}: TrafficAndPedestriansProps) {
  const vehicleGroupRefs = useRef<Array<THREE.Group | null>>([]);
  const pedGroupRefs = useRef<Array<THREE.Group | null>>([]);

  const validRoads = useMemo(
    () => city.roads.filter((r) => r.points.length >= 2),
    [city.roads],
  );

  const vehicles = useMemo<VehicleAgent[]>(() => {
    if (validRoads.length === 0 || trafficCount <= 0) return [];
    const rand = mulberry32(city.id.length * 9173 + trafficCount);
    const out: VehicleAgent[] = [];
    for (let i = 0; i < trafficCount; i++) {
      const road = validRoads[i % validRoads.length];
      const segIdx = Math.floor(rand() * (road.points.length - 1));
      const dir: 1 | -1 = rand() > 0.5 ? 1 : -1;
      out.push({
        road,
        segmentIdx: segIdx,
        t: rand(),
        dir,
        speed: 9 + rand() * 5.5,
        laneOffset: (road.widthMeters * 0.24) * dir,
        color: CAR_COLORS[i % CAR_COLORS.length],
      });
    }
    return out;
  }, [validRoads, trafficCount, city.id]);

  const pedestrians = useMemo<PedestrianAgent[]>(() => {
    if (validRoads.length === 0 || pedestrianCount <= 0) return [];
    const rand = mulberry32(city.id.length * 4219 + pedestrianCount);
    const out: PedestrianAgent[] = [];
    for (let i = 0; i < pedestrianCount; i++) {
      const road = validRoads[i % validRoads.length];
      const segIdx = Math.floor(rand() * (road.points.length - 1));
      const dir: 1 | -1 = rand() > 0.5 ? 1 : -1;
      const side = rand() > 0.5 ? 1 : -1;
      out.push({
        road,
        segmentIdx: segIdx,
        t: rand(),
        dir,
        speed: 1.25 + rand() * 0.55,
        sidewalkOffset: (road.widthMeters * 0.5 + 1.8) * side,
        shirtColor: SHIRT_COLORS[i % SHIRT_COLORS.length],
        phase: rand() * Math.PI * 2,
      });
    }
    return out;
  }, [validRoads, pedestrianCount, city.id]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const elapsed = state.clock.elapsedTime;

    // Advance road-aware traffic vehicles
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const grp = vehicleGroupRefs.current[i];
      if (!grp) continue;

      const pts = v.road.points;
      const a = pts[v.segmentIdx];
      const b = pts[v.segmentIdx + 1];
      if (!a || !b) continue;

      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const segLen = Math.hypot(dx, dz) || 1;

      v.t += (v.dir * v.speed * dt) / segLen;

      if (v.t >= 1) {
        if (v.segmentIdx < pts.length - 2) {
          v.segmentIdx += 1;
          v.t = 0;
        } else {
          v.dir = -1;
          v.laneOffset = -v.laneOffset;
          v.t = 1;
        }
      } else if (v.t <= 0) {
        if (v.segmentIdx > 0) {
          v.segmentIdx -= 1;
          v.t = 1;
        } else {
          v.dir = 1;
          v.laneOffset = -v.laneOffset;
          v.t = 0;
        }
      }

      const dirX = dx / segLen;
      const dirZ = dz / segLen;
      const perpX = -dirZ;
      const perpZ = dirX;

      const wx = a.x + dx * v.t + perpX * v.laneOffset;
      const wz = a.z + dz * v.t + perpZ * v.laneOffset;
      const wy = getTerrainHeightAt(wx, wz, city.hills) + 0.3;

      grp.position.set(wx, wy, wz);
      grp.rotation.y = Math.atan2(dx * v.dir, dz * v.dir);
    }

    // Advance sidewalk pedestrians with subtle stride bob
    for (let i = 0; i < pedestrians.length; i++) {
      const p = pedestrians[i];
      const grp = pedGroupRefs.current[i];
      if (!grp) continue;

      const pts = p.road.points;
      const a = pts[p.segmentIdx];
      const b = pts[p.segmentIdx + 1];
      if (!a || !b) continue;

      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const segLen = Math.hypot(dx, dz) || 1;

      p.t += (p.dir * p.speed * dt) / segLen;

      if (p.t >= 1) {
        if (p.segmentIdx < pts.length - 2) {
          p.segmentIdx += 1;
          p.t = 0;
        } else {
          p.dir = -1;
          p.t = 1;
        }
      } else if (p.t <= 0) {
        if (p.segmentIdx > 0) {
          p.segmentIdx -= 1;
          p.t = 1;
        } else {
          p.dir = 1;
          p.t = 0;
        }
      }

      const dirX = dx / segLen;
      const dirZ = dz / segLen;
      const perpX = -dirZ;
      const perpZ = dirX;

      const wx = a.x + dx * p.t + perpX * p.sidewalkOffset;
      const wz = a.z + dz * p.t + perpZ * p.sidewalkOffset;
      const bob = Math.abs(Math.sin(elapsed * 5.2 + p.phase)) * 0.08;
      const wy = getTerrainHeightAt(wx, wz, city.hills) + 0.24 + bob;

      grp.position.set(wx, wy, wz);
      grp.rotation.y = Math.atan2(dx * p.dir, dz * p.dir);
    }
  });

  const lightsOn = timeOfDay === 'night' || timeOfDay === 'sunset';

  return (
    <group>
      {/* Traffic Vehicles */}
      {vehicles.map((v, idx) => (
        <group
          key={`veh-${idx}`}
          ref={(el) => {
            vehicleGroupRefs.current[idx] = el;
          }}
        >
          {/* Lower body */}
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[1.9, 0.68, 4.3]} />
            <meshStandardMaterial color={v.color} roughness={0.28} metalness={0.55} />
          </mesh>
          {/* Greenhouse glass cabin */}
          <mesh position={[0, 1.1, -0.15]} castShadow>
            <boxGeometry args={[1.62, 0.55, 2.2]} />
            <meshStandardMaterial color="#1e293b" roughness={0.12} metalness={0.6} />
          </mesh>
          {/* 4 Wheels */}
          {[
            [-0.9, 0.34, 1.3],
            [0.9, 0.34, 1.3],
            [-0.9, 0.34, -1.3],
            [0.9, 0.34, -1.3],
          ].map((wp, wIdx) => (
            <mesh key={wIdx} position={wp as [number, number, number]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.34, 0.34, 0.24, 12]} />
              <meshStandardMaterial color="#111827" roughness={0.85} />
            </mesh>
          ))}
          {/* Headlights */}
          <mesh position={[-0.62, 0.56, 2.17]}>
            <boxGeometry args={[0.36, 0.16, 0.05]} />
            <meshStandardMaterial
              color="#fef9c3"
              emissive="#fef08a"
              emissiveIntensity={lightsOn ? 2.5 : 0.15}
            />
          </mesh>
          <mesh position={[0.62, 0.56, 2.17]}>
            <boxGeometry args={[0.36, 0.16, 0.05]} />
            <meshStandardMaterial
              color="#fef9c3"
              emissive="#fef08a"
              emissiveIntensity={lightsOn ? 2.5 : 0.15}
            />
          </mesh>
          {/* Taillights */}
          <mesh position={[-0.62, 0.58, -2.17]}>
            <boxGeometry args={[0.38, 0.15, 0.05]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={lightsOn ? 2.0 : 0.3} />
          </mesh>
          <mesh position={[0.62, 0.58, -2.17]}>
            <boxGeometry args={[0.38, 0.15, 0.05]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={lightsOn ? 2.0 : 0.3} />
          </mesh>
        </group>
      ))}

      {/* Sidewalk Pedestrians */}
      {pedestrians.map((p, idx) => (
        <group
          key={`ped-${idx}`}
          ref={(el) => {
            pedGroupRefs.current[idx] = el;
          }}
        >
          {/* Legs */}
          <mesh position={[-0.12, 0.42, 0]} castShadow>
            <boxGeometry args={[0.16, 0.84, 0.18]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>
          <mesh position={[0.12, 0.42, 0]} castShadow>
            <boxGeometry args={[0.16, 0.84, 0.18]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>
          {/* Torso */}
          <mesh position={[0, 1.1, 0]} castShadow>
            <boxGeometry args={[0.44, 0.62, 0.24]} />
            <meshStandardMaterial color={p.shirtColor} roughness={0.78} />
          </mesh>
          {/* Head */}
          <mesh position={[0, 1.58, 0]} castShadow>
            <sphereGeometry args={[0.17, 10, 10]} />
            <meshStandardMaterial color="#e5b899" roughness={0.65} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
