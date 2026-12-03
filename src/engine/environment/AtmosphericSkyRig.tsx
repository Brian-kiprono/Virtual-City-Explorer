import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { TimeOfDay, WeatherCondition } from '../../types/city';
import { playerTelemetry } from '../../stores/useExplorerStore';

interface AtmosphericSkyRigProps {
  timeOfDay: TimeOfDay;
  weather: WeatherCondition;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  rainCount: number;
  enableWeatherEffects: boolean;
  fogFar: number;
}

interface LightingPreset {
  skyColor: string;
  fogColor: string;
  sunColor: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fogDensity: number;
}

const PRESETS: Record<TimeOfDay, LightingPreset> = {
  morning: {
    skyColor: '#9ec5e8',
    fogColor: '#b7d4ec',
    sunColor: '#ffe1b5',
    sunIntensity: 2.1,
    sunPos: [280, 145, 160],
    hemiSky: '#c7e2ff',
    hemiGround: '#5d534a',
    hemiIntensity: 0.78,
    fogDensity: 0.0011,
  },
  afternoon: {
    skyColor: '#82b6e8',
    fogColor: '#a6cbe8',
    sunColor: '#fff5e4',
    sunIntensity: 2.6,
    sunPos: [190, 320, 140],
    hemiSky: '#b8dcff',
    hemiGround: '#4a4e54',
    hemiIntensity: 0.85,
    fogDensity: 0.00085,
  },
  sunset: {
    skyColor: '#483b5c',
    fogColor: '#9c5a55',
    sunColor: '#ff8a4c',
    sunIntensity: 1.9,
    sunPos: [-320, 65, 190],
    hemiSky: '#f4a282',
    hemiGround: '#2f2936',
    hemiIntensity: 0.68,
    fogDensity: 0.00145,
  },
  night: {
    skyColor: '#070b14',
    fogColor: '#0b1220',
    sunColor: '#9ab7e8',
    sunIntensity: 0.55,
    sunPos: [-160, 260, -180],
    hemiSky: '#243656',
    hemiGround: '#0d111a',
    hemiIntensity: 0.42,
    fogDensity: 0.0016,
  },
};

