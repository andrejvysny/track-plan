import { memo, useMemo } from 'react';
import * as THREE from 'three';
import type { SceneryArea, SceneryPath } from '../../../../types/scenery';
import type { Vec2 } from '../../../../types/trackSystem';
import { BALLAST_HALF_WIDTH_MM } from '../../../../constants/scene3d';
import { flattenOutline } from '../../../../geometry/outline';
import {
  pointsAlong,
  scatterInside,
  seededRandom,
  type Random,
} from '../../../../geometry/scatter';
import { pointInPolygon, projectPointToSegment } from '../../../../utils/shapeGeometry';
import { Instances } from '../Instances';
import type { TrackIndex } from '../worldTrack';
import { ModelBuilder } from './modelBuilder';
import type { Terrain } from './terrain';

const FOREST_SPACING_MM = 42;
const ROCK_SPACING_MM = 32;
const FOLIAGE = ['#4a6b34', '#567a3c', '#3f5f2f', '#648745', '#718f4b'];
const CONIFERS = ['#35562f', '#2f4d2c', '#416538'];
const STONES = ['#a9aba6', '#bfc1bd', '#94968f', '#cbccc8'];

const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });

// Light-weight versions of the tree models: a forest easily holds thousands of them.
const GEOMETRIES = {
  broadleaf: new ModelBuilder()
    .column([0, 0, 0], 3, 26, '#6a4f37', { sides: 5 })
    .blob([0, 45, 0], [21, 24, 21], '#ffffff')
    .blob([10, 34, 7], [14, 13, 14], '#dddddd', 0)
    .blob([-9, 37, -8], [14, 13, 14], '#e6e6e6', 0)
    .build().solid,
  conifer: new ModelBuilder()
    .column([0, 0, 0], 2.6, 14, '#5a4230', { sides: 5 })
    .column([0, 10, 0], 20, 34, '#d8d8d8', { top: 3, sides: 7 })
    .column([0, 30, 0], 15, 30, '#ececec', { top: 2, sides: 7 })
    .column([0, 50, 0], 10, 28, '#ffffff', { top: 0.3, sides: 7 })
    .build().solid,
  stone: new ModelBuilder().blob([0, 0.2, 0], [1, 0.8, 0.85], '#ffffff', 0).build().solid,
  hedge: new ModelBuilder().blob([0, 0.55, 0], [1, 0.95, 1], '#ffffff').build().solid,
} satisfies Record<string, THREE.BufferGeometry | undefined>;

type Kind = keyof typeof GEOMETRIES;
type Batches = Record<Kind, { matrices: THREE.Matrix4[]; colors: THREE.Color[] }>;

const UP = new THREE.Vector3(0, 1, 0);

interface Obstacle {
  line: Vec2[];
  reach: number;
}

interface VegetationProps {
  areas: SceneryArea[];
  paths: SceneryPath[];
  boards: Vec2[][];
  terrain: Terrain;
  tracks: TrackIndex;
}

function createPlanter({ paths, boards, terrain, tracks }: VegetationProps) {
  const batches: Batches = {
    broadleaf: { matrices: [], colors: [] },
    conifer: { matrices: [], colors: [] },
    stone: { matrices: [], colors: [] },
    hedge: { matrices: [], colors: [] },
  };
  const obstacles: Obstacle[] = paths
    .filter(({ material: kind }) => kind !== 'fence' && kind !== 'hedge')
    .map((path) => ({
      line: flattenOutline(path.points, path.smooth, false),
      reach: path.widthMm / 2,
    }));

  const isFree = (p: Vec2, radius: number) => {
    if (!boards.some((board) => pointInPolygon(p, board))) return false;
    const track = tracks.nearest(p.x, p.y, BALLAST_HALF_WIDTH_MM + radius);
    // Trees may stand on a hill above the track, but not on the ballast.
    if (track && terrain.heightAt(p.x, p.y) < track.y + 60) return false;
    return obstacles.every(({ line, reach }) =>
      line.every((b, i) => {
        if (i === 0) return true;
        return projectPointToSegment(p, line[i - 1], b).distance > reach + radius * 0.6;
      })
    );
  };

  const plant = (kind: Kind, p: Vec2, size: Vec2, color: string, random: Random) => {
    batches[kind].matrices.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, terrain.heightAt(p.x, p.y) - 0.5, p.y),
        new THREE.Quaternion().setFromAxisAngle(UP, random() * Math.PI * 2),
        new THREE.Vector3(size.x, size.y, size.x)
      )
    );
    batches[kind].colors.push(new THREE.Color(color));
  };
  return { batches, isFree, plant };
}

const pick = (list: string[], random: Random) => list[Math.floor(random() * list.length)];

function plantAll(props: VegetationProps): Batches {
  const { batches, isFree, plant } = createPlanter(props);
  props.areas.forEach((area, areaIndex) => {
    if (area.material !== 'forest' && area.material !== 'rock') return;
    const outline = flattenOutline(area.points, area.smooth, true);
    const random = seededRandom(area.id);
    const isForest = area.material === 'forest';
    // Later areas are painted over earlier ones, so nothing grows through them.
    const above = props.areas
      .slice(areaIndex + 1)
      .map((other) => flattenOutline(other.points, other.smooth, true));
    const spacing = isForest ? FOREST_SPACING_MM : ROCK_SPACING_MM;
    for (const p of scatterInside(outline, spacing, random)) {
      const radius = isForest ? 14 : 10;
      if (above.some((other) => pointInPolygon(p, other)) || !isFree(p, radius)) continue;
      if (!isForest) {
        const r = 9 + random() * 14;
        plant('stone', p, { x: r, y: r * (0.7 + random() * 0.5) }, pick(STONES, random), random);
        continue;
      }
      const size = 0.75 + random() * 0.5;
      const conifer = random() < 0.35;
      const color = pick(conifer ? CONIFERS : FOLIAGE, random);
      const height = size * (0.9 + random() * 0.25);
      plant(conifer ? 'conifer' : 'broadleaf', p, { x: size, y: height }, color, random);
    }
  });
  for (const path of props.paths) {
    if (path.material !== 'hedge') continue;
    const random = seededRandom(path.id);
    const r = path.widthMm * 0.6;
    for (const p of pointsAlong(flattenOutline(path.points, path.smooth, false), r, false)) {
      const size = { x: r * (0.9 + random() * 0.2), y: r * 1.2 };
      plant('hedge', p, size, pick(FOLIAGE, random), random);
    }
  }
  return batches;
}

/** Trees, stones and hedges scattered over the terrain; the same seed as the 2D plan. */
export const Vegetation3D = memo(function Vegetation3D(props: VegetationProps) {
  const { areas, paths, boards, terrain, tracks } = props;
  const batches = useMemo(
    () => plantAll({ areas, paths, boards, terrain, tracks }),
    [areas, paths, boards, terrain, tracks]
  );
  return (
    <group>
      {(Object.keys(GEOMETRIES) as Kind[]).map((kind) => {
        const geometry = GEOMETRIES[kind];
        if (!geometry) return null;
        const { matrices, colors } = batches[kind];
        return (
          <Instances
            key={kind}
            geometry={geometry}
            material={material}
            matrices={matrices}
            colors={colors}
          />
        );
      })}
    </group>
  );
});
