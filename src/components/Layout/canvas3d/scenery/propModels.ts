import * as THREE from 'three';
import type { ModelProps } from './buildingModels';
import { shade } from './modelBuilder';

function tree({ b, w, color }: ModelProps) {
  const r = w / 2;
  b.column([0, 0, 0], r * 0.13, r * 1.3, '#6a4f37', { top: r * 0.08, sides: 6 });
  b.blob([0, r * 1.95, 0], [r * 0.82, r * 0.86, r * 0.82], color);
  b.blob([r * 0.4, r * 1.55, r * 0.22], [r * 0.56, r * 0.5, r * 0.56], shade(color, 0.86));
  b.blob([-r * 0.38, r * 1.65, -r * 0.26], [r * 0.58, r * 0.54, r * 0.58], shade(color, 0.92));
  b.blob([-r * 0.1, r * 2.4, r * 0.12], [r * 0.5, r * 0.46, r * 0.5], shade(color, 1.18));
}

function conifer({ b, w, color }: ModelProps) {
  const r = w / 2;
  b.column([0, 0, 0], r * 0.13, r * 0.8, '#5a4230', { sides: 6 });
  const tiers = [
    [0.5, 1, 1.5],
    [1.35, 0.78, 1.35],
    [2.15, 0.54, 1.25],
    [2.9, 0.3, 1],
  ];
  tiers.forEach(([y, radius, height], i) =>
    b.column([0, r * y, 0], r * radius, r * height, shade(color, 0.85 + i * 0.12), {
      top: r * 0.03,
      sides: 9,
    })
  );
}

function bush({ b, w, d, color }: ModelProps) {
  b.blob([w * 0.16, d * 0.36, 1], [w * 0.33, d * 0.46, d * 0.46], color);
  b.blob([-w * 0.18, d * 0.3, -1], [w * 0.31, d * 0.4, d * 0.44], shade(color, 0.85));
  b.blob([0, d * 0.44, -d * 0.12], [w * 0.24, d * 0.36, d * 0.34], shade(color, 1.12));
}

function boulder({ b, w, d }: ModelProps) {
  b.blob([-w * 0.08, d * 0.24, 0], [w * 0.42, d * 0.5, d * 0.46], '#a9aca8', 1);
  b.blob([w * 0.3, d * 0.1, d * 0.2], [w * 0.18, d * 0.24, d * 0.22], '#bfc2bf', 0);
  b.blob([-w * 0.2, d * 0.5, -d * 0.1], [w * 0.2, d * 0.24, d * 0.24], '#c9ccc8', 0);
}

/** Masonry wall with an arched mouth; the train leaves the hill towards +X. */
function tunnelPortal({ b, w, d }: ModelProps) {
  const half = d / 2;
  const mouth = d * 0.32;
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0).lineTo(half, 0).lineTo(half, 112).lineTo(-half, 112).closePath();
  const hole = new THREE.Path();
  hole.moveTo(-mouth, 0).lineTo(-mouth, 44);
  hole.absarc(0, 44, mouth, Math.PI, 0, true);
  hole.lineTo(mouth, 0).closePath();
  shape.holes.push(hole);
  const wall = new THREE.ExtrudeGeometry(shape, {
    depth: w,
    bevelEnabled: false,
    curveSegments: 14,
  });
  b.add(wall, '#94958f', [-w / 2, 0, 0], { rot: { y: Math.PI / 2 } });
  b.box([0, 112, 0], [w + 6, 7, d + 6], '#7c7d78');
  b.box([-w / 2 - 2, 0, 0], [2, 88, mouth * 2 + 8], '#08090a');
  for (const y of [18, 38, 58, 78, 98]) {
    for (const side of [-1, 1]) {
      b.box([w / 2, y, side * (half - 11)], [1.2, 1.4, 20], '#6e6f6a');
    }
  }
}

function bufferStop({ b, w, d }: ModelProps) {
  for (const side of [-1, 1]) {
    b.box([-w * 0.3, 0, side * 8.25], [3, 19, 3], '#4a4d51');
    b.box([-w * 1.1, 1, side * 8.25], [w * 1.7, 3, 2.4], '#4a4d51');
    b.box([-w * 0.9, 0, side * 8.25], [2.4, 20, 2.4], '#4a4d51', { rot: { z: -0.8 } });
  }
  b.box([0, 11, 0], [5, 8, d], '#b3202a').box([0.6, 11, 0], [5, 8.2, d / 3], '#f3f3f3');
}

/** Two-aspect colour light signal; the lenses face +X. */
function signal({ b, w }: ModelProps) {
  b.box([-w * 0.3, 0, 0], [8, 3, 8], '#8d8f8c');
  b.column([-w * 0.3, 0, 0], 1.3, 62, '#6c7278', { sides: 8 });
  for (let y = 8; y < 50; y += 6) b.box([-w * 0.3 - 3, y, 0], [1, 0.8, 5], '#6c7278');
  b.box([-w * 0.3 + 2, 52, 0], [4, 24, 11], '#141619');
  b.box([-w * 0.3 + 4.2, 51, 0], [0.8, 26, 13], '#f1f1ef').box(
    [-w * 0.3 + 4.6, 52, 0],
    [0.8, 24, 11],
    '#141619'
  );
  b.barrel([-w * 0.3 + 5.4, 70, 0], 3.2, 1.6, '#ff3a2f', 'x', 14, 'lamp');
  b.barrel([-w * 0.3 + 5.4, 58, 0], 3.2, 1.6, '#35e06a', 'x', 14, 'lamp');
  b.box([-w * 0.3 + 5, 36, 0], [1, 9, 6], '#f1f1ef');
}

