import type { BasePlaneBoard } from '../../../types/layout';
import type { SceneryElement } from '../../../types/scenery';
import { AREA_DEFINITIONS, OBJECT_DEFINITIONS, PATH_DEFINITIONS } from '../../../constants/scenery';
import { buttonStyles, NumberField, panelStyles } from './inspectorFields';

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-1">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      {label}
    </label>
  );
}

function labelOf(element: SceneryElement) {
  if (element.kind === 'area') return AREA_DEFINITIONS[element.material].label;
  if (element.kind === 'path') return PATH_DEFINITIONS[element.material].label;
  return OBJECT_DEFINITIONS[element.objectType].label;
}

type SceneryInspectorProps = {
  element: SceneryElement;
  onChange: (element: SceneryElement) => void;
  onDuplicate: () => void;
  onRestack: (to: 'front' | 'back') => void;
  onDelete: () => void;
};

export function SceneryInspector({
  element,
  onChange,
  onDuplicate,
  onRestack,
  onDelete,
}: SceneryInspectorProps) {
  const defaultColor =
    element.kind === 'object' ? OBJECT_DEFINITIONS[element.objectType].color : undefined;
  return (
    <div className={panelStyles}>
      <span className="font-semibold">{labelOf(element)}</span>

      {element.kind === 'object' && (
        <>
          <NumberField
            label="Angle °"
            value={Math.round(element.rotationDeg * 10) / 10}
            onCommit={(rotationDeg) => onChange({ ...element, rotationDeg })}
          />
          <NumberField
            label="Size %"
            min={10}
            step={5}
            value={Math.round(element.scale * 100)}
            onCommit={(percent) => onChange({ ...element, scale: percent / 100 })}
          />
          {defaultColor && (
            <label className="flex items-center gap-1">
              <span className="text-slate-400">Color</span>
              {/* Uncontrolled: committing on blur keeps one undo step per colour choice */}
              <input
                key={element.id}
                type="color"
                defaultValue={element.color ?? defaultColor}
                onBlur={(event) => {
                  const color = event.currentTarget.value;
                  if (color !== (element.color ?? defaultColor)) onChange({ ...element, color });
                }}
                className="h-5 w-8 bg-transparent"
              />
            </label>
          )}
        </>
      )}

      {element.kind === 'path' && (
        <NumberField
          label="Width mm"
          min={1}
          value={element.widthMm}
          onCommit={(widthMm) => onChange({ ...element, widthMm })}
        />
      )}
      {element.kind !== 'object' && (
        <Toggle
          label="Smooth"
          checked={element.smooth}
          onChange={(smooth) => onChange({ ...element, smooth })}
        />
      )}
      {element.kind === 'area' && !AREA_DEFINITIONS[element.material].isRoom && (
        <Toggle
          label="Covers tracks (tunnel)"
          checked={element.coversTracks ?? false}
          onChange={(coversTracks) => onChange({ ...element, coversTracks })}
        />
      )}

      <div className="flex gap-1">
        <button type="button" className={buttonStyles} onClick={() => onRestack('front')}>
          To front
        </button>
        <button type="button" className={buttonStyles} onClick={() => onRestack('back')}>
          To back
        </button>
        <button type="button" className={buttonStyles} onClick={onDuplicate}>
          Duplicate
        </button>
        <button type="button" className={`${buttonStyles} text-red-300`} onClick={onDelete}>
          Delete
        </button>
      </div>
      {element.kind !== 'object' && (
        <span className="text-slate-400">
          Drag points to reshape · small dots add a point · Alt+click removes one
        </span>
      )}
    </div>
  );
}

type PolygonBoard = Extract<BasePlaneBoard, { kind: 'polygon' }>;

/** Corner rounding for polygon boards: one field for all corners, one per corner. */
export function PolygonBoardInspector({
  board,
  onChange,
}: {
  board: PolygonBoard;
  onChange: (points: PolygonBoard['points']) => void;
}) {
  const radii = board.points.map((p) => p.radiusMm ?? 0);
  const setRadius = (radiusMm: number, only?: number) =>
    onChange(
      board.points.map((p, i) => (only === undefined || only === i ? { ...p, radiusMm } : p))
    );
  return (
    <div className={panelStyles}>
      <span className="font-semibold">Board corner radius mm</span>
      <NumberField label="All" min={0} step={10} value={Math.max(...radii)} onCommit={setRadius} />
      {radii.map((radius, i) => (
        <NumberField
          key={i}
          label={`${i + 1}`}
          min={0}
          step={10}
          value={radius}
          onCommit={(value) => setRadius(value, i)}
        />
      ))}
    </div>
  );
}

/** Numbers the board corners on the canvas so they match the inspector fields. */
export function CornerNumbers({ board, mmPerPx }: { board: PolygonBoard; mmPerPx: number }) {
  return (
    <g pointerEvents="none" fontSize={12 * mmPerPx} fontWeight="bold" fill="#2563eb">
      {board.points.map((p, i) => (
        <text key={i} x={p.x + 8 * mmPerPx} y={p.y - 8 * mmPerPx}>
          {i + 1}
        </text>
      ))}
    </g>
  );
}
