import { memo, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sweepProfile, type ProfileCorner } from '../../../geometry/meshBuilders';
import { BALLAST_HALF_WIDTH_MM, BALLAST_TOP_Y, GROUND_Y } from '../../../constants/scene3d';
import { createBallastTexture } from './textures';
import { resampleRun, type TrackIndex, type TrackRun } from './worldTrack';
import { Instances } from './Instances';

const ballastMaterial = new THREE.MeshStandardMaterial({
  map: createBallastTexture(),
  roughness: 1,
  side: THREE.DoubleSide,
});
const deckMaterial = new THREE.MeshStandardMaterial({
  color: '#8f918d',
  roughness: 0.9,
  side: THREE.DoubleSide,
});
const pillarGeometry = new THREE.BoxGeometry(12, 1, 34);

const BALLAST_SHOULDER_MM = 17;
/** Tracks higher than this stand on a deck with pillars instead of an embankment */
const VIADUCT_MIN_Y = 22;
const PILLAR_SPACING_MM = 130;
const PILLAR_CLEARANCE_MM = 34;
const DECK_BOTTOM_Y = GROUND_Y - 7;

const BALLAST_PROFILE: ProfileCorner[] = [
  [-BALLAST_HALF_WIDTH_MM, GROUND_Y - 1],
  [-BALLAST_SHOULDER_MM, BALLAST_TOP_Y],
  [BALLAST_SHOULDER_MM, BALLAST_TOP_Y],
  [BALLAST_HALF_WIDTH_MM, GROUND_Y - 1],
];
const DECK_PROFILE: ProfileCorner[] = [
  [-27, DECK_BOTTOM_Y],
  [-27, GROUND_Y + 5],
  [-24, GROUND_Y + 5],
  [-24, GROUND_Y - 0.5],
  [24, GROUND_Y - 0.5],
  [24, GROUND_Y + 5],
  [27, GROUND_Y + 5],
  [27, DECK_BOTTOM_Y],
  [-27, DECK_BOTTOM_Y],
];

function mergeOrNull(geometries: THREE.BufferGeometry[]) {
  if (geometries.length === 0) return null;
  const merged = mergeGeometries(geometries);
  geometries.forEach((geometry) => geometry.dispose());
  return merged;
}

/** Ballast texture is projected from above, so overlapping switch routes look identical. */
function projectUvFromAbove(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i), position.getZ(i));
}

/** Sloped sides of a track that climbs up from the ground. */
function embankment(run: TrackRun) {
  const parts: number[] = [];
  const uvs: number[] = [];
  for (let i = 1; i < run.length; i++) {
    const [a, b] = [run[i - 1], run[i]];
    if (Math.max(a.y, b.y) <= 0.01 || Math.min(a.y, b.y) >= VIADUCT_MIN_Y) continue;
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = -(b.z - a.z) / length;
    const nz = (b.x - a.x) / length;
    for (const side of [-1, 1]) {
      const corner = (p: THREE.Vector3, top: boolean) => {
        const reach = side * (BALLAST_HALF_WIDTH_MM + (top ? 0 : Math.max(p.y, 0) * 0.5));
        return [p.x + nx * reach, top ? p.y + GROUND_Y : GROUND_Y - 1, p.z + nz * reach];
      };
      const quad = [corner(a, false), corner(b, false), corner(b, true), corner(a, true)];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        parts.push(...quad[k]);
        uvs.push(quad[k][0], quad[k][2]);
      }
    }
  }
  if (parts.length === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(parts, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** Consecutive stretches of a run that are high enough for a viaduct. */
function viaductStretches(run: TrackRun): TrackRun[] {
  const stretches: TrackRun[] = [];
  let current: TrackRun = [];
  for (const point of run) {
    if (point.y >= VIADUCT_MIN_Y) current.push(point);
    else {
      if (current.length > 1) stretches.push(current);
      current = [];
    }
  }
  if (current.length > 1) stretches.push(current);
  return stretches;
}

function pillarMatrices(stretches: TrackRun[], index: TrackIndex) {
  const matrices: THREE.Matrix4[] = [];
  for (const run of stretches) {
    const points = resampleRun(run, 10);
    let travelled = PILLAR_SPACING_MM / 2;
    for (let i = 1; i < points.length; i++) {
      travelled += points[i].distanceTo(points[i - 1]);
      if (travelled < PILLAR_SPACING_MM) continue;
      const { x, y, z } = points[i];
      const crossing = index.lowest(x, z, PILLAR_CLEARANCE_MM);
      if (crossing !== null && crossing < y - 15) continue;
      travelled = 0;
      const height = y + DECK_BOTTOM_Y - GROUND_Y;
      const heading = Math.atan2(points[i].z - points[i - 1].z, points[i].x - points[i - 1].x);
      matrices.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, GROUND_Y + height / 2, z),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -heading),
          new THREE.Vector3(1, height, 1)
        )
      );
    }
  }
  return matrices;
}

interface TrackBedProps {
  runs: TrackRun[];
  index: TrackIndex;
}

/** Ballast under every track, embankments on ramps and viaducts for raised track. */
export const TrackBed = memo(function TrackBed({ runs, index }: TrackBedProps) {
  const { ballast, slopes, decks, pillars } = useMemo(() => {
    const beds = runs.map((run) => sweepProfile(run, BALLAST_PROFILE));
    beds.forEach(projectUvFromAbove);
    const fine = runs
      .filter((run) => run.some((p) => Math.abs(p.y) > 0.01))
      .map((run) => resampleRun(run, 10));
    const stretches = fine.flatMap(viaductStretches);
    return {
      ballast: mergeOrNull(beds),
      slopes: mergeOrNull(fine.map(embankment).filter((geometry) => geometry !== null)),
      decks: mergeOrNull(stretches.map((run) => sweepProfile(run, DECK_PROFILE))),
      pillars: pillarMatrices(stretches, index),
    };
  }, [runs, index]);

  useEffect(
    () => () => [ballast, slopes, decks].forEach((geometry) => geometry?.dispose()),
    [ballast, slopes, decks]
  );

  return (
    <group>
      {ballast && <mesh geometry={ballast} material={ballastMaterial} receiveShadow />}
      {slopes && <mesh geometry={slopes} material={ballastMaterial} receiveShadow castShadow />}
      {decks && <mesh geometry={decks} material={deckMaterial} receiveShadow castShadow />}
      <Instances geometry={pillarGeometry} material={deckMaterial} matrices={pillars} />
    </group>
  );
});
