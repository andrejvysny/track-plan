import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FLOOR_Y, GROUND_Y } from '../../../constants/scene3d';
import type { SceneBounds3D } from './sceneBounds';

const SHADOW_MAP_SIZE = 4096;

const LOOKS = {
  day: {
    background: '#c3d0da',
    floor: '#b3bdc4',
    sun: '#fff1d6',
    sunLight: 2.7,
    sky: 0.7,
    env: 0.45,
  },
  night: {
    background: '#0b111d',
    floor: '#141b28',
    sun: '#8fa9ff',
    sunLight: 0.5,
    sky: 0.22,
    env: 0.06,
  },
};

interface Environment3DProps {
  bounds: SceneBounds3D;
  night: boolean;
  /** Any value that changes when shadows have to be drawn again */
  contentKey: unknown;
}

function ShadowUpdater({ contentKey, bounds, night }: Environment3DProps) {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    // The scene is static while the camera moves, so the shadow map is only drawn on changes.
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [gl, invalidate, contentKey, bounds, night]);
  return null;
}

/** Image-based light generated locally, so nothing is fetched from the network. */
function useStudioEnvironment(intensity: number) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    const generator = new THREE.PMREMGenerator(gl);
    const target = generator.fromScene(new RoomEnvironment(), 0.04);
    generator.dispose();
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [gl, scene]);
  useEffect(() => {
    scene.environmentIntensity = intensity;
  }, [scene, intensity]);
}

function useBackdrop(color: string, fogStart: number) {
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    scene.background = new THREE.Color(color);
    scene.fog = new THREE.Fog(color, fogStart, fogStart * 3);
    return () => {
      scene.background = null;
      scene.fog = null;
    };
  }, [scene, color, fogStart]);
}

export function Environment3D({ bounds, night, contentKey }: Environment3DProps) {
  const look = night ? LOOKS.night : LOOKS.day;
  useStudioEnvironment(look.env);

  const reach = Math.hypot(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) / 2 + 60;
  const target = useMemo(() => {
    const object = new THREE.Object3D();
    object.position.set(bounds.cx, GROUND_Y, bounds.cz);
    return object;
  }, [bounds]);
  useBackdrop(look.background, bounds.sizeXZ * 3);

  return (
    <>
      <hemisphereLight intensity={look.sky} color="#eaf3ff" groundColor="#8a7d68" />
      <primitive object={target} />
      <directionalLight
        key={`${reach.toFixed(0)}`}
        color={look.sun}
        intensity={look.sunLight}
        target={target}
        position={[bounds.cx - reach * 0.75, reach * 1.5, bounds.cz - reach * 0.45]}
        castShadow
        shadow-mapSize={[SHADOW_MAP_SIZE, SHADOW_MAP_SIZE]}
        shadow-bias={-0.0004}
        shadow-normalBias={1.2}
        shadow-radius={2}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-reach, reach, reach, -reach, 10, reach * 4 + 2000]}
        />
      </directionalLight>
      <mesh
        position={[bounds.cx, FLOOR_Y - 3, bounds.cz]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        raycast={() => null}
      >
        <circleGeometry args={[bounds.sizeXZ * 14, 48]} />
        <meshStandardMaterial color={look.floor} roughness={1} />
      </mesh>
      <ShadowUpdater bounds={bounds} night={night} contentKey={contentKey} />
    </>
  );
}
