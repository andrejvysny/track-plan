import * as THREE from 'three';
import type { PlacedItem } from '../../../types/layout';
import type { TrackComponentDefinition } from '../../../types/trackSystem';
import { toRad } from '../../../geometry/geometryUtils';
import { applyElevationToCurves } from '../../../geometry/trackGeometry3D';
import { getCachedTrackGeometry } from '../../../geometry/trackGeometryCache3D';

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const CELL_MM = 60;
const SAMPLE_STEP_MM = 12;

export type TrackRun = THREE.Vector3[];

export function curvePoints(curve: THREE.Curve<THREE.Vector3>): THREE.Vector3[] {
  if (curve instanceof THREE.LineCurve3) return [curve.v1, curve.v2];
  if (curve instanceof THREE.CatmullRomCurve3) return curve.points;
  return curve.getPoints(16);
}

/** Centerlines of every placed track in world space, including elevation. */
export function worldTrackRuns(
  items: PlacedItem[],
  componentMap: Map<string, TrackComponentDefinition>
): TrackRun[] {
  return items.flatMap((item) => {
    const def = componentMap.get(item.componentId);
    if (!def) return [];
    const { curves } = getCachedTrackGeometry(def);
    const angle = -toRad(item.rotationDeg);
    return applyElevationToCurves(curves, item.connectorElevationsMm).map(({ centerline }) =>
      curvePoints(centerline).map((p) => {
        const world = p.clone().applyAxisAngle(Y_AXIS, angle);
        return world.set(world.x + item.x, world.y, world.z + item.y);
      })
    );
  });
}

export interface TrackIndex {
  /** Closest track centerline within `radius`, with its elevation. */
  nearest(x: number, z: number, radius: number): { distance: number; y: number } | null;
  /** Elevation of the lowest track within `radius`. */
  lowest(x: number, z: number, radius: number): number | null;
}

/** Points along a run, at most `step` mm apart. */
export function resampleRun(run: TrackRun, step: number): THREE.Vector3[] {
  return run.flatMap((p, i) => {
    if (i === 0) return [p];
    const previous = run[i - 1];
    const count = Math.max(1, Math.ceil(previous.distanceTo(p) / step));
    return Array.from({ length: count }, (_, k) => previous.clone().lerp(p, (k + 1) / count));
  });
}

export function createTrackIndex(runs: TrackRun[]): TrackIndex {
  const cells = new Map<string, THREE.Vector3[]>();
  const cellOf = (value: number) => Math.floor(value / CELL_MM);
  for (const point of runs.flatMap((run) => resampleRun(run, SAMPLE_STEP_MM))) {
    const key = `${cellOf(point.x)}:${cellOf(point.z)}`;
    const cell = cells.get(key);
    if (cell) cell.push(point);
    else cells.set(key, [point]);
  }

  const visit = (
    x: number,
    z: number,
    radius: number,
    callback: (distance: number, y: number) => void
  ) => {
    for (let cx = cellOf(x - radius); cx <= cellOf(x + radius); cx++) {
      for (let cz = cellOf(z - radius); cz <= cellOf(z + radius); cz++) {
        for (const p of cells.get(`${cx}:${cz}`) ?? []) {
          const distance = Math.hypot(p.x - x, p.z - z);
          if (distance <= radius) callback(distance, p.y);
        }
      }
    }
  };

  return {
    nearest(x, z, radius) {
      let distance = Infinity;
      let y = 0;
      visit(x, z, radius, (candidate, height) => {
        if (candidate < distance) [distance, y] = [candidate, height];
      });
      return distance === Infinity ? null : { distance, y };
    },
    lowest(x, z, radius) {
      let lowest = Infinity;
      visit(x, z, radius, (_distance, height) => (lowest = Math.min(lowest, height)));
      return lowest === Infinity ? null : lowest;
    },
  };
}
