import { renderToStaticMarkup } from 'react-dom/server';
import type { LayoutState } from '../types/layout';
import type { TrackSystemDefinition } from '../types/trackSystem';
import { IllustratedScene } from '../components/Layout/illustrated/IllustratedScene';
import { WiringLayer } from '../components/Layout/canvas/WiringLayer';
import { expandBounds } from '../geometry/geometryUtils';
import { layoutBounds } from '../utils/layoutBounds';

const MARGIN_MM = 60;
/** Draws wiring symbols slightly larger than life so labels stay readable in print */
const WIRING_MM_PER_PX = 2;
/** Longest image side; keeps the bitmap below the canvas limits of all major browsers */
const PNG_MAX_SIDE_PX = 4096;

/** Standalone SVG of the illustrated plan, or null when the layout is empty. */
export function buildIllustratedSvg(
  layout: LayoutState,
  trackSystem: TrackSystemDefinition,
  options: { wiring?: boolean } = {}
): { svg: string; width: number; height: number } | null {
  const content = layoutBounds(layout, trackSystem);
  if (!content) return null;
  const bounds = expandBounds(content, MARGIN_MM);
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;
  const pixelsPerMm = PNG_MAX_SIDE_PX / Math.max(spanX, spanY);
  const width = Math.round(spanX * pixelsPerMm);
  const height = Math.round(spanY * pixelsPerMm);

  const svg = renderToStaticMarkup(
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`${bounds.minX} ${bounds.minY} ${spanX} ${spanY}`}
    >
      <rect x={bounds.minX} y={bounds.minY} width={spanX} height={spanY} fill="#ffffff" />
      <IllustratedScene layout={layout} trackSystem={trackSystem} />
      {options.wiring && layout.wiring && (
        <WiringLayer wiring={layout.wiring} selection={null} mmPerPx={WIRING_MM_PER_PX} />
      )}
    </svg>
  );
  return { svg, width, height };
}

export async function rasterizeSvg(svg: string, width: number, height: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image(width, height);
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D is not available');
    context.drawImage(image, 0, 0, width, height);
    return await new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))),
        'image/png'
      )
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
