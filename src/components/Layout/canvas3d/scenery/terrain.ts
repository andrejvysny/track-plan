import * as THREE from 'three';
import type { Vec2 } from '../../../../types/trackSystem';
import type { SceneryArea } from '../../../../types/scenery';
import {
  type Bounds,
  expandBounds,
  mergeBounds,
  pointsToBounds,
} from '../../../../geometry/geometryUtils';
import { flattenOutline } from '../../../../geometry/outline';
import { GROUND_Y, TUNNEL_HILL_HEIGHT_MM } from '../../../../constants/scene3d';
import { pointInPolygon, projectPointToSegment } from '../../../../utils/shapeGeometry';
import type { TrackIndex } from '../worldTrack';

const MIN_CELL_MM = 16;
const MAX_CELLS = 40000;
const SLOPE_MM = 110;
/** Over a track the hill rises like a cliff, so the portal is not buried in a slope */
const CLIFF_MM = 8;
const TRACK_REACH_MM = 95;

export interface Terrain {
  heightAt(x: number, z: number): number;
  /** Surface of all hills, or null when the ground is flat */
  hills: THREE.BufferGeometry | null;
  /** Cut faces where a hill reaches the edge of a board */
  cutFaces: THREE.BufferGeometry | null;
}

const smoothstep = (value: number) => {
  const t = Math.min(Math.max(value, 0), 1);
  return t * t * (3 - 2 * t);
};

/** Distance to the outline, negative outside. */
function signedDistance(p: Vec2, outline: Vec2[]) {
  let distance = Infinity;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    distance = Math.min(distance, projectPointToSegment(p, a, b).distance);
  });
  return pointInPolygon(p, outline) ? distance : -distance;
}

function hillHeight(distance: number, x: number, z: number, tracks: TrackIndex) {
  if (distance <= 0) return Math.max(distance, -20) * 0.6;
  const track = tracks.nearest(x, z, TRACK_REACH_MM);
  const openness = track ? smoothstep((track.distance - 50) / (TRACK_REACH_MM - 50)) : 1;
  const slope = CLIFF_MM + (SLOPE_MM - CLIFF_MM) * openness;
  const waves = 14 * Math.sin(x / 130) * Math.cos(z / 95) + 8 * Math.sin((x + z) / 57);
  const summit = TUNNEL_HILL_HEIGHT_MM + 22 + waves + Math.max(track?.y ?? 0, 0);
  return summit * smoothstep(distance / slope);
}

function hillMesh(heightAt: (x: number, z: number) => number, area: Bounds, uv: Bounds) {
  const width = area.maxX - area.minX;
  const depth = area.maxY - area.minY;
  const cell = Math.max(MIN_CELL_MM, Math.sqrt((width * depth) / MAX_CELLS));
  const columns = Math.ceil(width / cell) + 1;
  const rows = Math.ceil(depth / cell) + 1;
  const positions = new Float32Array(columns * rows * 3);
  const uvs = new Float32Array(columns * rows * 2);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const i = row * columns + column;
      const x = area.minX + column * cell;
      const z = area.minY + row * cell;
      positions.set([x, heightAt(x, z), z], i * 3);
      uvs.set(
        [(x - uv.minX) / (uv.maxX - uv.minX), 1 - (z - uv.minY) / (uv.maxY - uv.minY)],
        i * 2
      );
    }
  }
  const indices: number[] = [];
  for (let row = 0; row + 1 < rows; row++) {
    for (let column = 0; column + 1 < columns; column++) {
      const a = row * columns + column;
      const corners = [a, a + 1, a + columns, a + columns + 1];
      if (corners.every((i) => positions[i * 3 + 1] <= GROUND_Y)) continue;
      indices.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function boardCuts(heightAt: (x: number, z: number) => number, boards: Vec2[][]) {
  const positions: number[] = [];
  for (const board of boards) {
    board.forEach((a, i) => {
      const b = board[(i + 1) % board.length];
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 12));
      const samples = Array.from({ length: steps + 1 }, (_, k) => {
        const x = a.x + ((b.x - a.x) * k) / steps;
        const z = a.y + ((b.y - a.y) * k) / steps;
        return { x, z, y: Math.max(heightAt(x, z), GROUND_Y) };
      });
      for (let k = 1; k < samples.length; k++) {
        const [p, q] = [samples[k - 1], samples[k]];
        if (p.y <= GROUND_Y && q.y <= GROUND_Y) continue;
        positions.push(p.x, GROUND_Y, p.z, q.x, GROUND_Y, q.z, q.x, q.y, q.z);
        positions.push(p.x, GROUND_Y, p.z, q.x, q.y, q.z, p.x, p.y, p.z);
      }
    });
  }
  if (positions.length === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Raises every area that covers tracks into a hill the trains can pass under. */
export function buildTerrain(
  covers: SceneryArea[],
  boards: Vec2[][],
  tracks: TrackIndex,
  uvBounds: Bounds
): Terrain {
  if (covers.length === 0) return { heightAt: () => GROUND_Y, hills: null, cutFaces: null };

  const shapes = covers.map((area) => {
    const outline = flattenOutline(area.points, area.smooth, true);
    return { outline, bounds: expandBounds(pointsToBounds(outline), 40) };
  });
  const heightAt = (x: number, z: number) => {
    let distance = -Infinity;
    for (const { outline, bounds } of shapes) {
      if (x < bounds.minX || x > bounds.maxX || z < bounds.minY || z > bounds.maxY) continue;
      distance = Math.max(distance, signedDistance({ x, y: z }, outline));
    }
    return GROUND_Y + hillHeight(distance, x, z, tracks);
  };
  const area = shapes.reduce<Bounds | null>((all, { bounds }) => mergeBounds(all, bounds), null);
  return {
    heightAt: (x, z) => Math.max(heightAt(x, z), GROUND_Y),
    hills: area && hillMesh(heightAt, area, uvBounds),
    cutFaces: boardCuts(heightAt, boards),
  };
}
