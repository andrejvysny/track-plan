import * as THREE from 'three';
import type { TrackComponentDefinition } from '../types/trackSystem';
import { getComponentGeometry } from './trackGeometry';
import { HALF_GAUGE_MM, parseSvgPath, sampleArc, type PathSegment } from './trackPath2D';

export interface TrackCurve3D {
  centerline: THREE.Curve<THREE.Vector3>;
  leftRail: THREE.Curve<THREE.Vector3>;
  rightRail: THREE.Curve<THREE.Vector3>;
  lengthMm: number;
  startConnectorKey: string | null;
  endConnectorKey: string | null;
}

/** Offset a set of 3D points along the normal direction by a given distance */
function offsetCurvePoints(points: THREE.Vector3[], offset: number): THREE.Vector3[] {
  const result: THREE.Vector3[] = [];

  for (let i = 0; i < points.length; i++) {
    // Compute tangent
    let tangent: THREE.Vector3;
    if (i === 0) {
      tangent = new THREE.Vector3().subVectors(points[1], points[0]).normalize();
    } else if (i === points.length - 1) {
      tangent = new THREE.Vector3().subVectors(points[i], points[i - 1]).normalize();
    } else {
      tangent = new THREE.Vector3().subVectors(points[i + 1], points[i - 1]).normalize();
    }

    // Normal is perpendicular to tangent in XZ plane (Y is up)
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
    result.push(
      new THREE.Vector3(
        points[i].x + normal.x * offset,
        points[i].y,
        points[i].z + normal.z * offset
      )
    );
  }

  return result;
}

function segmentToCurve3D(
  segment: PathSegment,
  startConnectorKey: string | null,
  endConnectorKey: string | null
): TrackCurve3D {
  if (segment.type === 'line') {
    const start = new THREE.Vector3(segment.sx, 0, segment.sy);
    const end = new THREE.Vector3(segment.ex, 0, segment.ey);
    const centerline = new THREE.LineCurve3(start, end);
    const lengthMm = start.distanceTo(end);

    // For lines, compute normal from tangent direction
    const dx = segment.ex - segment.sx;
    const dy = segment.ey - segment.sy;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const nz = dx / len;

    const leftRail = new THREE.LineCurve3(
      new THREE.Vector3(segment.sx + nx * HALF_GAUGE_MM, 0, segment.sy + nz * HALF_GAUGE_MM),
      new THREE.Vector3(segment.ex + nx * HALF_GAUGE_MM, 0, segment.ey + nz * HALF_GAUGE_MM)
    );
    const rightRail = new THREE.LineCurve3(
      new THREE.Vector3(segment.sx - nx * HALF_GAUGE_MM, 0, segment.sy - nz * HALF_GAUGE_MM),
      new THREE.Vector3(segment.ex - nx * HALF_GAUGE_MM, 0, segment.ey - nz * HALF_GAUGE_MM)
    );

    return { centerline, leftRail, rightRail, lengthMm, startConnectorKey, endConnectorKey };
  }

  // Arc segment
  const radius = segment.rx!;
  const numSamples = Math.max(16, Math.ceil(radius * 0.1));

  // SVG Y → Three.js Z, Y stays at 0
  const centerPoints = sampleArc(segment, numSamples).map((p) => new THREE.Vector3(p.x, 0, p.y));

  const leftPoints = offsetCurvePoints(centerPoints, HALF_GAUGE_MM);
  const rightPoints = offsetCurvePoints(centerPoints, -HALF_GAUGE_MM);

  const centerline = new THREE.CatmullRomCurve3(centerPoints, false, 'centripetal');
  const leftRail = new THREE.CatmullRomCurve3(leftPoints, false, 'centripetal');
  const rightRail = new THREE.CatmullRomCurve3(rightPoints, false, 'centripetal');

  // Approximate length
  let lengthMm = 0;
  for (let i = 1; i < centerPoints.length; i++) {
    lengthMm += centerPoints[i].distanceTo(centerPoints[i - 1]);
  }

  return { centerline, leftRail, rightRail, lengthMm, startConnectorKey, endConnectorKey };
}