export function AtmosphericSkyRig({
  timeOfDay,
  weather,
  shadowsEnabled,
  shadowMapSize,
  rainCount,
  enableWeatherEffects,
  fogFar,
}: AtmosphericSkyRigProps) {
  const { gl, scene } = useThree();
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const rainPointsRef = useRef<THREE.Points>(null);

  const preset = PRESETS[timeOfDay];

  const fogMultiplier =
    weather === 'fog' ? 2.6 : weather === 'rain' ? 1.85 : weather === 'cloudy' ? 1.4 : 1.0;

  const effectiveSky = useMemo(() => {
    const c = new THREE.Color(preset.skyColor);
    if (weather === 'cloudy' || weather === 'rain') {
      c.lerp(new THREE.Color(timeOfDay === 'night' ? '#0f1626' : '#6c7a89'), 0.55);
    } else if (weather === 'fog') {
      c.lerp(new THREE.Color(timeOfDay === 'night' ? '#162033' : '#c6d1db'), 0.6);
    }
    return `#${c.getHexString()}`;
  }, [preset.skyColor, weather, timeOfDay]);

  const effectiveFog = useMemo(() => {
    const c = new THREE.Color(preset.fogColor);
    if (weather === 'cloudy' || weather === 'rain') {
      c.lerp(new THREE.Color(timeOfDay === 'night' ? '#111a2b' : '#7a8896'), 0.52);
    } else if (weather === 'fog') {
      c.lerp(new THREE.Color(timeOfDay === 'night' ? '#192336' : '#cfd8e3'), 0.68);
    }
    return `#${c.getHexString()}`;
  }, [preset.fogColor, weather, timeOfDay]);

  // Procedural studio / outdoor PMREM environment map for metallic & glass PBR reflections
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envScene = new RoomEnvironment();
    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = timeOfDay === 'night' ? 0.35 : 0.72;
    pmrem.dispose();

    return () => {
      envRT.dispose();
    };
  }, [gl, scene, timeOfDay]);

  useEffect(() => {
    scene.background = new THREE.Color(effectiveSky);
    scene.fog = new THREE.FogExp2(
      effectiveFog,
      (preset.fogDensity * fogMultiplier * 680) / Math.max(400, fogFar),
    );
  }, [scene, effectiveSky, effectiveFog, preset.fogDensity, fogMultiplier, fogFar]);

  // Pre-allocated starfield for night/sunset
  const starGeo = useMemo(() => {
    const count = 450;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = (0.12 + ((i * 29) % 100) / 130) * (Math.PI * 0.5);
      const r = 1650;
      positions[i * 3] = r * Math.cos(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) + 120;
      positions[i * 3 + 2] = r * Math.cos(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  // Pre-allocated rain particle buffer
  const rainGeo = useMemo(() => {
    const positions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      positions[i * 3] = (((i * 73) % 160) - 80);
      positions[i * 3 + 1] = ((i * 37) % 55);
      positions[i * 3 + 2] = (((i * 113) % 160) - 80);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [rainCount]);

  useEffect(() => {
    return () => {
      starGeo.dispose();
      rainGeo.dispose();
    };
  }, [starGeo, rainGeo]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    // Keep directional shadow frustum centered near the player
    if (dirLightRef.current) {
      const px = playerTelemetry.x;
      const pz = playerTelemetry.z;
      dirLightRef.current.position.set(
        px + preset.sunPos[0],
        preset.sunPos[1],
        pz + preset.sunPos[2],
      );
      dirLightRef.current.target.position.set(px, 0, pz);
      dirLightRef.current.target.updateMatrixWorld();
    }

    // Animate rain around the player with zero heap allocation
    if (rainPointsRef.current && weather === 'rain' && enableWeatherEffects) {
      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const fallSpeed = 38 * dt;
      for (let i = 0; i < rainCount; i++) {
        let y = arr[i * 3 + 1] - fallSpeed;
        if (y < 0) y = 52;
        arr[i * 3 + 1] = y;
      }
      posAttr.needsUpdate = true;
      rainPointsRef.current.position.set(playerTelemetry.x, playerTelemetry.y, playerTelemetry.z);
    }
  });

  const sunFactor =
    weather === 'clear' ? 1 : weather === 'cloudy' ? 0.55 : weather === 'rain' ? 0.42 : 0.48;

  return (
    <>
      <hemisphereLight
        args={[preset.hemiSky, preset.hemiGround, preset.hemiIntensity * (weather === 'clear' ? 1 : 0.85)]}
      />
      <directionalLight
        ref={dirLightRef}
        color={preset.sunColor}
        intensity={preset.sunIntensity * sunFactor}
        position={preset.sunPos}
        castShadow={shadowsEnabled}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={20}
        shadow-camera-far={950}
        shadow-camera-left={-190}
        shadow-camera-right={190}
        shadow-camera-top={190}
        shadow-camera-bottom={-190}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />

      {/* Visible Sun / Moon orb */}
      <mesh position={[preset.sunPos[0] * 3.5, preset.sunPos[1] * 3.5, preset.sunPos[2] * 3.5]}>
        <sphereGeometry args={[timeOfDay === 'night' ? 18 : 26, 20, 20]} />
        <meshBasicMaterial
          color={timeOfDay === 'night' ? '#dbeafe' : timeOfDay === 'sunset' ? '#fb923c' : '#fef3c7'}
          fog={false}
        />
      </mesh>

      {/* Stars at night / twilight */}
      {(timeOfDay === 'night' || timeOfDay === 'sunset') && weather === 'clear' && (
        <points geometry={starGeo}>
          <pointsMaterial
            color="#e2e8f0"
            size={2.6}
            sizeAttenuation={false}
            transparent
            opacity={timeOfDay === 'night' ? 0.85 : 0.3}
            fog={false}
          />
        </points>
      )}

      {/* Lightweight rain particle curtain */}
      {weather === 'rain' && enableWeatherEffects && (
        <points ref={rainPointsRef} geometry={rainGeo} frustumCulled={false}>
          <pointsMaterial
            color="#cbd5e1"
            size={0.32}
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </points>
      )}
    </>
  );
}
