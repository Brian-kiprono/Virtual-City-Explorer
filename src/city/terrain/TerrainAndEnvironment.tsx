import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { CityDefinition, TimeOfDay } from '../../types/city';
import { getTerrainHeightAt } from '../../utils/geo';
import { getGrassTexture, getSidewalkTexture } from '../../engine/rendering/materials';

interface TerrainAndEnvironmentProps {
  city: CityDefinition;
  timeOfDay: TimeOfDay;
}

export function TerrainAndEnvironment({ city, timeOfDay }: TerrainAndEnvironmentProps) {
  const waterMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const shaderTimeRef = useRef({ value: 0 });

  const grassTex = useMemo(() => getGrassTexture(), []);
  const sidewalkTex = useMemo(() => getSidewalkTexture(), []);

  // Build displaced terrain geometry matching city hills
  const terrainGeo = useMemo(() => {
    const size = city.worldRadiusMeters * 2.4;
    const segments = 96;
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const urbanBase = new THREE.Color('#2d333b');
    const hillGrass = new THREE.Color('#35563b');
    const tmpColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = getTerrainHeightAt(x, z, city.hills);
      pos.setY(i, h - 0.08);

      const hillFactor = Math.min(1, h / 18);
      tmpColor.copy(urbanBase).lerp(hillGrass, hillFactor * 0.85);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [city]);

  // Custom animated PBR water material via onBeforeCompile
  const waterMaterial = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(city.themePalette.waterTint),
      roughness: 0.14,
      metalness: 0.15,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      reflectivity: 0.9,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = shaderTimeRef.current;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float wave1 = sin(position.x * 0.07 + uTime * 1.4) * 0.18;
          float wave2 = cos(position.y * 0.09 - uTime * 1.1) * 0.14;
          transformed.z += wave1 + wave2;`,
        );
    };
    waterMatRef.current = mat;
    return mat;
  }, [city.themePalette.waterTint]);

  useEffect(() => {
    return () => {
      terrainGeo.dispose();
      waterMaterial.dispose();
    };
  }, [terrainGeo, waterMaterial]);

  useFrame((_, delta) => {
    shaderTimeRef.current.value += Math.min(delta, 0.05);
  });

  const isNight = timeOfDay === 'night';

  return (
    <group>
      {/* Main Sculpted City Ground Terrain */}
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial
          vertexColors
          roughness={0.92}
          metalness={0.04}
        />
      </mesh>

      {/* Water Bodies (San Francisco Bay, Seine River, Kamo River) */}
      {city.waterZones.map((w) => (
        <mesh
          key={w.id}
          position={[w.centerX, w.waterLevelY, w.centerZ]}
          rotation={[-Math.PI / 2, 0, w.rotationY || 0]}
          material={waterMaterial}
          receiveShadow
        >
          <planeGeometry args={[w.width, w.depth, 48, 48]} />
        </mesh>
      ))}

      {/* Waterfront Seawall & Piers for San Francisco */}
      {city.id === 'san-francisco' && (
        <group>
          {/* Embarcadero Seawall Promenade Edge */}
          <mesh position={[126, -0.7, 0]} rotation={[0, -0.22, 0]} receiveShadow>
            <boxGeometry args={[18, 2.2, 2200]} />
            <meshStandardMaterial map={sidewalkTex} color="#9ca3af" roughness={0.85} />
          </mesh>
          {/* Pier 7 Wooden Promenade */}
          <mesh position={[92, -0.2, -325]} rotation={[0, 1.35, 0]} receiveShadow castShadow>
            <boxGeometry args={[14, 1.4, 170]} />
            <meshStandardMaterial color="#7c5b43" roughness={0.88} />
          </mesh>
          {/* Pier 1 / Pier 3 / Pier 5 timber aprons */}
          {[-120, -210, -450].map((pz, idx) => (
            <mesh
              key={idx}
              position={[110 + idx * 14, -0.4, pz]}
              rotation={[0, 1.35, 0]}
              receiveShadow
            >
              <boxGeometry args={[28, 1.2, 115]} />
              <meshStandardMaterial color="#64748b" roughness={0.85} />
            </mesh>
          ))}
        </group>
      )}

      {/* Parks, Plazas, Fountains & Urban Monuments */}
      {city.parks.map((park) => {
        const py = getTerrainHeightAt(park.localX, park.localZ, city.hills);
        return (
          <group
            key={park.id}
            position={[park.localX, py + 0.08, park.localZ]}
            rotation={[0, park.rotationY || 0, 0]}
          >
            {/* Lush grass / landscaped lawn */}
            <mesh receiveShadow>
              <boxGeometry args={[park.width, 0.2, park.depth]} />
              <meshStandardMaterial map={grassTex} roughness={0.95} />
            </mesh>

            {/* Cross walkway */}
            <mesh position={[0, 0.12, 0]} receiveShadow>
              <boxGeometry args={[park.width * 0.92, 0.06, 5.5]} />
              <meshStandardMaterial map={sidewalkTex} color="#cbd5e1" roughness={0.82} />
            </mesh>

            {/* Plaza fountain */}
            {park.hasFountain && (
              <group position={[0, 0.25, 0]}>
                <mesh receiveShadow castShadow>
                  <cylinderGeometry args={[6.8, 7.4, 0.9, 24]} />
                  <meshStandardMaterial color="#94a3b8" roughness={0.6} />
                </mesh>
                <mesh position={[0, 0.35, 0]}>
                  <cylinderGeometry args={[6.0, 6.0, 0.3, 24]} />
                  <meshStandardMaterial color="#0ea5e9" roughness={0.12} metalness={0.2} />
                </mesh>
                <mesh position={[0, 1.4, 0]} castShadow>
                  <cylinderGeometry args={[0.9, 1.4, 2.4, 16]} />
                  <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
                </mesh>
                {isNight && <pointLight position={[0, 2.4, 0]} color="#38bdf8" intensity={6} distance={28} />}
              </group>
            )}

            {/* Sculptural park monument (e.g. Cupid's Span / Obelisk) */}
            {park.hasMonument && (
              <group position={[0, 0.2, 0]}>
                <mesh position={[0, 0.4, 0]} castShadow>
                  <boxGeometry args={[6, 0.8, 6]} />
                  <meshStandardMaterial color="#64748b" roughness={0.75} />
                </mesh>
                <mesh position={[0, 5.5, 0]} rotation={[0.35, 0.4, 0.2]} castShadow>
                  <torusGeometry args={[5.2, 0.45, 10, 24, Math.PI * 1.1]} />
                  <meshStandardMaterial color="#b91c1c" roughness={0.4} metalness={0.6} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}
