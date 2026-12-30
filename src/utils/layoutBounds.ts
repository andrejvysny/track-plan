import type { LayoutState } from '../types/layout';
import type { TrackSystemDefinition } from '../types/trackSystem';
import { type Bounds, expandBounds, mergeBounds, pointsToBounds } from '../geometry/geometryUtils';
import { getComponentGeometry, rotatePointLocal } from '../geometry/trackGeometry';
import { sampleTrackPath } from '../geometry/trackPath2D';
import { TRACK_STROKE_WIDTH_MM } from '../constants/layout';
import { boardOutline, getDimensionGeometry } from './shapeGeometry';
import { sceneryBounds } from './sceneryUtils';

const ANNOTATION_MARGIN_MM = 60;

/** Extent of everything in the plan, or null when it is empty. */
export function layoutBounds(
  layout: LayoutState,
  trackSystem: TrackSystemDefinition
): Bounds | null {
  const components = new Map(trackSystem.components.map((component) => [component.id, component]));
  let bounds: Bounds | null = null;
  const include = (next: Bounds) => {
    bounds = mergeBounds(bounds, next);
  };

  layout.placedItems.forEach((item) => {
    const component = components.get(item.componentId);
    if (!component) return;
    const world = sampleTrackPath(getComponentGeometry(component).buildPathD())
      .flat()
      .map((p) => {
        const r = rotatePointLocal(p.x, p.y, item.rotationDeg);
        return { x: r.x + item.x, y: r.y + item.y };
      });
    include(expandBounds(pointsToBounds(world), TRACK_STROKE_WIDTH_MM));
  });

  layout.basePlane?.boards.forEach((board) => include(pointsToBounds(boardOutline(board))));
  layout.scenery?.forEach((element) => include(sceneryBounds(element)));
  const { devices = [], wires = [] } = layout.wiring ?? {};
  if (devices.length > 0) {
    const points = [...devices, ...wires.flatMap((wire) => wire.points)];
    include(expandBounds(pointsToBounds(points), ANNOTATION_MARGIN_MM));
  }

  layout.shapes.forEach((shape) => {
    if (shape.type === 'line') {
      include(
        pointsToBounds([
          { x: shape.x1, y: shape.y1 },
          { x: shape.x2, y: shape.y2 },
        ])
      );
    } else if (shape.type === 'dimension') {
      const { offsetStart, offsetEnd } = getDimensionGeometry(shape);
      include(expandBounds(pointsToBounds([offsetStart, offsetEnd]), ANNOTATION_MARGIN_MM));
    } else {
      const height = shape.type === 'text' ? shape.height : (shape.height ?? shape.width);
      include(expandBounds(pointsToBounds([shape]), Math.hypot(shape.width, height) / 2));
    }
  });

  return bounds;
}
