import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { resolveWorldMovement } from '../../engine/physics/collisionEngine';
import { ambientAudio } from '../../services/audio/ambientAudio';
import {
  mobileInputState,
  playerTelemetry,
  useExplorerStore,
} from '../../stores/useExplorerStore';
import type { BuildingFootprint, CityDefinition } from '../../types/city';
import { getTerrainHeightAt } from '../../utils/geo';

interface PlayerAndCameraControllerProps {
  city: CityDefinition;
  activeBuildings: BuildingFootprint[];
  activeChunkCount: number;
}

const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();

export function PlayerAndCameraController({
  city,
  activeBuildings,
  activeChunkCount,
}: PlayerAndCameraControllerProps) {
  const { camera, gl } = useThree();
  const navigationMode = useExplorerStore((s) => s.navigationMode);
  const cameraMode = useExplorerStore((s) => s.cameraMode);
  const weather = useExplorerStore((s) => s.weather);
  const timeOfDay = useExplorerStore((s) => s.timeOfDay);
  const teleportTarget = useExplorerStore((s) => s.teleportTarget);
  const enterInterior = useExplorerStore((s) => s.enterInterior);
  const setNavigationMode = useExplorerStore((s) => s.setNavigationMode);

  const walkerGroupRef = useRef<THREE.Group>(null);
  const carGroupRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const wheelRefs = useRef<Array<THREE.Mesh | null>>([]);

  // Mutable simulation state (never causes React re-renders)
  const posRef = useRef(
    new THREE.Vector3(city.defaultSpawn.x, city.defaultSpawn.y, city.defaultSpawn.z),
  );
  const yawRef = useRef(city.defaultSpawn.yaw);
  const pitchRef = useRef(0.22);
  const velYRef = useRef(0);
  const onGroundRef = useRef(true);
  const carSpeedRef = useRef(0);
  const camCurrentPosRef = useRef(new THREE.Vector3(city.defaultSpawn.x + 12, 10, city.defaultSpawn.z + 18));
  const keysRef = useRef<Record<string, boolean>>({});
  const isDraggingRef = useRef(false);
  const fpsAccumRef = useRef({ frames: 0, elapsed: 0 });
  const zoomDistRef = useRef(13);

  // Sync teleportation / city switching
  useEffect(() => {
    if (!teleportTarget) return;
    posRef.current.set(teleportTarget.x, teleportTarget.y, teleportTarget.z);
    if (typeof teleportTarget.yaw === 'number') {
      yawRef.current = teleportTarget.yaw;
    }
    velYRef.current = 0;
    carSpeedRef.current = 0;
  }, [teleportTarget]);

  // Keyboard, mouse, and wheel listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keysRef.current[e.code] = true;

      if (e.code === 'KeyE') {
        const near = playerTelemetry.nearestInteractable;
        if (near?.kind === 'interior') {
          enterInterior(near.id);
        } else if (near?.kind === 'car') {
          setNavigationMode(useExplorerStore.getState().navigationMode === 'drive' ? 'walk' : 'drive');
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const canvas = gl.domElement;
    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 0 || e.button === 2) {
        isDraggingRef.current = true;
      }
    };
    const onPointerUp = () => {
      isDraggingRef.current = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current && document.pointerLockElement !== canvas) return;
      yawRef.current -= e.movementX * 0.0045;
      pitchRef.current = THREE.MathUtils.clamp(pitchRef.current + e.movementY * 0.0038, -0.35, 1.15);
    };
    const onWheel = (e: WheelEvent) => {
      zoomDistRef.current = THREE.MathUtils.clamp(zoomDistRef.current + e.deltaY * 0.012, 4, 48);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [gl.domElement, enterInterior, setNavigationMode]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const keys = keysRef.current;

    // FPS tracking
    fpsAccumRef.current.frames += 1;
    fpsAccumRef.current.elapsed += rawDelta;
    if (fpsAccumRef.current.elapsed >= 0.5) {
      playerTelemetry.fps = Math.round(
        fpsAccumRef.current.frames / fpsAccumRef.current.elapsed,
      );
      fpsAccumRef.current.frames = 0;
      fpsAccumRef.current.elapsed = 0;
    }

    // Apply mobile touch look delta
    if (mobileInputState.lookDeltaX !== 0 || mobileInputState.lookDeltaY !== 0) {
      yawRef.current -= mobileInputState.lookDeltaX * 0.0055;
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current + mobileInputState.lookDeltaY * 0.004,
        -0.35,
        1.15,
      );
      mobileInputState.lookDeltaX = 0;
      mobileInputState.lookDeltaY = 0;
    }

    const forwardInput =
      (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
      (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
      mobileInputState.moveY;
    const strafeOrSteer =
      (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
      (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) +
      mobileInputState.moveX;

    let movingSpeed = 0;

    if (cameraMode === 'free-fly') {
      const flySpeed = keys['ShiftLeft'] ? 68 : 34;
      const sinY = Math.sin(yawRef.current);
      const cosY = Math.cos(yawRef.current);
      const vert = (keys['Space'] ? 1 : 0) - (keys['KeyC'] || keys['ControlLeft'] ? 1 : 0);

      posRef.current.x += (-sinY * forwardInput + cosY * strafeOrSteer) * flySpeed * dt;
      posRef.current.z += (-cosY * forwardInput - sinY * strafeOrSteer) * flySpeed * dt;
      posRef.current.y = Math.max(
        getTerrainHeightAt(posRef.current.x, posRef.current.z, city.hills) + 2,
        posRef.current.y + vert * flySpeed * 0.7 * dt,
      );
      movingSpeed = Math.hypot(forwardInput, strafeOrSteer) * flySpeed;
    } else if (navigationMode === 'drive') {
      // Responsive arcade-realistic vehicle kinematics
      const maxSpeed = 30;
      const accel = 22;
      const drag = 6.5;

      if (Math.abs(forwardInput) > 0.05) {
        carSpeedRef.current += forwardInput * accel * dt;
      } else {
        carSpeedRef.current = THREE.MathUtils.damp(carSpeedRef.current, 0, drag, dt);
      }
      if (keys['Space']) {
        carSpeedRef.current = THREE.MathUtils.damp(carSpeedRef.current, 0, 12, dt);
      }
      carSpeedRef.current = THREE.MathUtils.clamp(carSpeedRef.current, -12, maxSpeed);

      if (Math.abs(carSpeedRef.current) > 0.4) {
        const steerRate = 1.9 * Math.sign(carSpeedRef.current);
        yawRef.current -= strafeOrSteer * steerRate * dt;
      }

      const sinY = Math.sin(yawRef.current);
      const cosY = Math.cos(yawRef.current);
      const nextX = posRef.current.x - sinY * carSpeedRef.current * dt;
      const nextZ = posRef.current.z - cosY * carSpeedRef.current * dt;

      const resolved = resolveWorldMovement(nextX, nextZ, 2.2, city, activeBuildings, true);
      if (resolved.collided) {
        carSpeedRef.current *= 0.35;
      }
      posRef.current.set(resolved.x, resolved.y + 0.25, resolved.z);
      movingSpeed = Math.abs(carSpeedRef.current);

      // Rotate vehicle wheels proportional to speed
      for (const w of wheelRefs.current) {
        if (w) w.rotation.x += carSpeedRef.current * dt * 1.8;
      }
    } else {
      // Walking / Running mode with jump & gravity
      const walkSpeed = keys['ShiftLeft'] ? 14 : 7.5;
      const sinY = Math.sin(yawRef.current);
      const cosY = Math.cos(yawRef.current);

      const moveLen = Math.hypot(forwardInput, strafeOrSteer);
      const normF = moveLen > 1 ? forwardInput / moveLen : forwardInput;
      const normS = moveLen > 1 ? strafeOrSteer / moveLen : strafeOrSteer;

      const nextX = posRef.current.x + (-sinY * normF + cosY * normS) * walkSpeed * dt;
      const nextZ = posRef.current.z + (-cosY * normF - sinY * normS) * walkSpeed * dt;

      const resolved = resolveWorldMovement(nextX, nextZ, 0.75, city, activeBuildings, false);

      // Jump physics
      if ((keys['Space'] || mobileInputState.jumpRequested) && onGroundRef.current) {
        velYRef.current = 7.4;
        onGroundRef.current = false;
        mobileInputState.jumpRequested = false;
      }

      velYRef.current -= 19.6 * dt;
      let nextY = posRef.current.y + velYRef.current * dt;
      const groundY = resolved.y + 0.22;
      if (nextY <= groundY) {
        nextY = groundY;
        velYRef.current = 0;
        onGroundRef.current = true;
      }

      posRef.current.set(resolved.x, nextY, resolved.z);
      movingSpeed = Math.min(1, moveLen) * walkSpeed;

      // Animate walker stride
      if (leftLegRef.current && rightLegRef.current) {
        const swing = movingSpeed > 0.4 ? Math.sin(state.clock.elapsedTime * 11) * 0.55 : 0;
        leftLegRef.current.rotation.x = THREE.MathUtils.damp(leftLegRef.current.rotation.x, swing, 12, dt);
        rightLegRef.current.rotation.x = THREE.MathUtils.damp(rightLegRef.current.rotation.x, -swing, 12, dt);
      }
    }

    // Update avatar / car meshes
    if (walkerGroupRef.current) {
      walkerGroupRef.current.visible = navigationMode === 'walk' && cameraMode !== 'first-person';
      walkerGroupRef.current.position.copy(posRef.current);
      walkerGroupRef.current.rotation.y = yawRef.current + Math.PI;
    }
    if (carGroupRef.current) {
      carGroupRef.current.visible = navigationMode === 'drive';
      carGroupRef.current.position.copy(posRef.current);
      carGroupRef.current.rotation.y = yawRef.current + Math.PI;
    }

    // Compute camera target based on CameraMode
    const sinY = Math.sin(yawRef.current);
    const cosY = Math.cos(yawRef.current);

    if (cameraMode === 'first-person') {
      const eyeHeight = navigationMode === 'drive' ? 1.35 : 1.72;
      _camTargetPos.set(posRef.current.x, posRef.current.y + eyeHeight, posRef.current.z);
      _camLookAt.set(
        posRef.current.x - sinY * Math.cos(pitchRef.current) * 14,
        posRef.current.y + eyeHeight - Math.sin(pitchRef.current) * 14,
        posRef.current.z - cosY * Math.cos(pitchRef.current) * 14,
      );
      camCurrentPosRef.current.lerp(_camTargetPos, 1 - Math.exp(-18 * dt));
      camera.position.copy(camCurrentPosRef.current);
      camera.lookAt(_camLookAt);
    } else if (cameraMode === 'free-fly') {
      _camTargetPos.copy(posRef.current);
      _camLookAt.set(
        posRef.current.x - sinY * Math.cos(pitchRef.current) * 20,
        posRef.current.y - Math.sin(pitchRef.current) * 20,
        posRef.current.z - cosY * Math.cos(pitchRef.current) * 20,
      );
      camCurrentPosRef.current.lerp(_camTargetPos, 1 - Math.exp(-14 * dt));
      camera.position.copy(camCurrentPosRef.current);
      camera.lookAt(_camLookAt);
    } else if (cameraMode === 'top-down') {
      _camTargetPos.set(posRef.current.x, posRef.current.y + 135, posRef.current.z + 24);
      _camLookAt.set(posRef.current.x, posRef.current.y, posRef.current.z);
      camCurrentPosRef.current.lerp(_camTargetPos, 1 - Math.exp(-7 * dt));
      camera.position.copy(camCurrentPosRef.current);
      camera.lookAt(_camLookAt);
    } else if (cameraMode === 'cinematic') {
      const orbitAngle = state.clock.elapsedTime * 0.16;
      const dist = 48;
      _camTargetPos.set(
        posRef.current.x + Math.cos(orbitAngle) * dist,
        posRef.current.y + 24,
        posRef.current.z + Math.sin(orbitAngle) * dist,
      );
      _camLookAt.set(posRef.current.x, posRef.current.y + 6, posRef.current.z);
      camCurrentPosRef.current.lerp(_camTargetPos, 1 - Math.exp(-4 * dt));
      camera.position.copy(camCurrentPosRef.current);
      camera.lookAt(_camLookAt);
    } else {
      // Third-person smooth chase / follow cam with terrain anti-clipping
      const dist = navigationMode === 'drive' ? Math.max(10, zoomDistRef.current) : zoomDistRef.current * 0.72;
      const heightOffset = Math.sin(pitchRef.current) * dist + (navigationMode === 'drive' ? 3.2 : 2.6);
      const horizDist = Math.cos(pitchRef.current) * dist;

      _camTargetPos.set(
        posRef.current.x + sinY * horizDist,
        posRef.current.y + Math.max(1.5, heightOffset),
        posRef.current.z + cosY * horizDist,
      );

      // Prevent camera from dipping below terrain surface
      const camGround = getTerrainHeightAt(_camTargetPos.x, _camTargetPos.z, city.hills) + 1.4;
      if (_camTargetPos.y < camGround) _camTargetPos.y = camGround;

      _camLookAt.set(posRef.current.x, posRef.current.y + 1.8, posRef.current.z);
      camCurrentPosRef.current.lerp(_camTargetPos, 1 - Math.exp(-10 * dt));
      camera.position.copy(camCurrentPosRef.current);
      camera.lookAt(_camLookAt);
    }

    // Check nearest explorable interior entrance
    let nearest: typeof playerTelemetry.nearestInteractable = null;
    for (const poi of city.pois) {
      if (poi.hasInterior && poi.interiorId) {
        const d = Math.hypot(posRef.current.x - poi.localX, posRef.current.z - poi.localZ);
        if (d < 36) {
          nearest = { kind: 'interior', id: poi.interiorId, label: `Enter ${poi.name}` };
          break;
        }
      }
    }

    // Update telemetry & procedural audio
    playerTelemetry.x = posRef.current.x;
    playerTelemetry.y = posRef.current.y;
    playerTelemetry.z = posRef.current.z;
    playerTelemetry.yaw = yawRef.current;
    playerTelemetry.speed = movingSpeed;
    playerTelemetry.activeChunks = activeChunkCount;
    playerTelemetry.isDriving = navigationMode === 'drive';
    playerTelemetry.nearestInteractable = nearest;

    ambientAudio.updateEnvironment({
      isRaining: weather === 'rain',
      isDriving: navigationMode === 'drive',
      speed: movingSpeed,
      isMovingOnFoot: navigationMode === 'walk' && movingSpeed > 0.5 && onGroundRef.current,
    });
  });

  const lightsOn = timeOfDay === 'night' || timeOfDay === 'sunset';

  return (
    <>
      {/* Stylized Realistic Third-Person Explorer Figure */}
      <group ref={walkerGroupRef}>
        <mesh ref={leftLegRef} position={[-0.14, 0.44, 0]} castShadow>
          <boxGeometry args={[0.18, 0.88, 0.2]} />
          <meshStandardMaterial color="#1e293b" roughness={0.8} />
        </mesh>
        <mesh ref={rightLegRef} position={[0.14, 0.44, 0]} castShadow>
          <boxGeometry args={[0.18, 0.88, 0.2]} />
          <meshStandardMaterial color="#1e293b" roughness={0.8} />
        </mesh>
        {/* Jacket Torso */}
        <mesh position={[0, 1.15, 0]} castShadow>
          <boxGeometry args={[0.48, 0.65, 0.28]} />
          <meshStandardMaterial color="#0284c7" roughness={0.65} />
        </mesh>
        {/* Backpack */}
        <mesh position={[0, 1.18, -0.2]} castShadow>
          <boxGeometry args={[0.34, 0.44, 0.16]} />
          <meshStandardMaterial color="#334155" roughness={0.7} />
        </mesh>
        {/* Head */}
        <mesh position={[0, 1.66, 0]} castShadow>
          <sphereGeometry args={[0.18, 14, 14]} />
          <meshStandardMaterial color="#e5b899" roughness={0.6} />
        </mesh>
      </group>

      {/* Player Drivable Grand Tourer Sedan */}
      <group ref={carGroupRef} visible={false}>
        {/* Chassis lower hull */}
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.0, 0.68, 4.5]} />
          <meshPhysicalMaterial
            color="#38bdf8"
            metalness={0.65}
            roughness={0.2}
            clearcoat={1}
            clearcoatRoughness={0.1}
          />
        </mesh>
        {/* Aerodynamic cabin */}
        <mesh position={[0, 1.12, -0.2]} castShadow>
          <boxGeometry args={[1.68, 0.56, 2.3]} />
          <meshPhysicalMaterial color="#0f172a" roughness={0.08} metalness={0.4} clearcoat={1} />
        </mesh>
        {/* Front & Rear Bumpers */}
        <mesh position={[0, 0.36, 2.26]}>
          <boxGeometry args={[1.95, 0.22, 0.15]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.5} />
        </mesh>
        {/* 4 Wheels */}
        {[
          [-0.96, 0.36, 1.4],
          [0.96, 0.36, 1.4],
          [-0.96, 0.36, -1.4],
          [0.96, 0.36, -1.4],
        ].map((wp, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              wheelRefs.current[idx] = el;
            }}
            position={wp as [number, number, number]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry args={[0.36, 0.36, 0.28, 16]} />
            <meshStandardMaterial color="#0f172a" roughness={0.85} />
          </mesh>
        ))}
        {/* Headlights & Spot illumination */}
        <mesh position={[-0.68, 0.58, 2.27]}>
          <boxGeometry args={[0.42, 0.16, 0.06]} />
          <meshStandardMaterial color="#fef9c3" emissive="#fef08a" emissiveIntensity={lightsOn ? 3.2 : 0.4} />
        </mesh>
        <mesh position={[0.68, 0.58, 2.27]}>
          <boxGeometry args={[0.42, 0.16, 0.06]} />
          <meshStandardMaterial color="#fef9c3" emissive="#fef08a" emissiveIntensity={lightsOn ? 3.2 : 0.4} />
        </mesh>
        {lightsOn && (
          <pointLight position={[0, 1.0, 3.8]} color="#fef9c3" intensity={18} distance={42} />
        )}
        {/* Taillights */}
        <mesh position={[-0.68, 0.62, -2.27]}>
          <boxGeometry args={[0.45, 0.14, 0.06]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.2} />
        </mesh>
        <mesh position={[0.68, 0.62, -2.27]}>
          <boxGeometry args={[0.45, 0.14, 0.06]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.2} />
        </mesh>
      </group>
    </>
  );
}
