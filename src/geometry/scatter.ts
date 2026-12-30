import type { Vec2 } from '../types/trackSystem';
import { pointsToBounds } from './geometryUtils';
import { pointInPolygon } from '../utils/shapeGeometry';

export type Random = () => number;

/** Deterministic PRNG seeded by element id, so foliage never changes between renders. */
export function seededRandom(seed: string): Random {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MAX_POINTS = 2500;

/** Jittered grid of points inside a polygon; spacing widens for very large areas. */
export function scatterInside(outline: Vec2[], spacingMm: number, random: Random): Vec2[] {
  const { minX, minY, maxX, maxY } = pointsToBounds(outline);
  const estimate = ((maxX - minX) * (maxY - minY)) / (spacingMm * spacingMm);
  const step = estimate > MAX_POINTS ? spacingMm * Math.sqrt(estimate / MAX_POINTS) : spacingMm;
  const points: Vec2[] = [];
  let row = 0;
  for (let y = minY + step / 2; y < maxY; y += step, row++) {
    for (let x = minX + (row % 2 ? step : step / 2); x < maxX; x += step) {
      const p = {
        x: x + (random() - 0.5) * step * 0.6,
        y: y + (random() - 0.5) * step * 0.6,
      };
      if (pointInPolygon(p, outline)) points.push(p);
    }
  }
  return points;
}

/** Evenly spaced points along a polyline, with the local tangent angle in radians. */
export function pointsAlong(
  line: Vec2[],
  spacingMm: number,
  closed: boolean
): (Vec2 & { angle: number })[] {
  const path = closed ? [...line, line[0]] : line;
  const result: (Vec2 & { angle: number })[] = [];
  let next = spacingMm / 2;
  let travelled = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    while (next <= travelled + len && result.length < MAX_POINTS) {
      const t = (next - travelled) / len;
      result.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle });
      next += spacingMm;
    }
    travelled += len;
  }
  return result;
}

const LOBES = 7;

/** Scalloped tree canopy as a closed subpath. */
export function canopyD(c: Vec2, radius: number, random: Random): string {
  const phase = random() * Math.PI;
  const rim = Array.from({ length: LOBES }, (_, i) => {
    const angle = phase + (i / LOBES) * 2 * Math.PI;
    const r = radius * (0.8 + random() * 0.15);
    return `${(c.x + Math.cos(angle) * r).toFixed(1)} ${(c.y + Math.sin(angle) * r).toFixed(1)}`;
  });
  const lobe = (radius * 0.48).toFixed(1);
  const arcs = [...rim.slice(1), rim[0]].map((p) => `A ${lobe} ${lobe} 0 0 1 ${p}`);
  return `M ${rim[0]} ${arcs.join(' ')} Z`;
}

/** Irregular stone polygon as a closed subpath. */
export function stoneD(c: Vec2, radius: number, random: Random): string {
  const sides = 6;
  const phase = random() * Math.PI;
  const squash = 0.65 + random() * 0.35;
  const corners = Array.from({ length: sides }, (_, i) => {
    const angle = phase + ((i + random() * 0.5) / sides) * 2 * Math.PI;
    const r = radius * (0.75 + random() * 0.3);
    return `${(c.x + Math.cos(angle) * r).toFixed(1)} ${(c.y + Math.sin(angle) * r * squash).toFixed(1)}`;
  });
  return `M ${corners.join(' L ')} Z`;
}

/** Distribute subpaths over N batches so a whole area needs only N path elements. */
export function batchPaths(
  points: Vec2[],
  batches: number,
  random: Random,
  build: (point: Vec2) => string
): string[] {
  const result: string[][] = Array.from({ length: batches }, () => []);
  points.forEach((point) => result[Math.floor(random() * batches)].push(build(point)));
  return result.map((parts) => parts.join(' '));
}
