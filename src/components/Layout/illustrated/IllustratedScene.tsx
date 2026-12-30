import type { LayoutState } from '../../../types/layout';
import type { TrackSystemDefinition } from '../../../types/trackSystem';
import { getComponentGeometry } from '../../../geometry/trackGeometry';
import { BoardOutlines, IllustratedBoards } from './IllustratedBoards';
import { TrackBallast, TrackRails } from './IllustratedTrack';
import { PlanAnnotation } from './PlanAnnotation';
import { SceneryLayer } from './SceneryLayer';

const CLIP_ID = 'plan-boards';
const EXPORT_INK = '#1b1b1b';

type IllustratedSceneProps = { layout: LayoutState; trackSystem: TrackSystemDefinition };

/** The complete illustrated plan without editing affordances; used by the exporters. */
export function IllustratedScene({ layout, trackSystem }: IllustratedSceneProps) {
  const boards = layout.basePlane?.boards ?? [];
  const elements = layout.scenery ?? [];
  const clipPathId = boards.length > 0 ? CLIP_ID : undefined;
  const components = new Map(trackSystem.components.map((component) => [component.id, component]));
  const tracks = layout.placedItems.flatMap((item) => {
    const component = components.get(item.componentId);
    if (!component) return [];
    return {
      id: item.id,
      pathD: getComponentGeometry(component).buildPathD(),
      transform: `translate(${item.x} ${item.y}) rotate(${item.rotationDeg})`,
    };
  });

  return (
    <>
      <SceneryLayer elements={elements} layer="room" />
      <IllustratedBoards boards={boards} clipPathId={CLIP_ID} />
      <SceneryLayer elements={elements} layer="ground" clipPathId={clipPathId} />
      <BoardOutlines boards={boards} />
      {tracks.map((track) => (
        <g key={track.id} transform={track.transform}>
          <TrackBallast pathD={track.pathD} />
        </g>
      ))}
      {tracks.map((track) => (
        <g key={track.id} transform={track.transform}>
          <TrackRails pathD={track.pathD} />
        </g>
      ))}
      <SceneryLayer elements={elements} layer="rollingStock" />
      <SceneryLayer elements={elements} layer="cover" clipPathId={clipPathId} />
      <SceneryLayer elements={elements} layer="objects" />
      {layout.shapes.map((shape) => (
        <PlanAnnotation key={shape.id} shape={shape} ink={EXPORT_INK} />
      ))}
    </>
  );
}
