import type { ModelProps } from './buildingModels';
import { shade, type ModelBuilder } from './modelBuilder';

const TYRE = '#17181a';
const GLASS = '#1d2932';
const CHASSIS = '#26292d';
const HEADLIGHT = '#fff3cf';
const TAILLIGHT = '#d8261c';

function wheels(b: ModelBuilder, axles: number[], radius: number, track: number) {
  for (const x of axles) {
    for (const side of [-1, 1]) {
      b.barrel([x, radius, side * track], radius, 3, TYRE, 'z', 12);
      b.barrel([x, radius, side * (track + 0.4)], radius * 0.5, 3, '#a9aeb2', 'z', 8);
    }
  }
}

function lights(b: ModelBuilder, w: number, d: number, y: number) {
  for (const side of [-1, 1]) {
    b.box([w / 2, y, side * d * 0.34], [1, 2, 3.4], HEADLIGHT, { part: 'lamp' });
    b.box([-w / 2, y, side * d * 0.36], [1, 2, 3], TAILLIGHT, { part: 'lamp' });
  }
}

// Road vehicles face +X.
function car({ b, w, d, color }: ModelProps) {
  wheels(b, [-w * 0.3, w * 0.3], 3.7, d * 0.42);
  b.box([0, 3, 0], [w, 6.4, d * 0.96], color);
  b.box([-w * 0.05, 9.4, 0], [w * 0.52, 5.4, d * 0.82], GLASS);
  b.box([-w * 0.06, 14.2, 0], [w * 0.44, 1.2, d * 0.78], color);
  lights(b, w, d, 6);
}

function van({ b, w, d, color }: ModelProps) {
  wheels(b, [-w * 0.3, w * 0.32], 4, d * 0.42);
  b.box([-w * 0.1, 3.5, 0], [w * 0.8, 21, d], color);
  b.box([w * 0.4, 3.5, 0], [w * 0.2, 10, d * 0.96], color);
  b.box([w * 0.33, 13.5, 0], [w * 0.1, 8.5, d * 0.88], GLASS);
  lights(b, w, d, 7);
}

function truck({ b, w, d, color }: ModelProps) {
  wheels(b, [-w * 0.36, -w * 0.24, w * 0.34], 5.4, d * 0.41);
  b.box([-w * 0.04, 6, 0], [w * 0.9, 4, d * 0.6], CHASSIS);
  b.box([-w * 0.13, 10, 0], [w * 0.74, 30, d], '#e3e3df');
  b.box([w * 0.38, 5, 0], [w * 0.22, 25, d * 0.94], color);
  b.box([w * 0.475, 17, 0], [w * 0.04, 9, d * 0.84], GLASS);
  lights(b, w, d, 8);
}

function bus({ b, w, d, color }: ModelProps) {
  wheels(b, [-w * 0.28, w * 0.3], 5.4, d * 0.41);
  b.box([0, 4, 0], [w, 31, d], color).box([0, 35, 0], [w * 0.98, 1.6, d * 0.94], '#f1efe8');
  for (const side of [-1, 1]) {
    b.box([0, 17, (side * d) / 2], [w * 0.92, 12, 1], '#ffffff', { part: 'window' });
  }
  b.box([w / 2, 13, 0], [1, 17, d * 0.86], GLASS);
  lights(b, w, d, 7);
}

/** Bogie or fixed axles; all rolling stock stands on the rail head at y = 0. */
function railWheels(b: ModelBuilder, axles: number[], radius = 5.6) {
  for (const x of axles) {
    for (const side of [-1, 1]) b.barrel([x, radius, side * 8.2], radius, 2, '#3a3a3c', 'z', 14);
  }
}

function underframe(b: ModelBuilder, w: number, d: number) {
  b.box([0, 9, 0], [w - 14, 4, d * 0.8], CHASSIS);
  for (const end of [-1, 1]) {
    b.box([end * (w / 2 - 4), 10.5, 0], [9, 2, 3], TYRE);
    for (const side of [-1, 1]) {
      b.barrel([end * (w / 2 - 4), 12, side * d * 0.28], 1.4, 7, '#55595e');
      b.barrel([end * (w / 2 - 0.6), 12, side * d * 0.28], 3, 1.2, '#55595e');
    }
  }
}

const bogies = (w: number, inset: number) =>
  [-1, 1].flatMap((end) => [end * (w / 2 - inset) - 13, end * (w / 2 - inset) + 13]);

