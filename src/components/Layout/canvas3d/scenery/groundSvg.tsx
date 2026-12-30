import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SceneryArea, SceneryElement, SceneryPath } from '../../../../types/scenery';
import type { Vec2 } from '../../../../types/trackSystem';
import type { Bounds } from '../../../../geometry/geometryUtils';
import { outlineD, polylineD } from '../../../../geometry/outline';
import { SceneryAreaSvg } from '../../illustrated/SceneryAreaSvg';
import { SceneryPathSvg } from '../../illustrated/SceneryPathSvg';

/** Materials with real 3D models on top only need an undercoat. */
const UNDERCOAT: Partial<Record<SceneryArea['material'], string>> = {
  forest: '#55703c',
  rock: '#a3a49b',
};
const RAISED_PATHS = new Set<SceneryPath['material']>(['platform', 'fence', 'hedge']);
const WATER_ROUGHNESS = '#1c1c1c';

function GroundElement({ element }: { element: SceneryArea | SceneryPath }) {
  if (element.kind === 'path') {
    return RAISED_PATHS.has(element.material) ? null : <SceneryPathSvg path={element} />;
  }
  const undercoat = UNDERCOAT[element.material];
  if (!undercoat) return <SceneryAreaSvg area={element} />;
  return <path d={outlineD(element.points, element.smooth, true)} fill={undercoat} />;
}

/** Same shapes in grey: dark where the surface is water, white elsewhere. */
function RoughnessElement({ element }: { element: SceneryArea | SceneryPath }) {
  const isWater = element.material === 'water' || element.material === 'river';
  const tone = isWater ? WATER_ROUGHNESS : '#ffffff';
  const d = outlineD(element.points, element.smooth, element.kind === 'area');
  return element.kind === 'area' ? (
    <path d={d} fill={tone} />
  ) : (
    <path d={d} fill="none" stroke={tone} strokeWidth={element.widthMm} strokeLinejoin="round" />
  );
}

export type GroundPass = 'color' | 'roughness';

/** Plan view of the terrain, clipped to the boards, as a standalone SVG. */
export function renderGroundSvg(
  elements: SceneryElement[],
  boards: Vec2[][],
  bounds: Bounds,
  size: { width: number; height: number },
  pass: GroundPass
): string {
  const Element: (props: { element: SceneryArea | SceneryPath }) => ReactElement | null =
    pass === 'color' ? GroundElement : RoughnessElement;
  const outlines = boards.map((board) => polylineD(board, true)).join(' ');
  return renderToStaticMarkup(
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size.width}
      height={size.height}
      viewBox={`${bounds.minX} ${bounds.minY} ${bounds.maxX - bounds.minX} ${bounds.maxY - bounds.minY}`}
      preserveAspectRatio="none"
    >
      <clipPath id="ground-boards">
        <path d={outlines} />
      </clipPath>
      <g clipPath="url(#ground-boards)">
        {elements.map((element) =>
          element.kind === 'object' ? null : <Element key={element.id} element={element} />
        )}
      </g>
    </svg>
  );
}
