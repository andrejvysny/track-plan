import { memo, type ReactElement } from 'react';
import type { SceneryObject, SceneryObjectType } from '../../../types/scenery';
import { OBJECT_DEFINITIONS } from '../../../constants/scenery';
import { BUILDING_ART, type ArtProps } from './buildingArt';
import { PROP_ART } from './propArt';
import { VEHICLE_ART } from './vehicleArt';

const ART: Record<SceneryObjectType, (props: ArtProps) => ReactElement> = {
  ...BUILDING_ART,
  ...VEHICLE_ART,
  ...PROP_ART,
};

export const SceneryObjectArt = memo(function SceneryObjectArt({
  objectType,
  color,
}: {
  objectType: SceneryObjectType;
  color?: string;
}) {
  const definition = OBJECT_DEFINITIONS[objectType];
  const Art = ART[objectType];
  return (
    <Art
      w={definition.widthMm}
      h={definition.depthMm}
      color={color ?? definition.color ?? '#888888'}
    />
  );
});

export function SceneryObjectSvg({ object }: { object: SceneryObject }) {
  return (
    <g
      transform={`translate(${object.x} ${object.y}) rotate(${object.rotationDeg}) scale(${object.scale})`}
    >
      <SceneryObjectArt objectType={object.objectType} color={object.color} />
    </g>
  );
}
