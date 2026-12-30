import { memo, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { PathMaterial, SceneryPath } from '../../../../types/scenery';
import type { Vec2 } from '../../../../types/trackSystem';
import { FLOOR_Y, WALL_TOP_Y } from '../../../../constants/scene3d';
import { capEnds, sweepProfile, type ProfileCorner } from '../../../../geometry/meshBuilders';
import { flattenOutline } from '../../../../geometry/outline';
import { pointsAlong } from '../../../../geometry/scatter';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Terrain } from './terrain';

const material = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.88,
  side: THREE.DoubleSide,
});
const paneMaterial = new THREE.MeshStandardMaterial({
  color: '#cfe6f2',
  transparent: true,
  opacity: 0.22,
  roughness: 0.05,
  side: THREE.DoubleSide,
  depthWrite: false,
});

const color = (hex: string) => new THREE.Color(hex);
const PLATFORM_TOP = 15;
/** Walls end just below the layout so that they never hide it */
const WALL_CUT_Y = -90;

const box = (half: number, bottom: number, top: number, side: string, cover = side) =>
  [
    [-half, bottom],
    [-half, top, color(side)],
    [half, top, color(cover)],
    [half, bottom, color(side)],
  ] satisfies ProfileCorner[];

const shifted = (profile: ProfileCorner[], across: number): ProfileCorner[] =>
  profile.map(([x, y, tint]) => [x + across, y, tint]);

/** Cross-sections (relative to the ground) that are swept along each raised path. */
const PROFILES: Partial<Record<PathMaterial, (width: number) => ProfileCorner[][]>> = {
  platform: (w) => [
    [
      [-w / 2, 0],
      [-w / 2, PLATFORM_TOP, color('#8e8c86')],
      [-w / 2 + 2.5, PLATFORM_TOP, color('#f2f1ec')],
      [w / 2 - 2.5, PLATFORM_TOP, color('#b7b5ae')],
      [w / 2, PLATFORM_TOP, color('#f2f1ec')],
      [w / 2, 0, color('#8e8c86')],
    ],
  ],
  bridge: (w) => [
    shifted(box(2.5, 0, 17, '#7d7a72', '#a5a299'), -w / 2),
    shifted(box(2.5, 0, 17, '#7d7a72', '#a5a299'), w / 2),
  ],
  fence: () => [box(0.5, 4, 5.4, '#6b563f'), box(0.5, 9.5, 10.9, '#6b563f')],
};

const lift = (line: Vec2[], heightAt: (x: number, z: number) => number) =>
  line.map((p) => new THREE.Vector3(p.x, heightAt(p.x, p.y), p.y));

const sweep = (points: THREE.Vector3[], profile: ProfileCorner[]) => [
  sweepProfile(points, profile),
  capEnds(points, profile),
];

function fencePosts(line: Vec2[], heightAt: Terrain['heightAt']) {
  return pointsAlong(line, 22, false).map(({ x, y, angle }) => {
    const post = [new THREE.Vector3(x, heightAt(x, y), y)];
    post.push(
      post[0]
        .clone()
        .add(new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(1.6))
    );
    return sweep(post, box(0.9, 0, 13, '#57452f'));
  });
}

function buildStructure(path: SceneryPath, terrain: Terrain): THREE.BufferGeometry[] {
  const line = flattenOutline(path.points, path.smooth, false);
  if (path.material === 'wall' || path.material === 'window') {
    const floor = lift(line, () => 0);
    const tint = path.material === 'wall' ? '#d9d5cc' : '#c9c6be';
    return sweep(floor, box(path.widthMm / 2, FLOOR_Y, WALL_CUT_Y, tint, '#6f6c66'));
  }
  const profiles = PROFILES[path.material]?.(path.widthMm) ?? [];
  const points = lift(line, terrain.heightAt);
  const parts = profiles.flatMap((profile) => sweep(points, profile));
  if (path.material === 'fence') parts.push(...fencePosts(line, terrain.heightAt).flat());
  return parts;
}

/** Frame and glass standing on the cut wall. */
function buildWindow(path: SceneryPath) {
  const line = lift(flattenOutline(path.points, path.smooth, false), () => 0);
  return {
    frame: [
      ...sweep(line, box(18, WALL_CUT_Y, WALL_CUT_Y + 40, '#f4f4f1')),
      ...sweep(line, box(18, WALL_TOP_Y - 30, WALL_TOP_Y, '#f4f4f1')),
    ],
    pane: [sweepProfile(line, box(3, WALL_CUT_Y + 40, WALL_TOP_Y - 30, '#ffffff'))],
  };
}

function merge(parts: THREE.BufferGeometry[]) {
  if (parts.length === 0) return null;
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

/** Platforms, bridge parapets, fences and room walls. */
export const Structures3D = memo(function Structures3D({
  paths,
  terrain,
}: {
  paths: SceneryPath[];
  terrain: Terrain;
}) {
  const { solid, panes } = useMemo(() => {
    const usable = paths.filter((path) => path.points.length > 1);
    const windows = usable.filter((path) => path.material === 'window').map(buildWindow);
    return {
      solid: merge([
        ...usable.flatMap((path) => buildStructure(path, terrain)),
        ...windows.flatMap(({ frame }) => frame),
      ]),
      panes: merge(windows.flatMap(({ pane }) => pane)),
    };
  }, [paths, terrain]);

  useEffect(
    () => () => {
      solid?.dispose();
      panes?.dispose();
    },
    [solid, panes]
  );

  return (
    <group>
      {solid && <mesh geometry={solid} material={material} castShadow receiveShadow />}
      {panes && <mesh geometry={panes} material={paneMaterial} />}
    </group>
  );
});
