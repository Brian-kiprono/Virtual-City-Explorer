import { useMemo, useState } from 'react';
import * as THREE from 'three';
import type { BuildingFootprint, CityChunkData, CityDefinition, TimeOfDay } from '../../types/city';
import { getTerrainHeightAt } from '../../utils/geo';
import { getFacadeTextures, getNightWindowIntensity } from '../../engine/rendering/materials';

interface BuildingsAndChunksProps {
  city: CityDefinition;
  chunks: CityChunkData[];
  timeOfDay: TimeOfDay;
  selectedBuildingId?: string | null;
  onSelectBuilding: (b: BuildingFootprint) => void;
}

function ProceduralBuilding({
  b,
  yBase,
  emissiveIntensity,
  isSelected,
  onSelect,
}: {
  b: BuildingFootprint;
  yBase: number;
  emissiveIntensity: number;
  isSelected: boolean;
  onSelect: (b: BuildingFootprint) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const textures = useMemo(
    () => getFacadeTextures(b.style, b.primaryColor, b.glassTint),
    [b.style, b.primaryColor, b.glassTint],
  );

  const podiumH = Math.min(5.2, b.height * 0.22);
  const shaftH = Math.max(4, b.height - podiumH);
  const hasMansard = b.style === 'haussmann' || b.style === 'beaux_arts';
  const hasTiledRoof = b.style === 'machiya_timber';
  const hasSetbackCrown = b.height > 48;

  return (
    <group
      position={[b.localX, yBase, b.localZ]}
      rotation={[0, b.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(b);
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
      {/* Street-level architectural podium / storefront base */}
      <mesh position={[0, podiumH * 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.width + 0.6, podiumH, b.depth + 0.6]} />
        <meshStandardMaterial
          color={b.accentColor}
          roughness={0.75}
          metalness={0.12}
          emissive={isSelected ? '#38bdf8' : hovered ? '#f59e0b' : '#000000'}
          emissiveIntensity={isSelected ? 0.35 : hovered ? 0.2 : 0}
        />
      </mesh>

      {/* Main architectural facade shaft */}
      <mesh position={[0, podiumH + shaftH * 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[b.width, shaftH, b.depth]} />
        <meshStandardMaterial
          map={textures.map}
          roughnessMap={textures.roughnessMap}
          emissiveMap={textures.emissiveMap}
          emissive="#fde68a"
          emissiveIntensity={emissiveIntensity}
          roughness={b.style === 'modern_curtain_wall' ? 0.32 : 0.72}
          metalness={b.style === 'modern_curtain_wall' ? 0.48 : 0.1}
        />
      </mesh>

      {/* Roofline cornice or pitched architectural crown */}
      {hasTiledRoof ? (
        <mesh position={[0, b.height + 1.6, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[Math.max(b.width, b.depth) * 0.78, 3.6, 4]} />
          <meshStandardMaterial color="#27272a" roughness={0.78} />
        </mesh>
      ) : hasMansard ? (
        <mesh position={[0, b.height + 1.8, 0]} castShadow>
          <boxGeometry args={[b.width * 0.92, 3.6, b.depth * 0.92]} />
          <meshStandardMaterial color="#475569" roughness={0.62} metalness={0.22} />
        </mesh>
      ) : hasSetbackCrown ? (
        <group position={[0, b.height, 0]}>
          <mesh position={[0, 3.5, 0]} castShadow>
            <boxGeometry args={[b.width * 0.65, 7, b.depth * 0.65]} />
            <meshStandardMaterial color={b.accentColor} roughness={0.45} metalness={0.4} />
          </mesh>
          <mesh position={[0, 9.5, 0]}>
            <cylinderGeometry args={[0.2, 0.35, 6, 8]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
          </mesh>
        </group>
      ) : (
        /* Rooftop mechanical penthouse & parapet trim */
        <group position={[0, b.height, 0]}>
          <mesh position={[0, 0.35, 0]}>
            <boxGeometry args={[b.width + 0.4, 0.7, b.depth + 0.4]} />
            <meshStandardMaterial color={b.accentColor} roughness={0.7} />
          </mesh>
          <mesh position={[b.width * 0.18, 1.3, -b.depth * 0.15]}>
            <boxGeometry args={[b.width * 0.28, 1.6, b.depth * 0.28]} />
            <meshStandardMaterial color="#64748b" roughness={0.6} metalness={0.3} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function HeroLandmarkMesh({
  lm,
  yBase,
  emissiveIntensity,
  isSelected,
  onSelect,
}: {
  lm: BuildingFootprint;
  yBase: number;
  emissiveIntensity: number;
  isSelected: boolean;
  onSelect: (b: BuildingFootprint) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const textures = useMemo(
    () => getFacadeTextures(lm.style, lm.primaryColor, lm.glassTint),
    [lm.style, lm.primaryColor, lm.glassTint],
  );

  const highlightEmissive = isSelected ? '#38bdf8' : hovered ? '#f59e0b' : '#000000';
  const highlightPower = isSelected ? 0.32 : hovered ? 0.18 : 0;

  return (
    <group
      position={[lm.localX, yBase, lm.localZ]}
      rotation={[0, lm.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(lm);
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
      {/* Selection ring on ground */}
      {(isSelected || hovered) && (
        <mesh position={[0, 0.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(lm.width, lm.depth) * 0.65, Math.max(lm.width, lm.depth) * 0.72, 32]} />
          <meshBasicMaterial color={isSelected ? '#38bdf8' : '#f59e0b'} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Custom Composite Architecture by Landmark ID */}
      {lm.id === 'sf-ferry-building' && (
        <group>
          {/* Main 2-story Beaux-Arts Nave */}
          <mesh position={[0, 7, 0]} castShadow receiveShadow>
            <boxGeometry args={[22, 14, 126]} />
            <meshStandardMaterial
              map={textures.map}
              color="#ded6c6"
              roughness={0.72}
              emissive={highlightEmissive}
              emissiveIntensity={highlightPower}
            />
          </mesh>
          {/* Skylight ridge roof */}
          <mesh position={[0, 15.5, 0]} castShadow>
            <boxGeometry args={[12, 3.2, 122]} />
            <meshStandardMaterial color="#8faec4" roughness={0.25} metalness={0.4} />
          </mesh>
          {/* Arched Front Colonnade Piers */}
          {[-48, -32, -16, 16, 32, 48].map((zOff, i) => (
            <mesh key={i} position={[-11.5, 5.5, zOff]} castShadow>
              <boxGeometry args={[2.2, 11, 2.2]} />
              <meshStandardMaterial color="#cfc5b3" roughness={0.78} />
            </mesh>
          ))}
          {/* Central Clock Tower Shaft */}
          <mesh position={[-2, 29, 0]} castShadow receiveShadow>
            <boxGeometry args={[12.5, 44, 12.5]} />
            <meshStandardMaterial color="#e2dacb" roughness={0.7} />
          </mesh>
          {/* Clock Faces (West & East) */}
          {[-6.4, 6.4].map((xFace, idx) => (
            <mesh key={idx} position={[xFace - 2, 39, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[3.1, 3.1, 0.4, 24]} />
              <meshStandardMaterial
                color="#fffbeb"
                emissive="#fde68a"
                emissiveIntensity={emissiveIntensity > 0.2 ? 1.4 : 0.2}
              />
            </mesh>
          ))}
          {/* Belfry Arcade & Cupola Lantern */}
          <mesh position={[-2, 56, 0]} castShadow>
            <cylinderGeometry args={[4.4, 5.2, 12, 8]} />
            <meshStandardMaterial color="#d6cebf" roughness={0.68} />
          </mesh>
          <mesh position={[-2, 66, 0]} castShadow>
            <coneGeometry args={[4.2, 10, 8]} />
            <meshStandardMaterial color="#78716c" roughness={0.5} metalness={0.35} />
          </mesh>
          <mesh position={[-2, 73, 0]}>
            <cylinderGeometry args={[0.15, 0.2, 7, 6]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      )}

      {lm.id === 'sf-transamerica' && (
        <group>
          {/* Seismic Space-Frame Base Colonnade */}
          <mesh position={[0, 9, 0]} castShadow receiveShadow>
            <boxGeometry args={[46, 18, 46]} />
            <meshStandardMaterial color="#d6d3cd" roughness={0.65} />
          </mesh>
          {/* Main Tapered 4-Sided Quartz Pyramid */}
          <mesh position={[0, 125, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
            <coneGeometry args={[31, 215, 4]} />
            <meshStandardMaterial
              map={textures.map}
              emissiveMap={textures.emissiveMap}
              emissive="#fde68a"
              emissiveIntensity={emissiveIntensity}
              color="#ebe8e1"
              roughness={0.55}
              metalness={0.18}
            />
          </mesh>
          {/* Iconic Twin Structural Elevator Wings */}
          <mesh position={[-13, 102, 0]} castShadow>
            <boxGeometry args={[7, 130, 11]} />
            <meshStandardMaterial color="#dfdcd4" roughness={0.6} />
          </mesh>
          <mesh position={[13, 102, 0]} castShadow>
            <boxGeometry args={[7, 130, 11]} />
            <meshStandardMaterial color="#dfdcd4" roughness={0.6} />
          </mesh>
          {/* Illuminated Aluminum Crown Beacon */}
          <mesh position={[0, 240, 0]}>
            <coneGeometry args={[3.5, 40, 4]} />
            <meshStandardMaterial
              color="#e2e8f0"
              emissive="#f8fafc"
              emissiveIntensity={emissiveIntensity > 0.2 ? 1.5 : 0.15}
              metalness={0.75}
              roughness={0.2}
            />
          </mesh>
        </group>
      )}

      {lm.id === 'sf-salesforce-tower' && (
        <group>
          {/* Plaza Lobby Base */}
          <mesh position={[0, 14, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[23, 25, 28, 24]} />
            <meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.28} />
          </mesh>
          {/* Sculptural Tapered Glass Obelisk */}
          <mesh position={[0, 152, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[12.5, 22, 260, 24]} />
            <meshPhysicalMaterial
              map={textures.map}
              emissiveMap={textures.emissiveMap}
              emissive="#bae6fd"
              emissiveIntensity={emissiveIntensity * 0.9}
              color="#9fc4e0"
              roughness={0.18}
              metalness={0.62}
              clearcoat={0.9}
            />
          </mesh>
          {/* Top Perforated LED Sculpture Crown */}
          <mesh position={[0, 304, 0]}>
            <cylinderGeometry args={[4.5, 12.5, 44, 24]} />
            <meshStandardMaterial
              color="#bae6fd"
              emissive="#38bdf8"
              emissiveIntensity={emissiveIntensity > 0.2 ? 1.8 : 0.35}
              roughness={0.2}
              metalness={0.5}
            />
          </mesh>
        </group>
      )}

      {lm.id === 'sf-coit-tower' && (
        <group>
          {/* Telegraph Hill Stone Plinth */}
          <mesh position={[0, 3.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[24, 7, 24]} />
            <meshStandardMaterial color="#b8afa0" roughness={0.82} />
          </mesh>
          {/* Main Fluted Art Deco Concrete Column */}
          <mesh position={[0, 31, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[5.8, 7.2, 50, 16]} />
            <meshStandardMaterial color="#e3ddd1" roughness={0.74} />
          </mesh>
          {/* Observation Lantern & Arched Gallery */}
          <mesh position={[0, 58, 0]} castShadow>
            <cylinderGeometry args={[5.2, 5.2, 8, 12]} />
            <meshStandardMaterial
              color="#f1ece1"
              emissive="#fde68a"
              emissiveIntensity={emissiveIntensity > 0.2 ? 1.4 : 0.1}
              roughness={0.6}
            />
          </mesh>
          <mesh position={[0, 63, 0]}>
            <cylinderGeometry args={[3.5, 5.4, 3, 12]} />
            <meshStandardMaterial color="#a8a092" roughness={0.68} />
          </mesh>
        </group>
      )}

      {lm.id === 'sf-sfmoma' && (
        <group>
          {/* Botta Terracotta & Granite Lower Pavilion */}
          <mesh position={[-8, 16, 0]} castShadow receiveShadow>
            <boxGeometry args={[36, 32, 42]} />
            <meshStandardMaterial color="#9e3b2e" roughness={0.78} />
          </mesh>
          {/* Iconic Striped Cylindrical Skylight Oculus */}
          <mesh position={[-8, 34, 0]} rotation={[0, 0, 0]} castShadow>
            <cylinderGeometry args={[10.5, 10.5, 18, 24]} />
            <meshStandardMaterial color="#e5e7eb" roughness={0.45} />
          </mesh>
          {/* Snøhetta Rippled White FRP Expansion Wing */}
          <mesh position={[16, 20, -2]} castShadow receiveShadow>
            <boxGeometry args={[28, 40, 40]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.42} metalness={0.12} />
          </mesh>
        </group>
      )}

      {lm.id === 'paris-louvre-pyramid' && (
        <group>
          {/* Reflecting Pool Basin */}
          <mesh position={[0, 0.25, 0]} receiveShadow>
            <boxGeometry args={[46, 0.5, 46]} />
            <meshStandardMaterial color="#0f4c5c" roughness={0.1} metalness={0.35} />
          </mesh>
          {/* Iconic I.M. Pei Glass & Steel Pyramid */}
          <mesh position={[0, 11, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[24, 22, 4]} />
            <meshPhysicalMaterial
              color="#bae6fd"
              roughness={0.08}
              metalness={0.25}
              transparent
              opacity={0.62}
              clearcoat={1}
              emissive="#38bdf8"
              emissiveIntensity={emissiveIntensity * 0.45}
            />
          </mesh>
          {/* Wireframe space-frame ribs */}
          <mesh position={[0, 11.05, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[24.1, 22.1, 4]} />
            <meshBasicMaterial color="#94a3b8" wireframe />
          </mesh>
        </group>
      )}

      {lm.id === 'paris-notre-dame' && (
        <group>
          {/* Gothic Nave */}
          <mesh position={[0, 16, 8]} castShadow receiveShadow>
            <boxGeometry args={[42, 32, 92]} />
            <meshStandardMaterial color="#dfd5c3" roughness={0.78} />
          </mesh>
          {/* Pitched Lead Roof */}
          <mesh position={[0, 36, 8]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[18, 18, 88, 3]} />
            <meshStandardMaterial color="#475569" roughness={0.55} />
          </mesh>
          {/* Twin West Towers */}
          {[-12, 12].map((tx, idx) => (
            <mesh key={idx} position={[tx, 34.5, -42]} castShadow>
              <boxGeometry args={[14, 69, 16]} />
              <meshStandardMaterial color="#e5dccb" roughness={0.75} />
            </mesh>
          ))}
          {/* Rose Window */}
          <mesh position={[0, 26, -50.2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[6.5, 6.5, 0.6, 24]} />
            <meshStandardMaterial
              color="#6366f1"
              emissive="#f59e0b"
              emissiveIntensity={emissiveIntensity > 0.2 ? 1.2 : 0.2}
            />
          </mesh>
          {/* Central Spire */}
          <mesh position={[0, 58, 12]} castShadow>
            <coneGeometry args={[3.5, 42, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.4} roughness={0.45} />
          </mesh>
        </group>
      )}

      {lm.id === 'kyoto-yasaka-pagoda' && (
        <group>
          {/* Stone Sanctuary Base */}
          <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[17, 3, 17]} />
            <meshStandardMaterial color="#78716c" roughness={0.88} />
          </mesh>
          {/* Five Stacked Timber Tiers & Overhanging Kawara Roof Eaves */}
          {[0, 1, 2, 3, 4].map((tier) => {
            const scale = 1 - tier * 0.11;
            const y = 5.5 + tier * 7.2;
            return (
              <group key={tier} position={[0, y, 0]}>
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[11 * scale, 5.4, 11 * scale]} />
                  <meshStandardMaterial
                    color="#5c3a21"
                    roughness={0.82}
                    emissive="#f59e0b"
                    emissiveIntensity={emissiveIntensity * 0.2}
                  />
                </mesh>
                <mesh position={[0, 3.2, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                  <coneGeometry args={[11.8 * scale, 2.8, 4]} />
                  <meshStandardMaterial color="#27272a" roughness={0.7} />
                </mesh>
              </group>
            );
          })}
          {/* Bronze Sorin Finial */}
          <mesh position={[0, 44, 0]}>
            <cylinderGeometry args={[0.2, 0.55, 10, 8]} />
            <meshStandardMaterial color="#d97706" metalness={0.85} roughness={0.25} />
          </mesh>
        </group>
      )}

      {/* Generic high-detail fallback for any remaining verified landmarks */}
      {![
        'sf-ferry-building',
        'sf-transamerica',
        'sf-salesforce-tower',
        'sf-coit-tower',
        'sf-sfmoma',
        'paris-louvre-pyramid',
        'paris-notre-dame',
        'kyoto-yasaka-pagoda',
      ].includes(lm.id) && (
        <group>
          <mesh position={[0, lm.height * 0.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[lm.width, lm.height, lm.depth]} />
            <meshStandardMaterial
              map={textures.map}
              roughnessMap={textures.roughnessMap}
              emissiveMap={textures.emissiveMap}
              emissive="#fde68a"
              emissiveIntensity={emissiveIntensity}
              roughness={0.48}
              metalness={0.25}
            />
          </mesh>
          <mesh position={[0, lm.height + 1.5, 0]}>
            <boxGeometry args={[lm.width * 0.72, 3, lm.depth * 0.72]} />
            <meshStandardMaterial color={lm.accentColor} roughness={0.55} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function BuildingsAndChunks({
  city,
  chunks,
  timeOfDay,
  selectedBuildingId,
  onSelectBuilding,
}: BuildingsAndChunksProps) {
  const emissiveIntensity = getNightWindowIntensity(timeOfDay);

  // Deduplicate trees & streetlights across active chunks for batched instanced rendering
  const allTrees = useMemo(() => chunks.flatMap((c) => c.treePositions), [chunks]);
  const allLights = useMemo(() => chunks.flatMap((c) => c.streetlightPositions), [chunks]);

  return (
    <group>
      {/* Verified Hero Landmarks */}
      {city.landmarks.map((lm) => (
        <HeroLandmarkMesh
          key={lm.id}
          lm={lm}
          yBase={getTerrainHeightAt(lm.localX, lm.localZ, city.hills)}
          emissiveIntensity={emissiveIntensity}
          isSelected={selectedBuildingId === lm.id}
          onSelect={onSelectBuilding}
        />
      ))}

      {/* Streamed Chunk Context Buildings */}
      {chunks.map((chunk) => (
        <group key={chunk.chunkKey}>
          {chunk.buildings.map((b) => (
            <ProceduralBuilding
              key={b.id}
              b={b}
              yBase={getTerrainHeightAt(b.localX, b.localZ, city.hills)}
              emissiveIntensity={emissiveIntensity}
              isSelected={selectedBuildingId === b.id}
              onSelect={onSelectBuilding}
            />
          ))}
        </group>
      ))}

      {/* Streetlights */}
      {allLights.map((light, idx) => (
        <group key={`sl-${idx}`} position={[light.x, light.y, light.z]} rotation={[0, light.rotY, 0]}>
          <mesh position={[0, 3.2, 0]} castShadow={false}>
            <cylinderGeometry args={[0.1, 0.14, 6.4, 6]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0.7, 6.2, 0]}>
            <boxGeometry args={[1.5, 0.16, 0.35]} />
            <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[1.15, 6.08, 0]}>
            <boxGeometry args={[0.5, 0.1, 0.26]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#fde68a"
              emissiveIntensity={timeOfDay === 'night' ? 2.4 : timeOfDay === 'sunset' ? 1.1 : 0.05}
            />
          </mesh>
        </group>
      ))}

      {/* Varied Composite Urban Trees */}
      {allTrees.map((t, idx) => (
        <group key={`tr-${idx}`} position={[t.x, t.y, t.z]} scale={t.scale}>
          <mesh position={[0, 1.8, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.3, 3.6, 7]} />
            <meshStandardMaterial color="#5c4033" roughness={0.9} />
          </mesh>
          <mesh position={[0, 4.4, 0]} castShadow>
            <dodecahedronGeometry args={[t.variant === 1 ? 2.1 : 2.5, 1]} />
            <meshStandardMaterial
              color={
                city.id === 'kyoto' && t.variant === 2
                  ? '#f472b6' // Subtle Kyoto sakura blossom tree variant
                  : t.variant === 0
                  ? '#2f5e38'
                  : '#3a6e44'
              }
              roughness={0.88}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
