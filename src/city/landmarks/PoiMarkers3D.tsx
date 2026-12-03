import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import * as THREE from 'three';
import type { CityDefinition, PoiCategory, PointOfInterest } from '../../types/city';
import { getTerrainHeightAt } from '../../utils/geo';

interface PoiMarkers3DProps {
  city: CityDefinition;
  hiddenCategories: PoiCategory[];
  selectedPoiId?: string | null;
  onSelectPoi: (poi: PointOfInterest) => void;
  onEnterInterior: (interiorId: string) => void;
}

function PoiBeacon({
  poi,
  yBase,
  isSelected,
  onSelect,
  onEnterInterior,
}: {
  poi: PointOfInterest;
  yBase: number;
  isSelected: boolean;
  onSelect: (p: PointOfInterest) => void;
  onEnterInterior: (id: string) => void;
}) {
  const diamondRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((state) => {
    if (diamondRef.current) {
      diamondRef.current.rotation.y = state.clock.elapsedTime * 1.1;
      diamondRef.current.position.y = 4.2 + Math.sin(state.clock.elapsedTime * 2.2) * 0.35;
    }
  });

  const pinHeight = poi.heightMeters ? Math.min(poi.heightMeters + 12, 42) : 6.5;

  return (
    <group position={[poi.localX, yBase, poi.localZ]}>
      {/* Vertical beacon stem */}
      <mesh position={[0, pinHeight * 0.5, 0]}>
        <cylinderGeometry args={[0.08, 0.08, pinHeight, 6]} />
        <meshBasicMaterial color={poi.accentColor} transparent opacity={0.45} />
      </mesh>

      {/* Rotating interactive crystal marker */}
      <mesh
        ref={diamondRef}
        position={[0, pinHeight + 1.5, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(poi);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <octahedronGeometry args={[isSelected || hovered ? 2.1 : 1.5, 0]} />
        <meshStandardMaterial
          color={poi.accentColor}
          emissive={poi.accentColor}
          emissiveIntensity={isSelected || hovered ? 1.8 : 0.85}
          roughness={0.2}
          metalness={0.5}
        />
      </mesh>

      {/* Entrance doorway ring for buildings with explorable interiors */}
      {poi.hasInterior && poi.interiorId && (
        <group
          position={[-16, 0.25, 12]}
          onClick={(e) => {
            e.stopPropagation();
            onEnterInterior(poi.interiorId!);
          }}
        >
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.8, 2.35, 24]} />
            <meshBasicMaterial color="#fbbf24" side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 2.8, 8]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.4} />
          </mesh>
        </group>
      )}

      {/* Floating semantic label shown when selected or hovered */}
      {(isSelected || hovered) && (
        <Html position={[0, pinHeight + 5.5, 0]} center distanceFactor={65}>
          <div className="pointer-events-auto whitespace-nowrap rounded-lg border border-white/15 bg-slate-950/90 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
            <div className="flex items-center gap-2">
              <span>{poi.name}</span>
              {poi.hasInterior && poi.interiorId && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEnterInterior(poi.interiorId!);
                  }}
                  className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-semibold text-slate-950 hover:bg-amber-400"
                >
                  Enter
                </button>
              )}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

export function PoiMarkers3D({
  city,
  hiddenCategories,
  selectedPoiId,
  onSelectPoi,
  onEnterInterior,
}: PoiMarkers3DProps) {
  const visiblePois = city.pois.filter((p) => !hiddenCategories.includes(p.category));

  return (
    <group>
      {visiblePois.map((poi) => (
        <PoiBeacon
          key={poi.id}
          poi={poi}
          yBase={getTerrainHeightAt(poi.localX, poi.localZ, city.hills)}
          isSelected={selectedPoiId === poi.id}
          onSelect={onSelectPoi}
          onEnterInterior={onEnterInterior}
        />
      ))}
    </group>
  );
}
