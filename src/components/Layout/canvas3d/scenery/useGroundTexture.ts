import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { SceneryElement } from '../../../../types/scenery';
import type { Vec2 } from '../../../../types/trackSystem';
import type { Bounds } from '../../../../geometry/geometryUtils';
import { createNoiseTile } from '../textures';
import type { GroundPass } from './groundSvg';

const BOARD_GREEN = '#93ab70';
const MAX_SIDE_PX = 4096;
const MAX_PX_PER_MM = 2;
const ROUGHNESS_SCALE = 0.25;

let noiseTile: HTMLCanvasElement | null = null;

interface Layer {
  context: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  pass: GroundPass;
}

function createLayer(width: number, height: number, pass: GroundPass): Layer {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is not available');
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  if (pass === 'color') texture.colorSpace = THREE.SRGBColorSpace;
  return { context, texture, pass };
}

/** Plain board surface; stays transparent outside the boards. */
function paintBase({ context, pass }: Layer, boards: Vec2[][], bounds: Bounds) {
  const { width, height } = context.canvas;
  const kx = width / (bounds.maxX - bounds.minX);
  const ky = height / (bounds.maxY - bounds.minY);
  context.clearRect(0, 0, width, height);
  context.fillStyle = pass === 'color' ? BOARD_GREEN : '#ffffff';
  context.beginPath();
  for (const board of boards) {
    board.forEach((p, i) => {
      const x = (p.x - bounds.minX) * kx;
      const y = (p.y - bounds.minY) * ky;
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
  }
  context.fill('nonzero');
}

function paintNoise({ context }: Layer) {
  noiseTile ??= createNoiseTile();
  const pattern = context.createPattern(noiseTile, 'repeat');
  if (!pattern) return;
  context.globalCompositeOperation = 'source-atop';
  context.fillStyle = pattern;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  context.globalCompositeOperation = 'source-over';
}

async function paintScenery(
  layer: Layer,
  elements: SceneryElement[],
  boards: Vec2[][],
  bounds: Bounds,
  isCurrent: () => boolean
) {
  const { renderGroundSvg } = await import('./groundSvg');
  const { width, height } = layer.context.canvas;
  const svg = renderGroundSvg(elements, boards, bounds, { width, height }, layer.pass);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image(width, height);
    image.src = url;
    await image.decode();
    if (isCurrent()) layer.context.drawImage(image, 0, 0, width, height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * The 2D plan artwork of the terrain, used as the surface of boards and hills.
 * `elements` are ground elements from bottom to top; plain green shows until they are painted.
 */
export function useGroundTexture(elements: SceneryElement[], boards: Vec2[][], bounds: Bounds) {
  const invalidate = useThree((state) => state.invalidate);

  const layers = useMemo(() => {
    const spanX = bounds.maxX - bounds.minX;
    const spanY = bounds.maxY - bounds.minY;
    const scale = Math.min(MAX_SIDE_PX / Math.max(spanX, spanY), MAX_PX_PER_MM);
    const color = createLayer(spanX * scale, spanY * scale, 'color');
    const roughness = createLayer(
      spanX * scale * ROUGHNESS_SCALE,
      spanY * scale * ROUGHNESS_SCALE,
      'roughness'
    );
    return { color, roughness };
  }, [bounds]);

  useEffect(
    () => () => {
      layers.color.texture.dispose();
      layers.roughness.texture.dispose();
    },
    [layers]
  );

  useEffect(() => {
    let current = true;
    const all = [layers.color, layers.roughness];
    const publish = () => {
      paintNoise(layers.color);
      all.forEach(({ texture }) => (texture.needsUpdate = true));
      invalidate();
    };
    all.forEach((layer) => paintBase(layer, boards, bounds));
    if (elements.length === 0) {
      publish();
      return;
    }
    Promise.all(all.map((layer) => paintScenery(layer, elements, boards, bounds, () => current)))
      .catch((error: unknown) => console.warn('Ground texture could not be painted', error))
      .finally(() => {
        if (current) publish();
      });
    return () => {
      current = false;
    };
  }, [layers, elements, boards, bounds, invalidate]);

  return { map: layers.color.texture, roughnessMap: layers.roughness.texture };
}
