import * as THREE from 'three';
import type { Vec2 } from '../types/trackSystem';
import type { Bounds } from './geometryUtils';

/** [offset across, height, colour] of one corner of a swept cross-section. */
export type ProfileCorner = [across: number, height: number, color?: THREE.Color];

/**
 * Sweeps an open cross-section along a 3D curve with flat facets.
 * UVs run along the length (u) and across the profile (v), in mm.
 */
export function sweepProfile(points: THREE.Vector3[], profile: ProfileCorner[]) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const white = new THREE.Color('#ffffff');

  const normals = points.map((_, i) => {
    const a = points[Math.max(i - 1, 0)];
    const b = points[Math.min(i + 1, points.length - 1)];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: -(b.z - a.z) / len, z: (b.x - a.x) / len };
  });
  const corner = (i: number, k: number) => [
    points[i].x + normals[i].x * profile[k][0],
    points[i].y + profile[k][1],
    points[i].z + normals[i].z * profile[k][0],
  ];

  let along = 0;
  for (let i = 1; i < points.length; i++) {
    const nextAlong = along + points[i].distanceTo(points[i - 1]);
    let across = 0;
    for (let k = 1; k < profile.length; k++) {
      const [x0, y0] = profile[k - 1];
      const [x1, y1, color] = profile[k];
      const nextAcross = across + Math.hypot(x1 - x0, y1 - y0);
      const a = corner(i - 1, k - 1);
      const b = corner(i - 1, k);
      const c = corner(i, k);
      const d = corner(i, k - 1);
      positions.push(...a, ...c, ...b, ...a, ...d, ...c);
      uvs.push(along, across, nextAlong, nextAcross, along, nextAcross);
      uvs.push(along, across, nextAlong, across, nextAlong, nextAcross);
      const { r, g, b: blue } = color ?? white;
      for (let v = 0; v < 6; v++) colors.push(r, g, blue);
      across = nextAcross;
    }
    along = nextAlong;
  }
  return toGeometry(positions, uvs, colors);
}

function toGeometry(positions: number[], uvs?: number[], colors?: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (uvs) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const isClockwise = (outline: Vec2[]) =>
  outline.reduce((sum, p, i) => {
    const next = outline[(i + 1) % outline.length];
    return sum + (next.x - p.x) * (next.y + p.y);
  }, 0) > 0;

/** Horizontal polygon facing up. With `uvBounds` a plan-view texture maps onto it 1:1. */
export function flatPolygon(outline: Vec2[], y: number, uvBounds?: Bounds) {
  const contour = outline.map((p) => new THREE.Vector2(p.x, p.y));
  const positions: number[] = [];
  const uvs: number[] = [];
  for (const face of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const [a, b, c] = face.map((index) => contour[index]);
    // Plan Y points down the screen (world +Z), so up-facing triangles turn the other way.
    const facesUp = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0;
    for (const p of facesUp ? [a, b, c] : [a, c, b]) {
      positions.push(p.x, y, p.y);
      if (uvBounds) {
        uvs.push(
          (p.x - uvBounds.minX) / (uvBounds.maxX - uvBounds.minX),
          1 - (p.y - uvBounds.minY) / (uvBounds.maxY - uvBounds.minY)
        );
      } else {
        uvs.push(p.x, p.y);
      }
    }
  }
  return toGeometry(positions, uvs);
}

/** Vertical band around a closed outline, facing outwards. */
export function outlineWall(outline: Vec2[], topY: number, bottomY: number) {
  const ring = isClockwise(outline) ? outline : [...outline].reverse();
  const positions: number[] = [];
  const uvs: number[] = [];
  let along = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const next = along + Math.hypot(b.x - a.x, b.y - a.y);
    positions.push(a.x, bottomY, a.y, b.x, bottomY, b.y, b.x, topY, b.y);
    positions.push(a.x, bottomY, a.y, b.x, topY, b.y, a.x, topY, a.y);
    uvs.push(along, bottomY, next, bottomY, next, topY, along, bottomY, next, topY, along, topY);
    along = next;
  });
  return toGeometry(positions, uvs);
}

/** Closes both ends of a swept (convex) cross-section. */
export function capEnds(points: THREE.Vector3[], profile: ProfileCorner[]) {
  const positions: number[] = [];
  const colors: number[] = [];
  const tint = profile[1]?.[2] ?? new THREE.Color('#ffffff');
  const ends = [
    [points[0], points[1]],
    [points[points.length - 1], points[points.length - 2]],
  ];
  for (const [end, inner] of ends) {
    const len = Math.hypot(end.x - inner.x, end.z - inner.z) || 1;
    const nx = -(end.z - inner.z) / len;
    const nz = (end.x - inner.x) / len;
    const corner = ([across, height]: ProfileCorner) => [
      end.x + nx * across,
      end.y + height,
      end.z + nz * across,
    ];
    for (let k = 1; k + 1 < profile.length; k++) {
      positions.push(...corner(profile[0]), ...corner(profile[k]), ...corner(profile[k + 1]));
      for (let v = 0; v < 3; v++) colors.push(tint.r, tint.g, tint.b);
    }
  }
  return toGeometry(positions, new Array((positions.length / 3) * 2).fill(0), colors);
}
