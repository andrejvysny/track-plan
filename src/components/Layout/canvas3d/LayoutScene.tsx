import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { LayoutState } from '../../../types/layout';
import type { SceneryArea, SceneryObject, SceneryPath } from '../../../types/scenery';
import type { TrackComponentDefinition, Vec2 } from '../../../types/trackSystem';
import { BASE_PLANE_DEFAULT_THICKNESS_MM } from '../../../constants/layout';
import { FLOOR_Y } from '../../../constants/scene3d';
import { flattenOutline } from '../../../geometry/outline';
import { flatPolygon } from '../../../geometry/meshBuilders';
import {
  expandBounds,
  mergeBounds,
  pointsToBounds,
  type Bounds,
} from '../../../geometry/geometryUtils';
import { boardOutline } from '../../../utils/shapeGeometry';
import { poweredTargets } from '../../../utils/wiringAnalysis';
import { isRoomElement, layerOf } from '../../../utils/sceneryUtils';
import { Baseboard } from './Baseboard';
import { Environment3D } from './Environment3D';
import { TrackBed } from './TrackBed';
import type { SceneBounds3D } from './sceneBounds';
import { SceneryObjects3D } from './scenery/SceneryObjects3D';
import { Structures3D } from './scenery/Structures3D';
import { buildTerrain } from './scenery/terrain';
import { useGroundTexture } from './scenery/useGroundTexture';
import { Vegetation3D } from './scenery/Vegetation3D';
import { Wiring3D } from './scenery/Wiring3D';
import { createPlankTexture } from './textures';
import { createTrackIndex, worldTrackRuns } from './worldTrack';

const cutMaterial = new THREE.MeshStandardMaterial({
  color: '#8b7355',
  roughness: 0.95,
  side: THREE.DoubleSide,
});
const floorMaterial = new THREE.MeshStandardMaterial({
  map: createPlankTexture(),
  roughness: 0.7,
});

interface LayoutSceneProps {
  layout: LayoutState;
  componentMap: Map<string, TrackComponentDefinition>;
  bounds: SceneBounds3D;
  night: boolean;
  /** Floor, walls, furniture and people around the layout */
  showRoom: boolean;
  showWiring: boolean;
}

/** Drawn boards, or one board under everything when the user has not drawn any. */
function useBoardOutlines(layout: LayoutState, { minX, maxX, minZ, maxZ }: SceneBounds3D) {
  const boards = layout.basePlane?.boards;
  const auto = !boards || boards.length === 0;
  // Bounds change with every edit; drawn boards must not be rebuilt for that.
  const autoKey = auto ? [minX, maxX, minZ, maxZ].join(':') : '';
  return useMemo(() => {
    const [x0, x1, z0, z1] = autoKey.split(':').map(Number);
    const outlines: Vec2[][] =
      boards && boards.length > 0
        ? boards.map(boardOutline)
        : [
            [
              { x: x0, y: z0 },
              { x: x1, y: z0 },
              { x: x1, y: z1 },
              { x: x0, y: z1 },
            ],
          ];
    const plan = outlines
      .map((outline) => pointsToBounds(outline))
      .reduce<Bounds | null>((all, b) => mergeBounds(all, b), null);
    // The margin leaves transparent pixels around the boards, which trims hills at the edge.
    const margin = 20;
    return { outlines, plan: expandBounds(plan ?? pointsToBounds([{ x: 0, y: 0 }]), margin) };
  }, [boards, autoKey]);
}

