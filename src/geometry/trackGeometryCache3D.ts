import * as THREE from 'three';
import type { TrackComponentDefinition } from '../types/trackSystem';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RAIL_TOP_Y, TIE_SPACING_MM, TIE_TOP_Y } from '../constants/scene3d';
import { sweepProfile, type ProfileCorner } from './meshBuilders';
import { getTrackCurves3D, type TrackCurve3D } from './trackGeometry3D';

/** Rails are only 2 mm thick, so clicks are tested against a tube as wide as the ties. */
const PICK_RADIUS_MM = 14;

const RUST = new THREE.Color('#6b4a38');
const STEEL = new THREE.Color('#cfd6dd');

/** Rusty web and foot with a polished head, like a real rail. */
const RAIL_PROFILE: ProfileCorner[] = [
  [-1.4, TIE_TOP_Y],
  [-1.4, TIE_TOP_Y + 0.5, RUST],
  [-0.45, TIE_TOP_Y + 0.8, RUST],
  [-0.45, RAIL_TOP_Y - 0.8, RUST],
  [-0.8, RAIL_TOP_Y - 0.6, RUST],
  [-0.8, RAIL_TOP_Y, STEEL],
  [0.8, RAIL_TOP_Y, STEEL],
  [0.8, RAIL_TOP_Y - 0.6, STEEL],
  [0.45, RAIL_TOP_Y - 0.8, RUST],
  [0.45, TIE_TOP_Y + 0.8, RUST],
  [1.4, TIE_TOP_Y + 0.5, RUST],
  [1.4, TIE_TOP_Y, RUST],
];

/** Both rails of every route of a track piece, merged into one geometry. */
export function buildRailGeometry(curves: TrackCurve3D[]): THREE.BufferGeometry {
  const rails = curves.flatMap(({ leftRail, rightRail, lengthMm }) => {
    const straight = leftRail instanceof THREE.LineCurve3;
    const segments = straight ? 1 : Math.max(8, Math.ceil(lengthMm / 8));
    return [leftRail, rightRail].map((rail) =>
      sweepProfile(rail.getPoints(segments), RAIL_PROFILE)
    );
  });
  const merged = mergeGeometries(rails);
  rails.forEach((rail) => rail.dispose());
  return merged;
}

export function buildPickGeometries(curves: TrackCurve3D[]): THREE.TubeGeometry[] {
  return curves.map(
    ({ centerline, lengthMm }) =>
      new THREE.TubeGeometry(
        centerline,
        Math.max(2, Math.ceil(lengthMm / 30)),
        PICK_RADIUS_MM,
        4,
        false
      )
  );
}

export interface CachedTrackGeometry {
  railGeometry: THREE.BufferGeometry;
  pickGeometries: THREE.TubeGeometry[];
  tiePositions: {
    position: THREE.Vector3;
    rotationY: number;
    t: number;
    startConnectorKey: string | null;
    endConnectorKey: string | null;
  }[];
  curves: TrackCurve3D[];
}

const cache = new Map<string, CachedTrackGeometry>();

function buildCacheKey(def: TrackComponentDefinition): string {
  return JSON.stringify({
    id: def.id,
    type: def.type,
    lengthMm: def.lengthMm ?? null,
    radiusMm: def.radiusMm ?? null,
    angleDeg: def.angleDeg ?? null,
    clockwise: def.clockwise ?? null,
    meta: def.meta ?? null,
  });
}

export function getCachedTrackGeometry(def: TrackComponentDefinition): CachedTrackGeometry {
  const cacheKey = buildCacheKey(def);
  const existing = cache.get(cacheKey);
  if (existing) return existing;

  const curves = getTrackCurves3D(def);
  const tiePositions: {
    position: THREE.Vector3;
    rotationY: number;
    t: number;
    startConnectorKey: string | null;
    endConnectorKey: string | null;
  }[] = [];

  for (const curve of curves) {
    const numTies = Math.max(1, Math.round(curve.lengthMm / TIE_SPACING_MM));
    for (let i = 0; i < numTies; i++) {
      // Half a pitch in from both ends keeps the spacing even across joints.
      const t = (i + 0.5) / numTies;
      const point = curve.centerline.getPoint(t);
      const tangent = curve.centerline.getTangent(t);
      tiePositions.push({
        position: point,
        rotationY: Math.atan2(tangent.x, tangent.z),
        t,
        startConnectorKey: curve.startConnectorKey,
        endConnectorKey: curve.endConnectorKey,
      });
    }
  }

  const entry: CachedTrackGeometry = {
    railGeometry: buildRailGeometry(curves),
    pickGeometries: buildPickGeometries(curves),
    tiePositions,
    curves,
  };
  cache.set(cacheKey, entry);
  return entry;
}

export function clearTrackGeometryCache(): void {
  for (const entry of cache.values()) {
    for (const geo of [entry.railGeometry, ...entry.pickGeometries]) {
      geo.dispose();
    }
  }
  cache.clear();
}
