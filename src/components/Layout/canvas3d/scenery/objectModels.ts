import type { SceneryObjectType } from '../../../../types/scenery';
import { OBJECT_DEFINITIONS } from '../../../../constants/scenery';
import { BUILDING_MODELS, type ModelProps } from './buildingModels';
import { ModelBuilder, type ModelGeometry } from './modelBuilder';
import { PROP_MODELS } from './propModels';
import { VEHICLE_MODELS } from './vehicleModels';

const OBJECT_MODELS: Record<SceneryObjectType, (props: ModelProps) => void> = {
  ...BUILDING_MODELS,
  ...VEHICLE_MODELS,
  ...PROP_MODELS,
};

const cache = new Map<string, ModelGeometry>();

/** Unscaled model of an object type, shared by all objects with the same colour. */
export function getObjectModel(type: SceneryObjectType, color?: string): ModelGeometry {
  const definition = OBJECT_DEFINITIONS[type];
  const tint = color ?? definition.color ?? '#9aa0a5';
  const key = `${type}:${tint}`;
  const existing = cache.get(key);
  if (existing) return existing;
  const b = new ModelBuilder();
  OBJECT_MODELS[type]({ b, w: definition.widthMm, d: definition.depthMm, color: tint });
  const model = b.build();
  cache.set(key, model);
  return model;
}