/** Convert a track component definition into 3D curve data for rendering */
export function getTrackCurves3D(def: TrackComponentDefinition): TrackCurve3D[] {
  const geometry = getComponentGeometry(def);
  const pathD = geometry.buildPathD();
  const segments = parseSvgPath(pathD);

  const connectorPositions = [
    { key: 'start', xMm: geometry.start.xMm, yMm: geometry.start.yMm },
    { key: 'end', xMm: geometry.end.xMm, yMm: geometry.end.yMm },
    ...Object.entries(geometry.extraConnectors ?? {}).map(([key, connector]) => ({
      key,
      xMm: connector.xMm,
      yMm: connector.yMm,
    })),
  ];

  const connectorToleranceMm = 0.2;
  const findConnectorKey = (xMm: number, yMm: number): string | null => {
    let best: { key: string; distance: number } | null = null;
    for (const connector of connectorPositions) {
      const distance = Math.hypot(connector.xMm - xMm, connector.yMm - yMm);
      if (!best || distance < best.distance) {
        best = { key: connector.key, distance };
      }
    }
    if (!best || best.distance > connectorToleranceMm) {
      return null;
    }
    return best.key;
  };

  return segments.map((seg) =>
    segmentToCurve3D(seg, findConnectorKey(seg.sx, seg.sy), findConnectorKey(seg.ex, seg.ey))
  );
}

/** Apply elevation (Y offsets) to track curves. Returns new curves with modified Y values. */
export function applyElevationToCurves(
  curves: TrackCurve3D[],
  connectorElevationsMm: Record<string, number> | undefined
): TrackCurve3D[] {
  return curves.map((curve) => {
    const yStart =
      (curve.startConnectorKey ? connectorElevationsMm?.[curve.startConnectorKey] : undefined) ?? 0;
    const yEnd =
      (curve.endConnectorKey ? connectorElevationsMm?.[curve.endConnectorKey] : undefined) ?? 0;

    if (curve.centerline instanceof THREE.LineCurve3) {
      const applyToLine = (line: THREE.LineCurve3) => {
        const s = line.v1.clone();
        const e = line.v2.clone();
        s.y = yStart;
        e.y = yEnd;
        return new THREE.LineCurve3(s, e);
      };
      return {
        centerline: applyToLine(curve.centerline),
        leftRail: applyToLine(curve.leftRail as THREE.LineCurve3),
        rightRail: applyToLine(curve.rightRail as THREE.LineCurve3),
        lengthMm: curve.lengthMm,
        startConnectorKey: curve.startConnectorKey,
        endConnectorKey: curve.endConnectorKey,
      };
    }

    // CatmullRomCurve3
    const applyToCatmull = (catmull: THREE.CatmullRomCurve3) => {
      const pts = catmull.points.map((p, i) => {
        const t = catmull.points.length > 1 ? i / (catmull.points.length - 1) : 0;
        const y = yStart + t * (yEnd - yStart);
        return new THREE.Vector3(p.x, y, p.z);
      });
      return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    };

    return {
      centerline: applyToCatmull(curve.centerline as THREE.CatmullRomCurve3),
      leftRail: applyToCatmull(curve.leftRail as THREE.CatmullRomCurve3),
      rightRail: applyToCatmull(curve.rightRail as THREE.CatmullRomCurve3),
      lengthMm: curve.lengthMm,
      startConnectorKey: curve.startConnectorKey,
      endConnectorKey: curve.endConnectorKey,
    };
  });
}

export function curveElevationEndpoints(
  curve: Pick<TrackCurve3D, 'startConnectorKey' | 'endConnectorKey'>,
  connectorElevationsMm: Record<string, number> | undefined
): { startMm: number; endMm: number } {
  return {
    startMm:
      (curve.startConnectorKey ? connectorElevationsMm?.[curve.startConnectorKey] : undefined) ?? 0,
    endMm:
      (curve.endConnectorKey ? connectorElevationsMm?.[curve.endConnectorKey] : undefined) ?? 0,
  };
}

/** Get all connector positions in local 3D space (for endpoint indicators) */
export function getConnectorPositions3D(
  def: TrackComponentDefinition
): { key: string; position: THREE.Vector3 }[] {
  const geometry = getComponentGeometry(def);
  const result: { key: string; position: THREE.Vector3 }[] = [
    { key: 'start', position: new THREE.Vector3(geometry.start.xMm, 0, geometry.start.yMm) },
    { key: 'end', position: new THREE.Vector3(geometry.end.xMm, 0, geometry.end.yMm) },
  ];

  if (geometry.extraConnectors) {
    for (const [key, connector] of Object.entries(geometry.extraConnectors)) {
      result.push({
        key,
        position: new THREE.Vector3(connector.xMm, 0, connector.yMm),
      });
    }
  }

  return result;
}