const SKIN = '#e8b794';

/** Operator at 1:1, facing +Z with the hands forward. Stands on the room floor. */
function person({ b, w, d, color }: ModelProps) {
  const trousers = '#39424e';
  for (const side of [-1, 1]) {
    b.box([side * 85, 0, 30], [95, 70, 260], '#2b211b');
    b.column([side * 85, 60, 0], 62, 800, trousers, { top: 84, sides: 12 });
    b.blob([side * w * 0.4, 1385, 0], [70, 80, 80], color, 2);
    b.add(new THREE.CapsuleGeometry(48, 230, 4, 10), color, [side * w * 0.41, 1240, 30], {
      rot: { x: -0.25 },
    });
    b.add(new THREE.CapsuleGeometry(40, 210, 4, 10), color, [side * w * 0.34, 1085, d * 0.36], {
      rot: { x: 1.35, z: side * 0.25 },
    });
    b.blob([side * w * 0.27, 1055, d * 0.66], [42, 34, 56], SKIN, 2);
    b.blob([side * 78, 1610, 0], [14, 30, 20], SKIN);
  }
  b.add(new THREE.CapsuleGeometry(150, 330, 6, 18), color, [0, 1165, 0], {});
  b.blob([0, 1360, 0], [w * 0.4, 95, 120], color, 2);
  b.column([0, 1400, 0], 55, 120, SKIN);
  b.blob([0, 1620, 8], [82, 112, 96], SKIN, 3);
  b.blob([0, 1662, -14], [94, 92, 102], '#4b3a30', 2);
  b.blob([0, 1602, 102], [12, 18, 16], '#dba582');
  for (const side of [-1, 1]) b.blob([side * 32, 1628, 96], [9, 9, 7], '#22262a');
}

/** Swivel chair, backrest at -Z. */
function officeChair({ b, w, d }: ModelProps) {
  for (let i = 0; i < 5; i++) {
    const angle = (i * 2 * Math.PI) / 5;
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    b.box([x * w * 0.2, 55, z * w * 0.2], [w * 0.4, 32, 42], '#3b3f44', { rot: { y: -angle } });
    b.barrel([x * w * 0.4, 30, z * w * 0.4], 30, 44, '#17191c', 'z');
  }
  b.column([0, 80, 0], 28, 340, '#8b9095');
  b.box([0, 420, 20], [w * 0.8, 85, d * 0.78], '#2b2f34');
  b.box([0, 500, 25], [w * 0.7, 22, d * 0.68], '#3a4046');
  b.box([0, 560, -d * 0.36], [w * 0.74, 560, 75], '#23272b', { rot: { x: -0.12 } });
  for (const side of [-1, 1]) {
    b.box([side * w * 0.42, 470, 0], [36, 190, 46], '#17191c');
    b.box([side * w * 0.42, 655, 10], [62, 34, d * 0.42], '#17191c');
  }
}

/** Desk with a digital controller and a laptop; the operator sits on the +Z side. */
function controlDesk({ b, w, d }: ModelProps) {
  const top = 740;
  b.box([0, top - 28, 0], [w, 28, d], '#e6d5ba');
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      b.box([x * (w / 2 - 30), 0, z * (d / 2 - 30)], [40, top - 28, 40], '#6d5b45');
    }
  }
  b.box([-w * 0.23, top, d * 0.01], [w * 0.44, 34, d * 0.62], '#33383e');
  b.box([-w * 0.23, top + 34, d * 0.01], [w * 0.26, 3, d * 0.42], '#6db4e8', { part: 'lamp' });
  for (const x of [-0.41, -0.05]) b.column([w * x, top + 34, 0], 24, 26, '#d3d7da', { sides: 20 });
  b.box([w * 0.26, top, d * 0.14], [w * 0.42, 16, d * 0.56], '#c9cdd1');
  b.box([w * 0.26, top + 16, d * 0.06], [w * 0.36, 3, d * 0.3], '#23272b');
  b.box([w * 0.26, top + 14, -d * 0.2], [w * 0.42, 215, 9], '#23272b', { rot: { x: -0.22 } });
  b.box([w * 0.26, top + 22, -d * 0.2 + 6], [w * 0.38, 195, 4], '#4c9bd6', {
    part: 'lamp',
    rot: { x: -0.22 },
  });
}

export const PROP_MODELS = {
  tree,
  conifer,
  bush,
  boulder,
  tunnelPortal,
  bufferStop,
  signal,
  person,
  officeChair,
  controlDesk,
} satisfies Record<string, (props: ModelProps) => void>;