/** Loco faces +X, tender trails at -X. */
function steamLoco({ b, w, d }: ModelProps) {
  const black = '#1d1f22';
  railWheels(b, [-w * 0.42, -w * 0.34, -w * 0.25, w * 0.4]);
  for (const x of [-0.04, 0.09, 0.22]) {
    for (const side of [-1, 1]) {
      b.barrel([w * x, 10, side * 8.6], 10, 2.4, '#a8201f', 'z', 18);
      b.barrel([w * x, 10, side * 9.8], 3, 1.6, '#c9ced4', 'z', 10);
    }
  }
  for (const side of [-1, 1]) b.box([w * 0.1, 8, side * 11.4], [w * 0.33, 2, 1.2], '#c9ced4');
  underframe(b, w, d);
  b.box([-w * 0.33, 12, 0], [w * 0.29, 24, d * 0.88], black);
  b.box([-w * 0.35, 34, 0], [w * 0.2, 4, d * 0.62], '#0c0c0d');
  b.box([w * 0.17, 17, 0], [w * 0.58, 2, d * 0.86], black);
  b.barrel([w * 0.2, 31, 0], 11, w * 0.46, '#25282c', 'x', 20);
  b.barrel([w * 0.44, 31, 0], 11.6, w * 0.05, black, 'x', 20);
  for (const x of [0.06, 0.18, 0.3]) b.barrel([w * x, 31, 0], 11.4, 1.6, '#8c6f34', 'x', 20);
  b.column([w * 0.42, 41, 0], 3.6, 13, black, { top: 4.4 });
  b.column([w * 0.27, 40, 0], 4.4, 6, black, { top: 3 });
  b.column([w * 0.14, 40, 0], 4.6, 7, '#a98a3c', { top: 3 });
  b.box([-w * 0.1, 13, 0], [w * 0.13, 32, d * 0.94], black);
  b.box([-w * 0.1, 45, 0], [w * 0.17, 2, d], '#33373b');
  for (const side of [-1, 1]) {
    b.box([-w * 0.09, 31, side * d * 0.47], [w * 0.07, 9, 1], '#ffffff', { part: 'window' });
    b.barrel([w / 2 - 6, 18, side * 9], 2.2, 2, HEADLIGHT, 'x', 10, 'lamp');
    b.box([w * 0.37, 9, side * 13], [w * 0.1, 8, 6], black);
  }
}

function dieselLoco({ b, w, d, color }: ModelProps) {
  railWheels(b, bogies(w, 42));
  underframe(b, w, d);
  for (const end of [-1, 1]) {
    b.box([end * (w / 2 - 42), 4, 0], [44, 7, d * 0.72], CHASSIS);
    b.box([end * (w / 2 - 7), 33, 0], [3, 9, d * 0.8], GLASS);
    for (const side of [-1, 1]) {
      b.barrel([end * (w / 2 - 5.6), 18, side * d * 0.32], 2, 2, HEADLIGHT, 'x', 10, 'lamp');
      b.box([end * (w / 2 - 20), 32, side * d * 0.485], [12, 8, 1.2], GLASS);
    }
  }
  b.box([0, 12, 0], [w - 14, 32, d * 0.96], color);
  b.box([0, 20, 0], [w - 13, 3.4, d * 0.975], '#efe9da');
  b.box([0, 44, 0], [w - 24, 3, d * 0.78], '#8b9095');
  for (const at of [-0.2, 0, 0.2]) b.column([w * at, 47, 0], d * 0.23, 2, '#5d6369', { sides: 18 });
}

function coach({ b, w, d, color }: ModelProps) {
  railWheels(b, bogies(w, 44));
  underframe(b, w, d);
  for (const end of [-1, 1]) b.box([end * (w / 2 - 44), 4, 0], [42, 6, d * 0.7], CHASSIS);
  b.box([0, 12, 0], [w - 10, 30, d * 0.96], color);
  b.box([0, 13, 0], [w - 9, 4, d * 0.975], shade(color, 0.55));
  b.barrel([0, 35, 0], d * 0.52, w - 11, shade(color, 0.72), 'x', 24);
  const count = Math.floor((w - 40) / 20);
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 20;
    for (const side of [-1, 1]) {
      b.box([x, 25, side * d * 0.485], [14, 10, 1.4], '#ffffff', { part: 'window' });
    }
  }
}

function openWagon({ b, w, d }: ModelProps) {
  const body = '#6b3a26';
  railWheels(b, [-w * 0.3, w * 0.3]);
  underframe(b, w, d);
  b.box([0, 13, 0], [w - 12, 2, d * 0.94], body);
  for (const side of [-1, 1]) {
    b.box([0, 13, side * d * 0.46], [w - 12, 20, 2], body);
    b.box([side * (w / 2 - 7), 13, 0], [2, 20, d * 0.94], body);
    for (const at of [-0.3, -0.1, 0.1, 0.3]) {
      b.box([w * at, 13, side * d * 0.49], [2, 20, 1.4], shade(body, 0.7));
    }
  }
  b.box([0, 15, 0], [w - 16, 11, d * 0.88], '#131314');
  for (const at of [-0.27, 0, 0.27]) b.blob([w * at, 26, 0], [w * 0.15, 8, d * 0.4], '#1c1c1e');
}

function tankWagon({ b, w, d, color }: ModelProps) {
  railWheels(b, [-w * 0.3, w * 0.3]);
  underframe(b, w, d);
  b.barrel([0, 28, 0], d * 0.42, w - 30, color, 'x', 24);
  for (const end of [-1, 1]) {
    b.blob([end * (w / 2 - 15), 28, 0], [6, d * 0.42, d * 0.42], color, 2);
    b.box([w * 0.28 * end, 13, 0], [5, 8, d * 0.7], CHASSIS);
  }
  b.column([0, 40, 0], 5, 5, '#777d83').box([0, 41.6, 0], [w * 0.5, 1, 9], '#777d83');
}

export const VEHICLE_MODELS = {
  car,
  van,
  truck,
  bus,
  steamLoco,
  dieselLoco,
  coach,
  openWagon,
  tankWagon,
} satisfies Record<string, (props: ModelProps) => void>;
