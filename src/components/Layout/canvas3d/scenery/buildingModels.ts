import type { ModelBuilder } from './modelBuilder';

export type ModelProps = { b: ModelBuilder; w: number; d: number; color: string };
type Block = { x?: number; z?: number; w: number; d: number; h: number; wall: string };

const PLASTER = '#e9dfc8';
const BRICK = '#a8644a';
const STONE = '#8d8f8c';
const WOOD = '#5d4634';
const FRAME = '#f6f3ea';
const GLASS = '#ffffff';
const FLOOR_MM = 32;

/** Rows of framed windows on all four sides of a block. */
function windows(b: ModelBuilder, { x = 0, z = 0, w, d, h }: Block) {
  const floors = Math.max(1, Math.floor(h / FLOOR_MM));
  const add = (at: number, along: 'x' | 'z', side: number, y: number) => {
    const [px, pz] = along === 'x' ? [x + at, z + side] : [x + side, z + at];
    const frame: [number, number, number] = along === 'x' ? [10.5, 14.5, 1] : [1, 14.5, 10.5];
    const glass: [number, number, number] = along === 'x' ? [8, 12, 2] : [2, 12, 8];
    b.box([px, y, pz], frame, FRAME).box([px, y + 1.2, pz], glass, GLASS, { part: 'window' });
  };
  for (let floor = 0; floor < floors; floor++) {
    const y = 10 + floor * FLOOR_MM;
    for (const [along, length, side] of [
      ['x', w, d / 2],
      ['x', w, -d / 2],
      ['z', d, w / 2],
      ['z', d, -w / 2],
    ] as const) {
      const count = Math.max(1, Math.floor(length / 26));
      for (let i = 0; i < count; i++) add((i - (count - 1) / 2) * (length / count), along, side, y);
    }
  }
}

function block(b: ModelBuilder, props: Block) {
  const { x = 0, z = 0, w, d, h, wall } = props;
  b.box([x, 0, z], [w, h, d], wall).box([x, 0, z], [w + 2, 5, d + 2], STONE);
  windows(b, props);
}

function chimney(b: ModelBuilder, x: number, y: number, z: number) {
  b.box([x, y, z], [9, 24, 9], '#8a5140').box([x, y + 24, z], [11, 2, 11], '#4a4a4a');
}

function house({ b, w, d, color }: ModelProps) {
  block(b, { w: w - 10, d: d - 12, h: 42, wall: PLASTER });
  b.gableRoof([0, 42, 0], [w, 42, d], color, PLASTER);
  b.box([-w * 0.12, 48, d * 0.27], [w * 0.2, 18, d * 0.24], PLASTER);
  b.box([-w * 0.12, 52, d * 0.27 + d * 0.12], [12, 10, 2], GLASS, { part: 'window' });
  b.gableRoof([-w * 0.12, 66, d * 0.25], [w * 0.26, 11, d * 0.34], color, PLASTER, 'z');
  b.box([w * 0.18, 0, d / 2 - 5.5], [13, 25, 3], WOOD);
  chimney(b, w * 0.26, 62, -d * 0.18);
}

function villa({ b, w, d, color }: ModelProps) {
  const main = { x: -w * 0.05, z: -d * 0.12 };
  const wing = { x: w * 0.26, z: d * 0.22 };
  block(b, { ...main, w: w * 0.8 - 10, d: d * 0.62 - 10, h: 66, wall: '#f0e6d2' });
  b.hipRoof([main.x, 66, main.z], [w * 0.8, 32, d * 0.62], color);
  block(b, { ...wing, w: w * 0.44 - 8, d: d * 0.5 - 8, h: 38, wall: '#f0e6d2' });
  b.hipRoof([wing.x, 38, wing.z], [w * 0.44, 24, d * 0.5], color);
  b.box([-w * 0.21, 0, d * 0.32], [w * 0.38, 4, d * 0.24], '#cdbfa8');
  chimney(b, -w * 0.22, 76, -d * 0.22);
}

function farmhouse({ b, w, d, color }: ModelProps) {
  block(b, { z: -d * 0.19, w: w - 10, d: d * 0.62 - 10, h: 40, wall: PLASTER });
  b.gableRoof([0, 40, -d * 0.19], [w, 38, d * 0.62], color, WOOD);
  block(b, { x: w * 0.32, z: d * 0.25, w: w * 0.36 - 8, d: d * 0.5 - 6, h: 36, wall: '#7b5a42' });
  b.gableRoof([w * 0.32, 36, d * 0.22], [w * 0.36, 30, d * 0.56], color, WOOD, 'z');
  b.box([w * 0.32, 0, d * 0.5 - 6], [26, 28, 3], '#3f3024');
  chimney(b, -w * 0.3, 60, -d * 0.28);
}

