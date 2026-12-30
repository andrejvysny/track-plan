import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** solid: vertex-coloured body, window: glass that glows at night, lamp: coloured light. */
export type ModelPart = 'solid' | 'window' | 'lamp';
export type ModelGeometry = Partial<Record<ModelPart, THREE.BufferGeometry>>;

type Rotation = { x?: number; y?: number; z?: number };
type PartOptions = { part?: ModelPart; rot?: Rotation };

export const shade = (color: string, factor: number) =>
  `#${new THREE.Color(color).multiplyScalar(factor).getHexString()}`;

/**
 * Collects simple primitives and merges them into one geometry per part.
 * Model space: X along the footprint width, Z along its depth, Y up from the ground.
 */
export class ModelBuilder {
  private readonly parts: Record<ModelPart, THREE.BufferGeometry[]> = {
    solid: [],
    window: [],
    lamp: [],
  };

  add(
    geometry: THREE.BufferGeometry,
    color: string,
    at: [number, number, number],
    { part = 'solid', rot }: PartOptions = {}
  ): this {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.deleteAttribute('uv');
    if (rot) flat.applyMatrix4(rotationMatrix(rot));
    flat.translate(...at);
    const { r, g, b } = new THREE.Color(color);
    const count = flat.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts[part].push(flat);
    return this;
  }

  /** Box centred on x/z whose underside is at y. */
  box(
    [x, y, z]: [number, number, number],
    [w, h, d]: [number, number, number],
    color: string,
    options?: PartOptions
  ): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, [x, y + h / 2, z], options);
  }

  /** Upright cylinder or cone frustum standing at y. */
  column(
    [x, y, z]: [number, number, number],
    radius: number,
    height: number,
    color: string,
    { top = radius, sides = 12, ...options }: PartOptions & { top?: number; sides?: number } = {}
  ): this {
    const geometry = new THREE.CylinderGeometry(top, radius, height, sides);
    return this.add(geometry, color, [x, y + height / 2, z], options);
  }

  /** Cylinder lying along X or Z, centred on the given point. */
  barrel(
    at: [number, number, number],
    radius: number,
    length: number,
    color: string,
    axis: 'x' | 'z' = 'x',
    sides = 14,
    part: ModelPart = 'solid'
  ): this {
    const rot = axis === 'x' ? { z: Math.PI / 2 } : { x: Math.PI / 2 };
    return this.add(new THREE.CylinderGeometry(radius, radius, length, sides), color, at, {
      rot,
      part,
    });
  }

  /** Faceted ball, optionally squashed; used for foliage, stones and heads. */
  blob(
    at: [number, number, number],
    [rx, ry, rz]: [number, number, number],
    color: string,
    detail = 1,
    options?: PartOptions
  ): this {
    const geometry = new THREE.IcosahedronGeometry(1, detail).scale(rx, ry, rz);
    geometry.computeVertexNormals();
    return this.add(geometry, color, at, options);
  }

  /** Gable roof: ridge along X (or Z), eaves at y. The gable ends use `gable`. */
  gableRoof(
    [x, y, z]: [number, number, number],
    [w, h, d]: [number, number, number],
    color: string,
    gable: string,
    ridge: 'x' | 'z' = 'x'
  ): this {
    const length = ridge === 'x' ? w : d;
    const span = ridge === 'x' ? d : w;
    const l = length / 2;
    const s = span / 2;
    const rot = ridge === 'x' ? undefined : { y: Math.PI / 2 };
    const slopes = [
      [-l, 0, s, l, 0, s, l, h, 0, -l, 0, s, l, h, 0, -l, h, 0],
      [l, 0, -s, -l, 0, -s, -l, h, 0, l, 0, -s, -l, h, 0, l, h, 0],
      [-l, 0, -s, l, 0, -s, l, 0, s, -l, 0, -s, l, 0, s, -l, 0, s],
    ].flat();
    const i = l - 3;
    const ends = [
      [i, 0, s * 0.94, i, 0, -s * 0.94, i, h * 0.94, 0],
      [-i, 0, -s * 0.94, -i, 0, s * 0.94, -i, h * 0.94, 0],
    ].flat();
    this.add(triangles(slopes), color, [x, y, z], { rot });
    // Roofs are open prisms seen from both sides at the overhang.
    return this.add(triangles(ends), gable, [x, y, z], { rot });
  }

  /** Hip roof with a short ridge along the longer side. */
  hipRoof(
    [x, y, z]: [number, number, number],
    [w, h, d]: [number, number, number],
    color: string
  ): this {
    const a = w / 2;
    const b = d / 2;
    const rx = Math.max(a - b, 0);
    const rz = Math.max(b - a, 0);
    const r1: Point = [rx, h, rz];
    const r2: Point = [-rx, h, -rz];
    const p: Point[] = [
      [-a, 0, -b],
      [a, 0, -b],
      [a, 0, b],
      [-a, 0, b],
    ];
    const front = [p[3], p[2], r1, p[3], r1, rz > 0 ? r1 : r2];
    const back = [p[1], p[0], r2, p[1], r2, rz > 0 ? r2 : r1];
    const right = [p[2], p[1], r1, p[1], rz > 0 ? r2 : r1, r1];
    const left = [p[0], p[3], r2, p[3], rz > 0 ? r1 : r2, r2];
    const base = [p[0], p[1], p[2], p[0], p[2], p[3]];
    return this.add(triangles([front, back, right, left, base].flat(2)), color, [x, y, z]);
  }

  build(): ModelGeometry {
    const result: ModelGeometry = {};
    for (const part of Object.keys(this.parts) as ModelPart[]) {
      const pieces = this.parts[part];
      if (pieces.length > 0) result[part] = mergeGeometries(pieces) ?? undefined;
    }
    return result;
  }
}

type Point = [number, number, number];

function rotationMatrix({ x = 0, y = 0, z = 0 }: Rotation) {
  return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z));
}

function triangles(positions: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}
