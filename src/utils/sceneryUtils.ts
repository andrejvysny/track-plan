import type { SceneryElement } from '../types/scenery';
import { AREA_DEFINITIONS, OBJECT_DEFINITIONS, PATH_DEFINITIONS } from '../constants/scenery';
import { flattenOutline } from '../geometry/outline';
import { type Bounds, expandBounds, pointsToBounds } from '../geometry/geometryUtils';

/** Bottom to top: room, (boards), ground, (tracks), rollingStock, cover, objects. */
export type SceneryLayerName = 'room' | 'ground' | 'rollingStock' | 'cover' | 'objects';

export function layerOf(element: SceneryElement): SceneryLayerName {
  if (element.kind === 'object') {
    return OBJECT_DEFINITIONS[element.objectType].category === 'Rolling stock'
      ? 'rollingStock'
      : 'objects';
  }
  if (element.kind === 'path') return PATH_DEFINITIONS[element.material].isRoom ? 'room' : 'ground';
  if (AREA_DEFINITIONS[element.material].isRoom) return 'room';
  return element.coversTracks ? 'cover' : 'ground';
}

/** Floor, walls and 1:1 furniture or people, which stand around the layout instead of on it. */
export function isRoomElement(element: SceneryElement): boolean {
  if (element.kind !== 'object') return layerOf(element) === 'room';
  return OBJECT_DEFINITIONS[element.objectType].category === 'Room';
}

export function translateElement<T extends SceneryElement>(element: T, dx: number, dy: number): T {
  if (element.kind === 'object') return { ...element, x: element.x + dx, y: element.y + dy };
  return { ...element, points: element.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) };
}

export function sceneryBounds(element: SceneryElement): Bounds {
  if (element.kind === 'object') {
    const { widthMm, depthMm } = OBJECT_DEFINITIONS[element.objectType];
    const reach = (Math.hypot(widthMm, depthMm) / 2) * element.scale;
    return expandBounds(pointsToBounds([element]), reach);
  }
  const closed = element.kind === 'area';
  const bounds = pointsToBounds(flattenOutline(element.points, element.smooth, closed));
  return element.kind === 'path' ? expandBounds(bounds, element.widthMm / 2) : bounds;
}