function station({ b, w, d, color }: ModelProps) {
  block(b, { z: -d * 0.06, w: w - 10, d: d * 0.62 - 12, h: 66, wall: BRICK });
  b.gableRoof([0, 66, -d * 0.06], [w, 34, d * 0.62], color, BRICK);
  block(b, { z: -d * 0.03, w: w * 0.28 - 8, d: d * 0.9 - 10, h: 96, wall: '#c98f6b' });
  b.hipRoof([0, 96, -d * 0.03], [w * 0.28, 40, d * 0.9], color);
  for (const side of [-1, 1]) {
    const z = -d * 0.03 + side * (d * 0.45 - 4);
    b.barrel([0, 84, z], 8, 2.4, '#f7f7f2', 'z', 20).box(
      [0, 84, z + side * 1.4],
      [1, 6, 1],
      '#111'
    );
    chimney(b, side * w * 0.32, 84, -d * 0.18);
  }
  const canopyZ = d * 0.37;
  b.box([0, 40, canopyZ], [w, 3, d * 0.22], '#6f777d');
  for (let i = 0; i < 9; i++) {
    b.column([((i - 4) * (w - 16)) / 8, 0, d * 0.45], 1.6, 40, '#3e464b', { sides: 6 });
  }
}

function warehouse({ b, w, d, color }: ModelProps) {
  b.box([0, 0, 0], [w - 8, 62, d - 8], '#b3b0a6').box([0, 0, 0], [w - 6, 8, d - 6], STONE);
  b.gableRoof([0, 62, 0], [w, 30, d], color, '#b3b0a6');
  for (const at of [-0.3, 0, 0.3]) {
    for (const side of [-1, 1]) {
      const z = side * d * 0.28;
      b.box([w * at, 62 + 30 * 0.44 - 1, z], [w * 0.14, 3, d * 0.18], GLASS, {
        part: 'window',
      });
      b.box([w * at, 0, side * (d / 2 - 4)], [44, 42, 3], '#5b6d78');
    }
  }
  b.box([-w * 0.42, 62, 0], [16, 26, 16], '#8b9095');
  for (const side of [-1, 1]) {
    b.box([0, 46, side * (d / 2 - 4)], [w * 0.92, 8, 2], GLASS, { part: 'window' });
  }
}

/** Two-road shed, doors on the +X side. */
function engineShed({ b, w, d, color }: ModelProps) {
  b.box([0, 0, 0], [w - 8, 70, d - 6], BRICK);
  for (const side of [-1, 1]) {
    const z = (side * d) / 4;
    b.gableRoof([0, 70, z], [w, 28, d / 2], color, BRICK);
    b.box([w / 2 - 4, 0, z], [3, 62, d * 0.32], '#1b1b1d');
    for (const leaf of [-1, 1]) {
      b.box([w / 2 + 5, 2, z + leaf * d * 0.17], [18, 58, 2], '#3f6b4f');
    }
    for (const at of [-0.3, 0, 0.3]) b.box([w * at, 94, z], [18, 12, 10], '#4a4a4a');
    for (const at of [-0.36, -0.18, 0, 0.18, 0.36]) {
      b.box([w * at, 22, side * (d / 2 - 3)], [16, 30, 2], GLASS, { part: 'window' });
    }
  }
}

function silo({ b, w, d }: ModelProps) {
  const r = d * 0.42;
  b.box([-w * 0.3, 0, 0], [w * 0.4, 46, d * 0.8], '#9aa0a5');
  b.gableRoof([-w * 0.3, 46, 0], [w * 0.42, 16, d * 0.84], '#6e757a', '#9aa0a5');
  for (const x of [w * 0.02, w * 0.33]) {
    b.column([x, 0, 0], r * 0.92, 128, '#c9cdd0', { sides: 22 });
    for (const y of [30, 62, 94]) b.column([x, y, 0], r * 0.94, 2, '#9aa0a5', { sides: 22 });
    b.column([x, 128, 0], r * 0.96, 18, '#a8adb1', { top: 3, sides: 22 });
  }
  b.box([w * 0.17, 142, 0], [w * 0.36, 3, 8], '#5f666b');
}

function parasol({ b, w, color }: ModelProps) {
  b.column([0, 0, 0], 0.8, 30, '#d9d4c6', { sides: 6 });
  b.column([0, 0, 0], 5, 1.4, '#6b6f73').column([0, 9, 0], 7, 1, '#e8e2d2');
  b.column([0, 24, 0], w / 2, 7, color, { top: 0.5, sides: 8 });
  b.column([0, 27.5, 0], w * 0.29, 4.4, '#f5efe2', { top: 0.4, sides: 8 });
}

function streetLamp({ b }: ModelProps) {
  b.column([0, 0, 0], 2.4, 5, '#3a4045', { sides: 8 });
  b.column([0, 0, 0], 1.1, 66, '#3a4045', { sides: 8 });
  b.box([6, 65, 0], [14, 1.6, 1.6], '#3a4045').box([12, 62.6, 0], [9, 3, 5], '#3a4045');
  b.box([12, 61.4, 0], [7.4, 1.6, 4], '#ffe7ae', { part: 'lamp' });
}

export const BUILDING_MODELS = {
  house,
  villa,
  farmhouse,
  station,
  warehouse,
  engineShed,
  silo,
  parasol,
  streetLamp,
} satisfies Record<string, (props: ModelProps) => void>;
