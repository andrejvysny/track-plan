import { memo, useMemo } from 'react';
import * as THREE from 'three';
import type { SceneryObject } from '../../../../types/scenery';
import { OBJECT_DEFINITIONS, TRACK_SNAP_DISTANCE_MM } from '../../../../constants/scenery';
import { FLOOR_Y, GROUND_Y, RAIL_TOP_Y, TIE_TOP_Y } from '../../../../constants/scene3d';
import { toRad } from '../../../../geometry/geometryUtils';
import { Instances } from '../Instances';
import { createGlowTexture } from '../textures';
import type { TrackIndex } from '../worldTrack';
import type { ModelGeometry } from './modelBuilder';
import { getObjectModel } from './objectModels';
import type { Terrain } from './terrain';

const solidMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.78,
  side: THREE.DoubleSide,
});
const glassMaterial = new THREE.MeshStandardMaterial({
  color: '#33434f',
  roughness: 0.12,
  metalness: 0.2,
});
const litWindowMaterial = new THREE.MeshBasicMaterial({ color: '#ffd685' });
const lampMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
const lampOffMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  color: '#8a8a8a',
  roughness: 0.4,
});
const glowMaterial = new THREE.MeshBasicMaterial({
  map: createGlowTexture(),
  color: '#ffb85c',
  transparent: true,
  opacity: 0.75,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  polygonOffset: true,
  polygonOffsetFactor: -4,
  polygonOffsetUnits: -8,
});
const glowGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

const UP = new THREE.Vector3(0, 1, 0);

function baseHeight({ objectType, x, y }: SceneryObject, terrain: Terrain, tracks: TrackIndex) {
  const { category, snapsToTrack } = OBJECT_DEFINITIONS[objectType];
  if (category === 'Room') return FLOOR_Y;
  if (snapsToTrack) {
    const track = tracks.nearest(x, y, TRACK_SNAP_DISTANCE_MM);
    if (objectType === 'tunnelPortal') return (track?.y ?? 0) + GROUND_Y;
    if (track) return track.y + (category === 'Rolling stock' ? RAIL_TOP_Y : TIE_TOP_Y);
  }
  return terrain.heightAt(x, y);
}

function objectMatrix(object: SceneryObject, y: number) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(object.x, y, object.y),
    new THREE.Quaternion().setFromAxisAngle(UP, -toRad(object.rotationDeg)),
    new THREE.Vector3(object.scale, object.scale, object.scale)
  );
}

function glowMatrix(object: SceneryObject, y: number) {
  const { widthMm, depthMm } = OBJECT_DEFINITIONS[object.objectType];
  const isLamp = object.objectType === 'streetLamp';
  const reach = isLamp ? 190 : 110;
  return new THREE.Matrix4().compose(
    new THREE.Vector3(object.x, y + 0.6, object.y),
    new THREE.Quaternion().setFromAxisAngle(UP, -toRad(object.rotationDeg)),
    new THREE.Vector3(
      ((isLamp ? 0 : widthMm) + reach) * object.scale,
      1,
      ((isLamp ? 0 : depthMm) + reach) * object.scale
    )
  );
}

interface Batch {
  key: string;
  model: ModelGeometry;
  lit: boolean;
  matrices: THREE.Matrix4[];
}

interface SceneryObjects3DProps {
  objects: SceneryObject[];
  terrain: Terrain;
  tracks: TrackIndex;
  night: boolean;
  /** Objects whose lights are on; null means every light works */
  litObjectIds: Set<string> | null;
}

const LIT_CATEGORIES = new Set(['Buildings', 'Railway']);

export const SceneryObjects3D = memo(function SceneryObjects3D({
  objects,
  terrain,
  tracks,
  night,
  litObjectIds,
}: SceneryObjects3DProps) {
  const { batches, glows } = useMemo(() => {
    const byKey = new Map<string, Batch>();
    const pools: THREE.Matrix4[] = [];
    for (const object of objects) {
      const { category } = OBJECT_DEFINITIONS[object.objectType];
      const wired = LIT_CATEGORIES.has(category);
      const lit = !wired || litObjectIds === null || litObjectIds.has(object.id);
      const key = `${object.objectType}:${object.color ?? ''}:${lit}`;
      const y = baseHeight(object, terrain, tracks);
      const batch = byKey.get(key) ?? {
        key,
        model: getObjectModel(object.objectType, object.color),
        lit,
        matrices: [],
      };
      batch.matrices.push(objectMatrix(object, y));
      byKey.set(key, batch);
      const glows = category === 'Buildings' && object.objectType !== 'parasol';
      if (lit && glows) pools.push(glowMatrix(object, y));
    }
    return { batches: [...byKey.values()], glows: pools };
  }, [objects, terrain, tracks, litObjectIds]);

  return (
    <group>
      {batches.map(({ key, model, lit, matrices }) => (
        <group key={key}>
          {model.solid && (
            <Instances geometry={model.solid} material={solidMaterial} matrices={matrices} />
          )}
          {model.window && (
            <Instances
              geometry={model.window}
              material={night && lit ? litWindowMaterial : glassMaterial}
              matrices={matrices}
              castShadow={false}
            />
          )}
          {model.lamp && (
            <Instances
              geometry={model.lamp}
              material={lit ? lampMaterial : lampOffMaterial}
              matrices={matrices}
              castShadow={false}
            />
          )}
        </group>
      ))}
      {night && (
        <Instances
          geometry={glowGeometry}
          material={glowMaterial}
          matrices={glows}
          castShadow={false}
          receiveShadow={false}
        />
      )}
    </group>
  );
});
