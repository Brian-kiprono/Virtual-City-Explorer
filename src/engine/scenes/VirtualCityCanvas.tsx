import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { BuildingsAndChunks } from '../../city/buildings/LandmarkMeshes';
import { InteriorExplorerScene } from '../../city/interiors/InteriorExplorerScene';
import { PoiMarkers3D } from '../../city/landmarks/PoiMarkers3D';
import { RoadNetworkMesh } from '../../city/roads/RoadNetworkMesh';
import { TerrainAndEnvironment } from '../../city/terrain/TerrainAndEnvironment';
import { TrafficAndPedestrians } from '../../city/traffic/TrafficAndPedestrians';
import { getCityById, getOrGenerateCityChunk } from '../../data/cities';
import { playerTelemetry, useExplorerStore } from '../../stores/useExplorerStore';
import type { CityChunkData } from '../../types/city';
import { getChunkCoords } from '../../utils/geo';
import { detectWebGLCapabilities, getQualityPreset } from '../../utils/webgl';
import { PlayerAndCameraController } from '../controls/PlayerAndCameraController';
import { AtmosphericSkyRig } from '../environment/AtmosphericSkyRig';

function CityWorldInner() {
  const cityId = useExplorerStore((s) => s.cityId);
  const activeInteriorId = useExplorerStore((s) => s.activeInteriorId);
  const timeOfDay = useExplorerStore((s) => s.timeOfDay);
  const weather = useExplorerStore((s) => s.weather);
  const performanceProfile = useExplorerStore((s) => s.performanceProfile);
  const trafficDensity = useExplorerStore((s) => s.trafficDensity);
  const pedestrianDensity = useExplorerStore((s) => s.pedestrianDensity);
  const enableWeatherEffects = useExplorerStore((s) => s.enableWeatherEffects);
  const selectedBuilding = useExplorerStore((s) => s.selectedBuilding);
  const selectedPoi = useExplorerStore((s) => s.selectedPoi);
  const hiddenPoiCategories = useExplorerStore((s) => s.hiddenPoiCategories);
  const activeRoute = useExplorerStore((s) => s.activeRoute);
  const selectBuilding = useExplorerStore((s) => s.selectBuilding);
  const selectPoi = useExplorerStore((s) => s.selectPoi);
  const enterInterior = useExplorerStore((s) => s.enterInterior);
  const exitInterior = useExplorerStore((s) => s.exitInterior);

  const city = useMemo(() => getCityById(cityId), [cityId]);
  const caps = useMemo(() => detectWebGLCapabilities(), []);
  const quality = useMemo(
    () => getQualityPreset(performanceProfile, caps.isSoftwareGl),
    [performanceProfile, caps.isSoftwareGl],
  );

  // Track current player chunk (only updates React state when crossing a 180m chunk boundary)
  const [centerChunk, setCenterChunk] = useState<{ cx: number; cz: number }>(() =>
    getChunkCoords(city.defaultSpawn.x, city.defaultSpawn.z, city.chunkSizeMeters),
  );
  const lastChunkKeyRef = useRef(`${centerChunk.cx}:${centerChunk.cz}`);

  useEffect(() => {
    const initial = getChunkCoords(city.defaultSpawn.x, city.defaultSpawn.z, city.chunkSizeMeters);
    lastChunkKeyRef.current = initial.key;
    setCenterChunk({ cx: initial.cx, cz: initial.cz });
  }, [city]);

  useFrame(() => {
    const { cx, cz, key } = getChunkCoords(
      playerTelemetry.x,
      playerTelemetry.z,
      city.chunkSizeMeters,
    );
    if (key !== lastChunkKeyRef.current) {
      lastChunkKeyRef.current = key;
      setCenterChunk({ cx, cz });
    }
  });

  // Stream chunks within quality.chunkRadius around player
  const activeChunks = useMemo<CityChunkData[]>(() => {
    const out: CityChunkData[] = [];
    const r = quality.chunkRadius;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        out.push(getOrGenerateCityChunk(city, centerChunk.cx + dx, centerChunk.cz + dz));
      }
    }
    return out;
  }, [city, centerChunk.cx, centerChunk.cz, quality.chunkRadius]);

  const activeBuildings = useMemo(
    () => activeChunks.flatMap((c) => c.buildings),
    [activeChunks],
  );

  if (activeInteriorId && city.interiors[activeInteriorId]) {
    return (
      <InteriorExplorerScene
        interior={city.interiors[activeInteriorId]}
        onExit={exitInterior}
      />
    );
  }

  return (
    <>
      <AtmosphericSkyRig
        timeOfDay={timeOfDay}
        weather={weather}
        shadowsEnabled={quality.shadows}
        shadowMapSize={quality.shadowMapSize}
        rainCount={quality.rainCount}
        enableWeatherEffects={enableWeatherEffects}
        fogFar={quality.fogFar}
      />
      <TerrainAndEnvironment city={city} timeOfDay={timeOfDay} />
      <RoadNetworkMesh city={city} timeOfDay={timeOfDay} activeRoute={activeRoute} />
      <BuildingsAndChunks
        city={city}
        chunks={activeChunks}
        timeOfDay={timeOfDay}
        selectedBuildingId={selectedBuilding?.id}
        onSelectBuilding={(b) => selectBuilding(b)}
      />
      <PoiMarkers3D
        city={city}
        hiddenCategories={hiddenPoiCategories}
        selectedPoiId={selectedPoi?.id}
        onSelectPoi={(p) => selectPoi(p, false)}
        onEnterInterior={enterInterior}
      />
      <TrafficAndPedestrians
        city={city}
        trafficCount={Math.round(quality.trafficCount * trafficDensity)}
        pedestrianCount={Math.round(quality.pedestrianCount * pedestrianDensity)}
        timeOfDay={timeOfDay}
      />
      <PlayerAndCameraController
        city={city}
        activeBuildings={activeBuildings}
        activeChunkCount={activeChunks.length}
      />
    </>
  );
}

export function VirtualCityCanvas() {
  const performanceProfile = useExplorerStore((s) => s.performanceProfile);
  const setPrefer2DFallback = useExplorerStore((s) => s.setPrefer2DFallback);
  const [contextLost, setContextLost] = useState(false);

  const caps = useMemo(() => detectWebGLCapabilities(), []);
  const quality = useMemo(
    () => getQualityPreset(performanceProfile, caps.isSoftwareGl),
    [performanceProfile, caps.isSoftwareGl],
  );

  if (!caps.supported || contextLost) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-950 p-6 text-center">
        <div className="max-w-md rounded-xl border border-white/10 bg-slate-900 p-6">
          <h2 className="font-display text-lg font-semibold text-white">
            WebGL 3D Context Unavailable
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Your device or browser temporarily suspended hardware WebGL rendering. Switch to the interactive MapLibre GIS & Architectural Directory to continue exploring.
          </p>
          <button
            type="button"
            onClick={() => setPrefer2DFallback(true)}
            className="mt-4 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400"
          >
            Open Interactive GIS Directory
          </button>
        </div>
      </div>
    );
  }

  return (
    <Canvas
      shadows={quality.shadows}
      dpr={quality.dpr}
      camera={{ fov: 56, near: 0.4, far: 2400 }}
      gl={{
        antialias: !caps.isSoftwareGl,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace;
        const dom = gl.domElement;
        dom.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          setContextLost(true);
        });
        dom.addEventListener('webglcontextrestored', () => {
          setContextLost(false);
        });
      }}
      className="h-full w-full touch-none select-none"
    >
      <CityWorldInner />
    </Canvas>
  );
}
