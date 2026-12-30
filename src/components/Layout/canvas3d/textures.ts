import * as THREE from 'three';
import { seededRandom } from '../../../geometry/scatter';

function createCanvas(width: number, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is not available');
  return { canvas, context };
}

function repeating(canvas: HTMLCanvasElement, sizeMm: number) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  // Geometry UVs are in mm, so the repeat is the inverse of the tile size.
  texture.repeat.set(1 / sizeMm, 1 / sizeMm);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Crushed stone, tile of 64 x 64 mm. */
export function createBallastTexture() {
  const size = 256;
  const { canvas, context } = createCanvas(size);
  const random = seededRandom('ballast');
  context.fillStyle = '#6f6860';
  context.fillRect(0, 0, size, size);
  const tones = ['#8d867c', '#a39c92', '#7c756c', '#5c564f', '#b5aea3', '#90857a'];
  for (let i = 0; i < 2600; i++) {
    const x = random() * size;
    const y = random() * size;
    const r = 2 + random() * 3.2;
    context.fillStyle = tones[Math.floor(random() * tones.length)];
    // Draw across the seams as well, so the tile repeats without visible edges.
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        if (x + dx < -6 || x + dx > size + 6 || y + dy < -6 || y + dy > size + 6) continue;
        context.beginPath();
        context.ellipse(x + dx, y + dy, r, r * 0.7, random() * 3, 0, 7);
        context.fill();
      }
    }
  }
  return repeating(canvas, 64);
}

/** Floor boards, tile of 1800 x 1120 mm. */
export function createPlankTexture() {
  const width = 1024;
  const height = 1024;
  const { canvas, context } = createCanvas(width, height);
  const random = seededRandom('planks');
  const rows = 8;
  const rowHeight = height / rows;
  const tones = ['#a8917c', '#b09a86', '#9c8672', '#a5907d'];
  for (let row = 0; row < rows; row++) {
    const joint = (row * 0.37 * width) % width;
    [joint - width, joint - width / 2, joint, joint + width / 2].forEach((x, i) => {
      context.fillStyle = tones[(row * 3 + (i % 2) * 2 + (row % 3)) % tones.length];
      context.fillRect(x, row * rowHeight, width / 2, rowHeight);
      context.fillStyle = 'rgba(60,42,30,0.55)';
      context.fillRect(x, row * rowHeight, 2, rowHeight);
    });
    context.fillStyle = 'rgba(60,42,30,0.5)';
    context.fillRect(0, row * rowHeight, width, 2);
    context.strokeStyle = 'rgba(80,58,42,0.12)';
    for (let i = 0; i < 9; i++) {
      const y = row * rowHeight + random() * rowHeight;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }
  }
  const texture = repeating(canvas, 1800);
  texture.repeat.set(1 / 1800, 1 / 1120);
  return texture;
}

/** Soft round spot for light pools on the ground at night. */
export function createGlowTexture() {
  const { canvas, context } = createCanvas(128);
  const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,0.85)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.28)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/** Fine brightness noise that breaks up flat colours, used as a canvas pattern. */
export function createNoiseTile() {
  const size = 256;
  const { canvas, context } = createCanvas(size);
  const random = seededRandom('noise');
  const image = context.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const dark = random() < 0.5;
    image.data.fill(dark ? 0 : 255, i * 4, i * 4 + 3);
    image.data[i * 4 + 3] = random() * (dark ? 34 : 26);
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