function useSortedScenery(scenery: LayoutState['scenery'], showRoom: boolean) {
  return useMemo(() => {
    const elements = (scenery ?? []).filter((element) => showRoom || !isRoomElement(element));
    const onBoard = elements.filter(
      (element): element is SceneryArea | SceneryPath =>
        element.kind !== 'object' && layerOf(element) !== 'room'
    );
    const covers = onBoard.filter((element) => layerOf(element) === 'cover') as SceneryArea[];
    const ground = onBoard.filter((element) => layerOf(element) === 'ground');
    return {
      covers,
      terrain: [...ground, ...covers],
      areas: [...ground, ...covers].filter((element) => element.kind === 'area'),
      paths: onBoard.filter((element) => element.kind === 'path'),
      structures: elements.filter((element): element is SceneryPath => element.kind === 'path'),
      floors: elements.filter(
        (element): element is SceneryArea => element.kind === 'area' && layerOf(element) === 'room'
      ),
      objects: elements.filter((element): element is SceneryObject => element.kind === 'object'),
    };
  }, [scenery, showRoom]);
}

function RoomFloors({ areas }: { areas: SceneryArea[] }) {
  const floors = useMemo(
    () => areas.map((area) => flatPolygon(flattenOutline(area.points, area.smooth, true), FLOOR_Y)),
    [areas]
  );
  useEffect(() => () => floors.forEach((geometry) => geometry.dispose()), [floors]);
  return floors.map((geometry, i) => (
    <mesh key={i} geometry={geometry} material={floorMaterial} receiveShadow />
  ));
}

/** Everything except the selectable track pieces: light, boards, terrain and scenery. */
export function LayoutScene({
  layout,
  componentMap,
  bounds,
  night,
  showRoom,
  showWiring,
}: LayoutSceneProps) {
  const { outlines, plan } = useBoardOutlines(layout, bounds);
  const scenery = useSortedScenery(layout.scenery, showRoom);

  // With a wiring plan, only lights that really get power are on.
  const litObjectIds = useMemo(() => poweredTargets(layout.wiring), [layout.wiring]);

  const { runs, index } = useMemo(() => {
    const trackRuns = worldTrackRuns(layout.placedItems, componentMap);
    return { runs: trackRuns, index: createTrackIndex(trackRuns) };
  }, [layout.placedItems, componentMap]);
  const terrain = useMemo(
    () => buildTerrain(scenery.covers, outlines, index, plan),
    [scenery.covers, outlines, index, plan]
  );
  useEffect(
    () => () => {
      terrain.hills?.dispose();
      terrain.cutFaces?.dispose();
    },
    [terrain]
  );

  const { map, roughnessMap } = useGroundTexture(scenery.terrain, outlines, plan);
  const surface = useMemo(
    () => new THREE.MeshStandardMaterial({ map, roughnessMap, roughness: 0.96, alphaTest: 0.5 }),
    [map, roughnessMap]
  );
  useEffect(() => () => surface.dispose(), [surface]);

  const contentKey = useMemo(
    () => ({ scenery, runs, terrain, surface, showWiring, litObjectIds }),
    [scenery, runs, terrain, surface, showWiring, litObjectIds]
  );

  return (
    <group>
      <Baseboard
        outlines={outlines}
        uvBounds={plan}
        thicknessMm={layout.basePlane?.thicknessMm ?? BASE_PLANE_DEFAULT_THICKNESS_MM}
        surface={surface}
      />
      {terrain.hills && (
        <mesh geometry={terrain.hills} material={surface} castShadow receiveShadow />
      )}
      {terrain.cutFaces && (
        <mesh geometry={terrain.cutFaces} material={cutMaterial} receiveShadow />
      )}
      <RoomFloors areas={scenery.floors} />
      <TrackBed runs={runs} index={index} />
      <Structures3D paths={scenery.structures} terrain={terrain} />
      <Vegetation3D
        areas={scenery.areas}
        paths={scenery.paths}
        boards={outlines}
        terrain={terrain}
        tracks={index}
      />
      <SceneryObjects3D
        objects={scenery.objects}
        terrain={terrain}
        tracks={index}
        night={night}
        litObjectIds={litObjectIds}
      />
      {showWiring && layout.wiring && <Wiring3D wiring={layout.wiring} terrain={terrain} />}
      <Environment3D bounds={bounds} night={night} contentKey={contentKey} />
    </group>
  );
}
