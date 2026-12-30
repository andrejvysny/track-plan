import { memo, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { Vec2 } from '../../../types/trackSystem';
import type { Bounds } from '../../../geometry/geometryUtils';
import { flatPolygon, outlineWall } from '../../../geometry/meshBuilders';
import { FLOOR_Y, GROUND_Y } from '../../../constants/scene3d';
import { pointInPolygon } from '../../../utils/shapeGeometry';
import { Instances } from './Instances';

const plateMaterial = new THREE.MeshStandardMaterial({ color: '#d2ad78', roughness: 0.75 });
const frameMaterial = new THREE.MeshStandardMaterial({ color: '#a97f4f', roughness: 0.8 });
const legGeometry = new THREE.BoxGeometry(48, 1, 48);

const FRAME_HEIGHT_MM = 64;
const LEG_INSET_MM = 90;
const LEG_SPACING_MM = 420;

/** Legs under the corners of a board, moved inwards and thinned out on rounded outlines. */
function legPositions(outline: Vec2[]): Vec2[] {
  const legs: Vec2[] = [];
  outline.forEach((corner, i) => {
    const prev = outline[(i + outline.length - 1) % outline.length];
    const next = outline[(i + 1) % outline.length];
    const unit = (to: Vec2) => {
      const len = Math.hypot(to.x - corner.x, to.y - corner.y) || 1;
      return { x: (to.x - corner.x) / len, y: (to.y - corner.y) / len };
    };
    const [a, b] = [unit(prev), unit(next)];
    for (const sign of [1, -1]) {
      const leg = {
        x: corner.x + (a.x + b.x) * LEG_INSET_MM * sign,
        y: corner.y + (a.y + b.y) * LEG_INSET_MM * sign,
      };
      const crowded = legs.some((l) => Math.hypot(l.x - leg.x, l.y - leg.y) < LEG_SPACING_MM);
      if (!crowded && pointInPolygon(leg, outline)) legs.push(leg);
    }
  });
  return legs;
}

interface BaseboardProps {
  outlines: Vec2[][];
  uvBounds: Bounds;
  thicknessMm: number;
  surface: THREE.Material;
}

/** Boards with a printed surface, a plywood edge, a frame and legs down to the floor. */
export const Baseboard = memo(function Baseboard({
  outlines,
  uvBounds,
  thicknessMm,
  surface,
}: BaseboardProps) {
  const boards = useMemo(() => {
    const plateBottom = GROUND_Y - thicknessMm;
    return outlines.map((outline) => ({
      top: flatPolygon(outline, GROUND_Y, uvBounds),
      plate: outlineWall(outline, GROUND_Y, plateBottom),
      frame: outlineWall(outline, plateBottom, plateBottom - FRAME_HEIGHT_MM),
    }));
  }, [outlines, uvBounds, thicknessMm]);

  const legs = useMemo(() => {
    const height = GROUND_Y - thicknessMm - FLOOR_Y;
    return outlines
      .flatMap(legPositions)
      .map((p) =>
        new THREE.Matrix4()
          .makeTranslation(p.x, FLOOR_Y + height / 2, p.y)
          .scale(new THREE.Vector3(1, height, 1))
      );
  }, [outlines, thicknessMm]);

  useEffect(
    () => () =>
      boards.forEach((board) => Object.values(board).forEach((geometry) => geometry.dispose())),
    [boards]
  );

  return (
    <group>
      {boards.map(({ top, plate, frame }, i) => (
        <group key={i}>
          <mesh geometry={top} material={surface} receiveShadow castShadow />
          <mesh geometry={plate} material={plateMaterial} receiveShadow castShadow />
          <mesh geometry={frame} material={frameMaterial} receiveShadow castShadow />
        </group>
      ))}
      <Instances geometry={legGeometry} material={frameMaterial} matrices={legs} />
    </group>
  );
});
