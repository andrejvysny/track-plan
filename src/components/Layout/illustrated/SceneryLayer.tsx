import { memo } from 'react';
import type { SceneryElement } from '../../../types/scenery';
import { layerOf, type SceneryLayerName } from '../../../utils/sceneryUtils';
import { SceneryAreaSvg } from './SceneryAreaSvg';
import { SceneryObjectSvg } from './SceneryObjectSvg';
import { SceneryPathSvg } from './SceneryPathSvg';

const ElementSvg = memo(function ElementSvg({ element }: { element: SceneryElement }) {
  if (element.kind === 'area') return <SceneryAreaSvg area={element} />;
  if (element.kind === 'path') return <SceneryPathSvg path={element} />;
  return <SceneryObjectSvg object={element} />;
});

type SceneryLayerProps = {
  elements: SceneryElement[];
  layer: SceneryLayerName;
  clipPathId?: string;
  /** When false the layer lets clicks through to tracks, boards and panning */
  interactive?: boolean;
};

export const SceneryLayer = memo(function SceneryLayer({
  elements,
  layer,
  clipPathId,
  interactive = false,
}: SceneryLayerProps) {
  return (
    <g
      clipPath={clipPathId ? `url(#${clipPathId})` : undefined}
      pointerEvents={interactive ? undefined : 'none'}
    >
      {elements
        .filter((element) => layerOf(element) === layer)
        .map((element) => (
          <g key={element.id} data-scenery={element.id}>
            <ElementSvg element={element} />
          </g>
        ))}
    </g>
  );
});
