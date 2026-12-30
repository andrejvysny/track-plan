import type {
  AreaMaterial,
  PathMaterial,
  SceneryElement,
  SceneryObjectType,
} from '../types/scenery';
import type { Vec2 } from '../types/trackSystem';
import { AREA_DEFINITIONS, OBJECT_DEFINITIONS, PATH_DEFINITIONS } from '../constants/scenery';

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isPositive = (value: unknown): value is number => isNumber(value) && value > 0;

const isKeyOf = <K extends string>(value: unknown, record: Record<K, unknown>): value is K =>
  typeof value === 'string' && Object.hasOwn(record, value);

function validatePoints(value: unknown, minimum: number): Vec2[] | null {
  if (!Array.isArray(value)) return null;
  const points = value
    .filter((p): p is Vec2 => Boolean(p) && isNumber(p.x) && isNumber(p.y))
    .map((p) => ({ x: p.x, y: p.y }));
  return points.length >= minimum ? points : null;
}

function validateElement(candidate: unknown): SceneryElement | null {
  if (!candidate || typeof candidate !== 'object') return null;
  const raw = candidate as Record<string, unknown>;
  if (typeof raw.id !== 'string') return null;
  const id = raw.id;

  if (raw.kind === 'area') {
    const points = validatePoints(raw.points, 3);
    if (!points || !isKeyOf<AreaMaterial>(raw.material, AREA_DEFINITIONS)) return null;
    return {
      id,
      kind: 'area',
      material: raw.material,
      points,
      smooth: raw.smooth === true,
      ...(raw.coversTracks === true ? { coversTracks: true } : {}),
    };
  }

  if (raw.kind === 'path') {
    const points = validatePoints(raw.points, 2);
    if (!points || !isKeyOf<PathMaterial>(raw.material, PATH_DEFINITIONS)) return null;
    return {
      id,
      kind: 'path',
      material: raw.material,
      points,
      smooth: raw.smooth === true,
      widthMm: isPositive(raw.widthMm) ? raw.widthMm : PATH_DEFINITIONS[raw.material].widthMm,
    };
  }

  if (raw.kind === 'object') {
    if (!isKeyOf<SceneryObjectType>(raw.objectType, OBJECT_DEFINITIONS)) return null;
    if (!isNumber(raw.x) || !isNumber(raw.y) || !isNumber(raw.rotationDeg)) return null;
    return {
      id,
      kind: 'object',
      objectType: raw.objectType,
      x: raw.x,
      y: raw.y,
      rotationDeg: raw.rotationDeg,
      scale: isPositive(raw.scale) ? raw.scale : 1,
      ...(typeof raw.color === 'string' && /^#[0-9a-f]{6}$/i.test(raw.color)
        ? { color: raw.color }
        : {}),
    };
  }

  return null;
}

/** Drops malformed or unknown scenery instead of rejecting the whole project. */
export function validateScenery(candidate: unknown): SceneryElement[] {
  if (!Array.isArray(candidate)) return [];
  return candidate
    .map(validateElement)
    .filter((element): element is SceneryElement => element !== null);
}
