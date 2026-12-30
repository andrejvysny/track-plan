import type { SceneryElement, SceneryObject, SceneryTool } from '../../../types/scenery';
import type { Vec2 } from '../../../types/trackSystem';
import { AREA_DEFINITIONS, OBJECT_DEFINITIONS, PATH_DEFINITIONS } from '../../../constants/scenery';
import { outlineD } from '../../../geometry/outline';
import { SceneryObjectSvg } from '../illustrated/SceneryObjectSvg';

const ACCENT = '#2563eb';

type OutlineHandlesProps = {
  owner: 'scenery' | 'board';
  points: Vec2[];
  closed: boolean;
  mmPerPx: number;
};

/** Draggable vertices, plus smaller midpoint handles that insert a vertex. */
export function OutlineHandles({ owner, points, closed, mmPerPx }: OutlineHandlesProps) {
  const middles = (closed ? points : points.slice(0, -1)).map((a, i) => {
    const b = points[(i + 1) % points.length];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  });
  return (
    <g stroke={ACCENT} strokeWidth={1.5 * mmPerPx} style={{ cursor: 'grab' }}>
      {middles.map((p, i) => (
        <circle
          key={`mid-${i}`}
          data-outline-handle={`${owner}:mid:${i}`}
          cx={p.x}
          cy={p.y}
          r={3.5 * mmPerPx}
          fill="#bfdbfe"
        />
      ))}
      {points.map((p, i) => (
        <circle
          key={`vertex-${i}`}
          data-outline-handle={`${owner}:vertex:${i}`}
          cx={p.x}
          cy={p.y}
          r={5.5 * mmPerPx}
          fill="#ffffff"
        />
      ))}
    </g>
  );
}

function ObjectFrame({ object, mmPerPx }: { object: SceneryObject; mmPerPx: number }) {
  const { widthMm, depthMm } = OBJECT_DEFINITIONS[object.objectType];
  const w = widthMm * object.scale + 8 * mmPerPx;
  const h = depthMm * object.scale + 8 * mmPerPx;
  const top = -h / 2 - 22 * mmPerPx;
  return (
    <g
      transform={`translate(${object.x} ${object.y}) rotate(${object.rotationDeg})`}
      stroke={ACCENT}
      strokeWidth={1.5 * mmPerPx}
    >
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        fill="none"
        strokeDasharray={`${5 * mmPerPx} ${3 * mmPerPx}`}
        pointerEvents="none"
      />
      <path d={`M 0 ${-h / 2} V ${top}`} pointerEvents="none" />
      <circle
        data-outline-handle="scenery:rotate:0"
        cy={top}
        r={6 * mmPerPx}
        fill="#ffffff"
        style={{ cursor: 'grab' }}
      />
    </g>
  );
}

export function SelectionOverlay({
  element,
  mmPerPx,
}: {
  element: SceneryElement;
  mmPerPx: number;
}) {
  if (element.kind === 'object') return <ObjectFrame object={element} mmPerPx={mmPerPx} />;
  const closed = element.kind === 'area';
  return (
    <>
      <path
        d={outlineD(element.points, element.smooth, closed)}
        fill="none"
        stroke={ACCENT}
        strokeWidth={2 * mmPerPx}
        pointerEvents="none"
      />
      <OutlineHandles owner="scenery" points={element.points} closed={closed} mmPerPx={mmPerPx} />
    </>
  );
}

type DraftOverlayProps = {
  tool: SceneryTool;
  points: Vec2[] | null;
  cursor: Vec2 | null;
  ghost: SceneryObject | null;
  mmPerPx: number;
};

export function DraftOverlay({ tool, points, cursor, ghost, mmPerPx }: DraftOverlayProps) {
  if (tool.kind === 'object') {
    return ghost ? (
      <g opacity={0.6} pointerEvents="none">
        <SceneryObjectSvg object={ghost} />
      </g>
    ) : null;
  }
  if (!points) return null;
  const all = cursor ? [...points, cursor] : points;
  const isArea = tool.kind === 'area';
  const definition = isArea ? AREA_DEFINITIONS[tool.material] : PATH_DEFINITIONS[tool.material];
  const d = outlineD(all, definition.smooth, isArea);
  return (
    <g pointerEvents="none">
      <path
        d={d}
        fill={isArea ? definition.swatch : 'none'}
        fillOpacity={0.55}
        stroke={isArea ? 'none' : definition.swatch}
        strokeOpacity={0.7}
        strokeWidth={tool.kind === 'path' ? PATH_DEFINITIONS[tool.material].widthMm : 0}
        strokeLinejoin="round"
      />
      <path d={d} fill="none" stroke={ACCENT} strokeWidth={2 * mmPerPx} />
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={(i === 0 ? 6 : 3) * mmPerPx} fill={ACCENT} />
      ))}
    </g>
  );
}
