import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { mobileInputState } from '../../stores/useExplorerStore';
import type { BuildingInterior, InteriorInteractiveObject } from '../../types/city';

interface InteriorExplorerSceneProps {
  interior: BuildingInterior;
  onExit: () => void;
}

export function InteriorExplorerScene({ interior, onExit }: InteriorExplorerSceneProps) {
  const { camera, gl, scene } = useThree();
  const room = interior.rooms[0];
  const [selectedExhibit, setSelectedExhibit] = useState<InteriorInteractiveObject | null>(null);

  const playerPos = useRef(
    new THREE.Vector3(interior.spawnPoint[0], interior.spawnPoint[1], interior.spawnPoint[2]),
  );
  const yawRef = useRef(0);
  const pitchRef = useRef(-0.08);
  const keysRef = useRef<Record<string, boolean>>({});
  const isDraggingRef = useRef(false);

  useEffect(() => {
    scene.background = new THREE.Color('#0f172a');
    scene.fog = new THREE.FogExp2('#0f172a', 0.012);
    playerPos.current.set(interior.spawnPoint[0], interior.spawnPoint[1], interior.spawnPoint[2]);
    yawRef.current = 0;
    pitchRef.current = -0.05;
  }, [interior, scene]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keysRef.current[e.code] = true;
      if (e.code === 'Escape' || e.code === 'KeyE') {
        onExit();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const canvas = gl.domElement;
    const onPointerDown = () => {
      isDraggingRef.current = true;
    };
    const onPointerUp = () => {
      isDraggingRef.current = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current && document.pointerLockElement !== canvas) return;
      yawRef.current -= e.movementX * 0.0045;
      pitchRef.current = THREE.MathUtils.clamp(pitchRef.current - e.movementY * 0.004, -0.8, 0.8);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointermove', onPointerMove);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [gl.domElement, onExit]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const keys = keysRef.current;

    if (mobileInputState.lookDeltaX !== 0 || mobileInputState.lookDeltaY !== 0) {
      yawRef.current -= mobileInputState.lookDeltaX * 0.005;
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current - mobileInputState.lookDeltaY * 0.004,
        -0.8,
        0.8,
      );
      mobileInputState.lookDeltaX = 0;
      mobileInputState.lookDeltaY = 0;
    }

    const forwardInput =
      (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
      (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
      mobileInputState.moveY;
    const strafeInput =
      (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
      (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) +
      mobileInputState.moveX;

    const speed = keys['ShiftLeft'] ? 9.5 : 5.5;
    const sinY = Math.sin(yawRef.current);
    const cosY = Math.cos(yawRef.current);

    let nextX = playerPos.current.x + (-sinY * forwardInput + cosY * strafeInput) * speed * dt;
    let nextZ = playerPos.current.z + (-cosY * forwardInput - sinY * strafeInput) * speed * dt;

    // Room wall clamping
    nextX = THREE.MathUtils.clamp(nextX, room.bounds.minX + 1.1, room.bounds.maxX - 1.1);
    nextZ = THREE.MathUtils.clamp(nextZ, room.bounds.minZ + 1.1, room.bounds.maxZ - 1.1);

    // Staircase elevation check
    let targetFloorY = room.bounds.floorY;
    for (const f of room.furniture) {
      if (f.kind === 'stairs') {
        const hw = f.size[0] * 0.55;
        const hd = f.size[2] * 0.55;
        if (Math.abs(nextX - f.position[0]) < hw && Math.abs(nextZ - f.position[2]) < hd) {
          const t = (f.position[2] + hd - nextZ) / (hd * 2);
          targetFloorY = THREE.MathUtils.clamp(t, 0, 1) * (f.size[1] * 0.78);
        }
      }
    }

    playerPos.current.x = nextX;
    playerPos.current.z = nextZ;
    playerPos.current.y = THREE.MathUtils.damp(playerPos.current.y, targetFloorY, 10, dt);

    camera.position.set(playerPos.current.x, playerPos.current.y + 1.72, playerPos.current.z);
    const lookTarget = new THREE.Vector3(
      playerPos.current.x - Math.sin(yawRef.current) * Math.cos(pitchRef.current) * 6,
      playerPos.current.y + 1.72 + Math.sin(pitchRef.current) * 6,
      playerPos.current.z - Math.cos(yawRef.current) * Math.cos(pitchRef.current) * 6,
    );
    camera.lookAt(lookTarget);
  });

  const width = room.bounds.maxX - room.bounds.minX;
  const depth = room.bounds.maxZ - room.bounds.minZ;
  const height = room.bounds.ceilingY - room.bounds.floorY;

  return (
    <group>
      <ambientLight color={room.ambientLightColor} intensity={0.75} />
      <pointLight position={[0, height - 1.5, 0]} color="#fff7ed" intensity={45} distance={45} />
      <pointLight position={[-width * 0.3, height - 2, -depth * 0.3]} color="#fef3c7" intensity={25} distance={35} />
      <pointLight position={[width * 0.3, height - 2, depth * 0.3]} color="#e0f2fe" intensity={25} distance={35} />

      {/* Floor */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color={room.floorColor} roughness={0.42} metalness={0.12} />
      </mesh>

      {/* Skylight / Ceiling */}
      <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial
          color={room.ceilingColor}
          emissive={room.ceilingColor}
          emissiveIntensity={0.25}
          roughness={0.3}
        />
      </mesh>

      {/* Four Interior Walls */}
      <mesh position={[0, height * 0.5, room.bounds.minZ]}>
        <boxGeometry args={[width, height, 0.5]} />
        <meshStandardMaterial color={room.wallColor} roughness={0.75} />
      </mesh>
      <mesh position={[0, height * 0.5, room.bounds.maxZ]}>
        <boxGeometry args={[width, height, 0.5]} />
        <meshStandardMaterial color={room.wallColor} roughness={0.75} />
      </mesh>
      <mesh position={[room.bounds.minX, height * 0.5, 0]}>
        <boxGeometry args={[0.5, height, depth]} />
        <meshStandardMaterial color={room.wallColor} roughness={0.75} />
      </mesh>
      <mesh position={[room.bounds.maxX, height * 0.5, 0]}>
        <boxGeometry args={[0.5, height, depth]} />
        <meshStandardMaterial color={room.wallColor} roughness={0.75} />
      </mesh>

      {/* Architectural Columns, Furniture & Staircases */}
      {room.furniture.map((item) => {
        if (item.kind === 'stairs') {
          const steps = 10;
          return (
            <group key={item.id} position={[item.position[0], 0, item.position[2]]}>
              {Array.from({ length: steps }).map((_, sIdx) => {
                const stepH = (item.size[1] * 0.8) / steps;
                const stepD = item.size[2] / steps;
                return (
                  <mesh
                    key={sIdx}
                    position={[0, stepH * (sIdx + 0.5), item.size[2] * 0.5 - stepD * (sIdx + 0.5)]}
                    castShadow
                    receiveShadow
                  >
                    <boxGeometry args={[item.size[0], stepH * (sIdx + 1), stepD]} />
                    <meshStandardMaterial color={item.color || '#b4aa9a'} roughness={0.65} />
                  </mesh>
                );
              })}
            </group>
          );
        }

        if (item.kind === 'plant') {
          return (
            <group key={item.id} position={item.position}>
              <mesh position={[0, 0.45, 0]}>
                <cylinderGeometry args={[0.55, 0.45, 0.9, 12]} />
                <meshStandardMaterial color="#78716c" roughness={0.8} />
              </mesh>
              <mesh position={[0, 1.5, 0]}>
                <dodecahedronGeometry args={[0.85, 1]} />
                <meshStandardMaterial color={item.color || '#2e6b47'} roughness={0.85} />
              </mesh>
            </group>
          );
        }

        return (
          <mesh
            key={item.id}
            position={[item.position[0], item.position[1] + item.size[1] * 0.5, item.position[2]]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={item.size} />
            <meshStandardMaterial
              color={item.color || '#cbd5e1'}
              roughness={item.kind === 'display_case' ? 0.2 : 0.65}
              metalness={item.kind === 'display_case' ? 0.4 : 0.1}
            />
          </mesh>
        );
      })}

      {/* Exit Portal Doorway */}
      <group
        position={[0, 0, room.bounds.maxZ - 0.6]}
        onClick={(e) => {
          e.stopPropagation();
          onExit();
        }}
      >
        <mesh position={[0, 1.8, 0]}>
          <boxGeometry args={[2.6, 3.6, 0.25]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={1.1} />
        </mesh>
        <Html position={[0, 4.1, 0]} center>
          <button
            type="button"
            onClick={onExit}
            className="whitespace-nowrap rounded-lg border border-sky-400/40 bg-slate-950/90 px-3 py-1 text-xs font-semibold text-sky-300 shadow hover:bg-slate-900"
          >
            Exit to Street (E / Esc)
          </button>
        </Html>
      </group>

      {/* Interactive Interior Exhibits & Viewpoints */}
      {room.interactives.map((exhibit) => (
        <group key={exhibit.id} position={exhibit.position}>
          <mesh
            onClick={(e) => {
              e.stopPropagation();
              setSelectedExhibit(exhibit);
            }}
          >
            <octahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial
              color="#f59e0b"
              emissive="#f59e0b"
              emissiveIntensity={1.6}
            />
          </mesh>
          <Html position={[0, 0.9, 0]} center distanceFactor={14}>
            <button
              type="button"
              onClick={() => setSelectedExhibit(exhibit)}
              className="whitespace-nowrap rounded-md border border-amber-400/40 bg-slate-950/90 px-2.5 py-1 text-[11px] font-medium text-amber-200 shadow hover:bg-amber-500 hover:text-slate-950"
            >
              {exhibit.name}
            </button>
          </Html>
        </group>
      ))}

      {/* Active Exhibit Info Banner */}
      {selectedExhibit && (
        <Html fullscreen style={{ pointerEvents: 'none' }}>
          <div className="pointer-events-auto fixed left-1/2 top-20 z-30 w-[min(440px,90vw)] -translate-x-1/2 rounded-xl border border-white/15 bg-slate-950/95 p-4 text-slate-100 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-amber-400">{interior.buildingName} · {room.name}</p>
                <h4 className="mt-1 font-display text-base font-semibold text-white">
                  {selectedExhibit.name}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExhibit(null)}
                className="rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-300 hover:bg-white/10"
              >
                Close
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {selectedExhibit.description}
            </p>
          </div>
        </Html>
      )}
    </group>
  );
}
