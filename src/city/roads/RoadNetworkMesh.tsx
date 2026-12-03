import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { CityDefinition, NavigationRoute, TimeOfDay } from '../../types/city';
import { getTerrainHeightAt } from '../../utils/geo';
import { getAsphaltTexture, getSidewalkTexture } from '../../engine/rendering/materials';

interface RoadNetworkMeshProps {
  city: CityDefinition;
  timeOfDay: TimeOfDay;
  activeRoute: NavigationRoute | null;
}

interface RoadSegmentRender {
  id: string;
  midX: number;
  midY: number;
  midZ: number;
  length: number;
  width: number;
  rotY: number;
  lanes: number;
  hasMedian?: boolean;
  hasSidewalk: boolean;
}

export function RoadNetworkMesh({ city, timeOfDay, activeRoute }: RoadNetworkMeshProps) {
  const signalPhaseRef = useRef(0);
  const redLightRef = useRef<THREE.MeshStandardMaterial>(null);
  const greenLightRef = useRef<THREE.MeshStandardMaterial>(null);

  const asphaltTex = useMemo(() => getAsphaltTexture(), []);
  const sidewalkTex = useMemo(() => getSidewalkTexture(), []);

  const segments = useMemo(() => {
    const out: RoadSegmentRender[] = [];
    for (const road of city.roads) {
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 1) continue;
        const midX = (a.x + b.x) * 0.5;
        const midZ = (a.z + b.z) * 0.5;
        const hA = getTerrainHeightAt(a.x, a.z, city.hills);
        const hB = getTerrainHeightAt(b.x, b.z, city.hills);
        const midY = (hA + hB) * 0.5;
        const rotY = Math.atan2(dx, dz);

        out.push({
          id: `${road.id}-${i}`,
          midX,
          midY,
          midZ,
          length: len + road.widthMeters * 0.45,
          width: road.widthMeters,
          rotY,
          lanes: road.lanes,
          hasMedian: road.hasMedian,
          hasSidewalk: road.hasSidewalk,
        });
      }
    }
    return out;
  }, [city]);

  // Major intersection traffic signals
  const intersectionSignals = useMemo(() => {
    const pts: Array<{ x: number; y: number; z: number; rotY: number }> = [];
    for (let i = 0; i < Math.min(city.roads.length, 6); i++) {
      const road = city.roads[i];
      if (road.points.length >= 2) {
        const p = road.points[1];
        const prev = road.points[0];
        const dirX = p.x - prev.x;
        const dirZ = p.z - prev.z;
        const len = Math.hypot(dirX, dirZ) || 1;
        const perpX = -dirZ / len;
        const perpZ = dirX / len;
        const sx = p.x + perpX * (road.widthMeters * 0.5 + 1.5);
        const sz = p.z + perpZ * (road.widthMeters * 0.5 + 1.5);
        pts.push({
          x: sx,
          y: getTerrainHeightAt(sx, sz, city.hills),
          z: sz,
          rotY: Math.atan2(dirX, dirZ),
        });
      }
    }
    return pts;
  }, [city]);

  // Route guide 3D curve
  const routeTubeGeo = useMemo(() => {
    if (!activeRoute || activeRoute.localPoints.length < 2) return null;
    const vectors = activeRoute.localPoints.map((pt) => {
      const y = getTerrainHeightAt(pt.x, pt.z, city.hills) + 1.1;
      return new THREE.Vector3(pt.x, y, pt.z);
    });
    const curve = new THREE.CatmullRomCurve3(vectors);
    return new THREE.TubeGeometry(curve, Math.max(24, vectors.length * 6), 0.75, 8, false);
  }, [activeRoute, city.hills]);

  useFrame((_, delta) => {
    signalPhaseRef.current = (signalPhaseRef.current + delta) % 12;
    const isGreen = signalPhaseRef.current < 6;
    if (greenLightRef.current && redLightRef.current) {
      greenLightRef.current.emissiveIntensity = isGreen ? 2.2 : 0.1;
      redLightRef.current.emissiveIntensity = isGreen ? 0.1 : 2.2;
    }
  });

  const isNight = timeOfDay === 'night' || timeOfDay === 'sunset';

  return (
    <group>
      {segments.map((seg) => (
        <group key={seg.id} position={[seg.midX, seg.midY, seg.midZ]} rotation={[0, seg.rotY, 0]}>
          {/* Raised concrete sidewalk & curb */}
          {seg.hasSidewalk && (
            <mesh position={[0, 0.12, 0]} receiveShadow>
              <boxGeometry args={[seg.width + 6.5, 0.24, seg.length]} />
              <meshStandardMaterial map={sidewalkTex} roughness={0.86} />
            </mesh>
          )}

          {/* Asphalt roadbed */}
          <mesh position={[0, 0.24, 0]} receiveShadow>
            <boxGeometry args={[seg.width, 0.12, seg.length]} />
            <meshStandardMaterial
              map={asphaltTex}
              roughness={isNight ? 0.55 : 0.78}
              metalness={0.05}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>

          {/* Center yellow divider / landscaped median */}
          {seg.hasMedian ? (
            <mesh position={[0, 0.34, 0]} receiveShadow>
              <boxGeometry args={[1.8, 0.18, seg.length - 8]} />
              <meshStandardMaterial color="#4b5563" roughness={0.8} />
            </mesh>
          ) : (
            <mesh position={[0, 0.31, 0]}>
              <boxGeometry args={[0.24, 0.02, seg.length - 6]} />
              <meshStandardMaterial color="#eab308" roughness={0.6} />
            </mesh>
          )}

          {/* Pedestrian crosswalk bars near segment ends */}
          {[-seg.length * 0.42, seg.length * 0.42].map((cz, idx) => (
            <group key={idx} position={[0, 0.315, cz]}>
              {[-0.35, -0.18, 0, 0.18, 0.35].map((stripeX, sIdx) => (
                <mesh key={sIdx} position={[stripeX * seg.width, 0, 0]}>
                  <boxGeometry args={[0.9, 0.02, 2.8]} />
                  <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      ))}

      {/* Traffic signal poles */}
      {intersectionSignals.map((sig, idx) => (
        <group key={idx} position={[sig.x, sig.y, sig.z]} rotation={[0, sig.rotY, 0]}>
          <mesh position={[0, 2.8, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.18, 5.6, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[1.4, 5.4, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.1, 0.12, 3.0, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[2.2, 5.2, 0]}>
            <boxGeometry args={[0.55, 1.35, 0.45]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
          <mesh position={[2.2, 5.55, 0.25]}>
            <sphereGeometry args={[0.14, 8, 8]} />
            <meshStandardMaterial
              ref={idx === 0 ? redLightRef : undefined}
              color="#ef4444"
              emissive="#ef4444"
              emissiveIntensity={idx % 2 === 0 ? 1.8 : 0.15}
            />
          </mesh>
          <mesh position={[2.2, 4.9, 0.25]}>
            <sphereGeometry args={[0.14, 8, 8]} />
            <meshStandardMaterial
              ref={idx === 0 ? greenLightRef : undefined}
              color="#22c55e"
              emissive="#22c55e"
              emissiveIntensity={idx % 2 === 0 ? 0.15 : 1.8}
            />
          </mesh>
        </group>
      ))}

      {/* Active Navigation Route 3D Path Guide */}
      {routeTubeGeo && (
        <mesh geometry={routeTubeGeo}>
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0284c7"
            emissiveIntensity={1.6}
            roughness={0.25}
            transparent
            opacity={0.9}
          />
        </mesh>
      )}
    </group>
  );
}
