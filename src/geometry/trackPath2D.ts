import type { Vec2 } from '../types/trackSystem';

/** H0 gauge: 16.5mm, half = 8.25mm for rail offset */
export const HALF_GAUGE_MM = 8.25;

export interface PathSegment {
  type: 'line' | 'arc';
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  rx?: number;
  ry?: number;
  sweepFlag?: number;
}

/** Parse SVG path d string into segments (absolute M/L/A commands only) */
export function parseSvgPath(d: string): PathSegment[] {
  const segments: PathSegment[] = [];
  let cx = 0;
  let cy = 0;

  for (const [, command, args] of d.matchAll(/([MLA])([^MLA]*)/g)) {
    const n = args
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (command === 'M') {
      [cx, cy] = n;
      continue;
    }
    const [ex, ey] = n.slice(-2);
    segments.push(
      command === 'L'
        ? { type: 'line', sx: cx, sy: cy, ex, ey }
        : { type: 'arc', sx: cx, sy: cy, ex, ey, rx: n[0], ry: n[1], sweepFlag: n[4] }
    );
    cx = ex;
    cy = ey;
  }

  return segments;
}

/** Sample points along a circular arc segment (large-arc-flag is always 0 in our paths) */
export function sampleArc(segment: PathSegment, numSamples: number): Vec2[] {
  const { sx, sy, ex, ey, sweepFlag } = segment;
  const radius = segment.rx ?? 0;
  const dx = (sx - ex) / 2;
  const dy = (sy - ey) / 2;

  // Clamp to avoid NaN from floating-point precision
  const sq = Math.sqrt(Math.max(0, (radius * radius) / (dx * dx + dy * dy) - 1));
  const sign = sweepFlag === 1 ? 1 : -1;
  const centerX = (sx + ex) / 2 + sign * sq * dy;
  const centerY = (sy + ey) / 2 - sign * sq * dx;

  const startAngle = Math.atan2(sy - centerY, sx - centerX);
  let delta = Math.atan2(ey - centerY, ex - centerX) - startAngle;
  if (sweepFlag === 1 && delta < 0) delta += 2 * Math.PI;
  if (sweepFlag !== 1 && delta > 0) delta -= 2 * Math.PI;

  return Array.from({ length: numSamples + 1 }, (_, i) => {
    const angle = startAngle + (i / numSamples) * delta;
    return { x: centerX + radius * Math.cos(angle), y: centerY + radius * Math.sin(angle) };
  });
}

/** Centerline polylines of a track path, one per route segment. */
export function sampleTrackPath(d: string): Vec2[][] {
  return parseSvgPath(d).map((segment) =>
    segment.type === 'line'
      ? [
          { x: segment.sx, y: segment.sy },
          { x: segment.ex, y: segment.ey },
        ]
      : sampleArc(segment, 16)
  );
}

/** Both rails of a track path, as one SVG path offset half a gauge from the centerline. */
export function buildRailsPathD(d: string): string {
  const rails: string[] = [];
  for (const segment of parseSvgPath(d)) {
    for (const side of [HALF_GAUGE_MM, -HALF_GAUGE_MM]) {
      const line = segment.type === 'line';
      const points = line
        ? [
            { x: segment.sx, y: segment.sy },
            { x: segment.ex, y: segment.ey },
          ]
        : sampleArc(segment, 16);
      const offset = points.map((p, i) => {
        const a = points[Math.max(i - 1, 0)];
        const b = points[Math.min(i + 1, points.length - 1)];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        return {
          x: p.x - ((b.y - a.y) / len) * side,
          y: p.y + ((b.x - a.x) / len) * side,
        };
      });
      rails.push(`M ${offset.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' L ')}`);
    }
  }
  return rails.join(' ');
}
