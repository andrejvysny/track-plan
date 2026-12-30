import type { Vec2 } from '../types/trackSystem';
import type { OutlinePoint } from '../types/scenery';

const CORNER_STEP_RAD = (5 * Math.PI) / 180;
const SMOOTH_SAMPLES = 10;

type Bezier = [Vec2, Vec2, Vec2, Vec2];

/** Catmull-Rom through the points, expressed as cubic Béziers. */
function smoothSegments(points: Vec2[], closed: boolean): Bezier[] {
  const n = points.length;
  const at = (i: number) =>
    closed ? points[(i + n) % n] : points[Math.min(Math.max(i, 0), n - 1)];
  const count = closed ? n : n - 1;
  return Array.from({ length: count }, (_, i) => {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    // Limit handles to a third of the segment so uneven spacing cannot create loops.
    const segment = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const handle = (from: Vec2, to: Vec2) => {
      const dx = (to.x - from.x) / 6;
      const dy = (to.y - from.y) / 6;
      const len = Math.hypot(dx, dy);
      const k = len > segment / 3 ? segment / 3 / len : 1;
      return { x: dx * k, y: dy * k };
    };
    const h1 = handle(p0, p2);
    const h2 = handle(p1, p3);
    return [p1, { x: p1.x + h1.x, y: p1.y + h1.y }, { x: p2.x - h2.x, y: p2.y - h2.y }, p2];
  });
}

const fmt = (p: Vec2) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;

export function polylineD(points: Vec2[], closed: boolean): string {
  if (points.length === 0) return '';
  return `M ${points.map(fmt).join(' L ')}${closed ? ' Z' : ''}`;
}

export function outlineD(points: Vec2[], smooth: boolean, closed: boolean): string {
  if (!smooth || points.length < 3) return polylineD(points, closed);
  const curves = smoothSegments(points, closed).map(
    ([, c1, c2, end]) => `C ${fmt(c1)} ${fmt(c2)} ${fmt(end)}`
  );
  return `M ${fmt(points[0])} ${curves.join(' ')}${closed ? ' Z' : ''}`;
}

/** Same outline as `outlineD`, as a polyline for hit tests, scattering and bounds. */
export function flattenOutline(points: Vec2[], smooth: boolean, closed: boolean): Vec2[] {
  if (!smooth || points.length < 3) return points;
  const result: Vec2[] = [points[0]];
  for (const [a, b, c, d] of smoothSegments(points, closed)) {
    for (let i = 1; i <= SMOOTH_SAMPLES; i++) {
      const t = i / SMOOTH_SAMPLES;
      const u = 1 - t;
      const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      result.push({
        x: a.x * w[0] + b.x * w[1] + c.x * w[2] + d.x * w[3],
        y: a.y * w[0] + b.y * w[1] + c.y * w[2] + d.y * w[3],
      });
    }
  }
  return result;
}

/** Replace each corner that has a radius by a tangent arc, limited to half the shorter edge. */
export function roundCorners(points: OutlinePoint[]): Vec2[] {
  const n = points.length;
  return points.flatMap((p, i) => {
    const radius = p.radiusMm ?? 0;
    const prev = points[(i + n - 1) % n];
    const next = points[(i + 1) % n];
    const lenA = Math.hypot(prev.x - p.x, prev.y - p.y);
    const lenB = Math.hypot(next.x - p.x, next.y - p.y);
    if (radius <= 0 || lenA < 1e-6 || lenB < 1e-6) return [{ x: p.x, y: p.y }];

    const a = { x: (prev.x - p.x) / lenA, y: (prev.y - p.y) / lenA };
    const b = { x: (next.x - p.x) / lenB, y: (next.y - p.y) / lenB };
    const half = Math.acos(Math.min(1, Math.max(-1, a.x * b.x + a.y * b.y))) / 2;
    if (half < 0.01 || half > Math.PI / 2 - 0.01) return [{ x: p.x, y: p.y }];

    const tangent = Math.min(radius / Math.tan(half), lenA / 2, lenB / 2);
    const r = tangent * Math.tan(half);
    const bisector = Math.hypot(a.x + b.x, a.y + b.y);
    const centerDistance = r / Math.sin(half);
    const cx = p.x + ((a.x + b.x) / bisector) * centerDistance;
    const cy = p.y + ((a.y + b.y) / bisector) * centerDistance;
    const start = Math.atan2(p.y + a.y * tangent - cy, p.x + a.x * tangent - cx);
    let delta = Math.atan2(p.y + b.y * tangent - cy, p.x + b.x * tangent - cx) - start;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;

    const steps = Math.max(2, Math.ceil(Math.abs(delta) / CORNER_STEP_RAD));
    return Array.from({ length: steps + 1 }, (_, k) => {
      const angle = start + (delta * k) / steps;
      return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
    });
  });
}

/** Ramer–Douglas–Peucker simplification for freehand strokes. */
export function simplifyPolyline(points: Vec2[], tolerance: number): Vec2[] {
  if (points.length < 3) return points;
  const first = points[0];
  const last = points[points.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const len = Math.hypot(dx, dy);
  let worst = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const distance =
      len < 1e-6
        ? Math.hypot(p.x - first.x, p.y - first.y)
        : Math.abs((p.x - first.x) * dy - (p.y - first.y) * dx) / len;
    if (distance > worst) {
      worst = distance;
      index = i;
    }
  }
  if (worst <= tolerance) return [first, last];
  return [
    ...simplifyPolyline(points.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplifyPolyline(points.slice(index), tolerance),
  ];
}
