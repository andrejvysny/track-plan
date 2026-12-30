import type { PlacedItem } from '../types/layout';
import type { ComponentGeometry, Vec2 } from '../types/trackSystem';
import { TRACK_SNAP_DISTANCE_MM } from '../constants/scenery';
import { projectPointToSegment } from '../utils/shapeGeometry';
import { normalizeAngle, rotatePointLocal } from './trackGeometry';
import { sampleTrackPath } from './trackPath2D';

type Pose = { x: number; y: number; rotationDeg: number };

/** World-space centerline segments of every placed track. */
export function trackSegments(
  items: PlacedItem[],
  geometries: Map<string, ComponentGeometry>
): [Vec2, Vec2][] {
  return items.flatMap((item) => {
    const geometry = geometries.get(item.componentId);
    if (!geometry) return [];
    return sampleTrackPath(geometry.buildPathD()).flatMap((line) => {
      const world = line.map((p) => {
        const r = rotatePointLocal(p.x, p.y, item.rotationDeg);
        return { x: r.x + item.x, y: r.y + item.y };
      });
      return world.slice(1).map((p, i): [Vec2, Vec2] => [world[i], p]);
    });
  });
}

/** Move a pose onto the nearest track, keeping whichever travel direction it is closer to. */
export function snapPoseToTrack(pose: Pose, segments: [Vec2, Vec2][]): Pose | null {
  let best: Pose | null = null;
  let bestDistance = TRACK_SNAP_DISTANCE_MM;
  for (const [a, b] of segments) {
    const { point, distance } = projectPointToSegment(pose, a, b);
    if (distance >= bestDistance) continue;
    bestDistance = distance;
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const reversed = Math.abs(normalizeAngle(angle - pose.rotationDeg)) > 90;
    best = { ...point, rotationDeg: normalizeAngle(reversed ? angle + 180 : angle) };
  }
  return best;
}
