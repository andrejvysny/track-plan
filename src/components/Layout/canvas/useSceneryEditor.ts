import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { LayoutState } from '../../../types/layout';
import type {
  OutlinePoint,
  SceneryElement,
  SceneryObject,
  SceneryObjectType,
  SceneryTool,
} from '../../../types/scenery';
import type { Vec2 } from '../../../types/trackSystem';
import {
  AREA_DEFINITIONS,
  FREEHAND_STEP_MM,
  FREEHAND_TOLERANCE_MM,
  OBJECT_DEFINITIONS,
  PATH_DEFINITIONS,
} from '../../../constants/scenery';
import { ROTATION_STEP_DEG } from '../../../constants/layout';
import { simplifyPolyline } from '../../../geometry/outline';
import { normalizeAngle } from '../../../geometry/trackGeometry';
import { isTypingTarget } from '../../../utils/keyboard';
import { generateId } from '../../../utils/idGenerator';
import { translateElement } from '../../../utils/sceneryUtils';

const CLICK_TOLERANCE_PX = 4;
const CLOSE_DISTANCE_PX = 10;

type Pose = { x: number; y: number; rotationDeg: number };
type OutlineOwner = 'scenery' | 'board';

type Drag =
  | { type: 'move'; start: Vec2; original: SceneryElement }
  | { type: 'rotate'; original: SceneryObject }
  | { type: 'vertex'; owner: OutlineOwner; index: number; id: string; points: OutlinePoint[] }
  | { type: 'freehand'; base: Vec2[]; stroke: Vec2[] }
  | { type: 'click'; id: string; clientX: number; clientY: number };

type Draft = { tool: SceneryTool; points: Vec2[] };

/** What Canvas should do after a pointer-down was offered to the scenery editor. */
export type SceneryPointerResult = 'ignored' | 'handled' | 'selected' | 'pan';

type SceneryEditorOptions = {
  layout: LayoutState | null;
  tool: SceneryTool | null;
  /** Scenery can be selected and edited (scenery tab open) */
  active: boolean;
  selectedBoardId: string | null;
  mmPerPx: number;
  onUpdateLayout: (updater: (layout: LayoutState) => LayoutState) => void;
  onToolDone: () => void;
  snapPoint: (point: Vec2) => Vec2;
  snapToTrack: (pose: Pose) => Pose | null;
};

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

const orthogonal = (from: Vec2, to: Vec2): Vec2 =>
  Math.abs(to.x - from.x) >= Math.abs(to.y - from.y)
    ? { x: to.x, y: from.y }
    : { x: from.x, y: to.y };

function createFromDraft(tool: SceneryTool, points: Vec2[]): SceneryElement | null {
  if (tool.kind === 'area' && points.length >= 3) {
    const { smooth } = AREA_DEFINITIONS[tool.material];
    return { id: generateId(), kind: 'area', material: tool.material, points, smooth };
  }
  if (tool.kind === 'path' && points.length >= 2) {
    const { smooth, widthMm } = PATH_DEFINITIONS[tool.material];
    return { id: generateId(), kind: 'path', material: tool.material, points, smooth, widthMm };
  }
  return null;
}

export function useSceneryEditor(options: SceneryEditorOptions) {
  const { layout, tool, active, selectedBoardId, mmPerPx } = options;
  const { onUpdateLayout, onToolDone, snapPoint, snapToTrack } = options;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftState, setDraft] = useState<Draft | null>(null);
  const [cursor, setCursor] = useState<Vec2 | null>(null);
  const [ghostRotation, setGhostRotation] = useState(0);
  const [previewElement, setPreviewElement] = useState<SceneryElement | null>(null);
  const [boardPoints, setBoardPoints] = useState<OutlinePoint[] | null>(null);
  const dragRef = useRef<Drag | null>(null);

  // A draft only counts while the tool that started it is still selected.
  const draftPoints = draftState && draftState.tool === tool ? draftState.points : null;

  const elements = useMemo(() => {
    const stored = layout?.scenery ?? [];
    return previewElement
      ? stored.map((element) => (element.id === previewElement.id ? previewElement : element))
      : stored;
  }, [layout?.scenery, previewElement]);

  const selected = useMemo(
    () => (active ? (elements.find((element) => element.id === selectedId) ?? null) : null),
    [active, elements, selectedId]
  );

  const selectedBoard = useMemo(() => {
    const board = layout?.basePlane?.boards.find((candidate) => candidate.id === selectedBoardId);
    if (board?.kind !== 'polygon') return null;
    return boardPoints ? { ...board, points: boardPoints } : board;
  }, [boardPoints, layout?.basePlane, selectedBoardId]);

  const setScenery = useCallback(
    (update: (scenery: SceneryElement[]) => SceneryElement[]) =>
      onUpdateLayout((previous) => ({ ...previous, scenery: update(previous.scenery ?? []) })),
    [onUpdateLayout]
  );

  const updateElement = useCallback(
    (next: SceneryElement) =>
      setScenery((scenery) => scenery.map((element) => (element.id === next.id ? next : element))),
    [setScenery]
  );

  const updateBoardPoints = useCallback(
    (boardId: string, points: OutlinePoint[]) =>
      onUpdateLayout((previous) =>
        previous.basePlane
          ? {
              ...previous,
              basePlane: {
                ...previous.basePlane,
                boards: previous.basePlane.boards.map((board) =>
                  board.id === boardId && board.kind === 'polygon' ? { ...board, points } : board
                ),
              },
            }
          : previous
      ),
    [onUpdateLayout]
  );

  const addElement = useCallback(
    (element: SceneryElement) => {
      setScenery((scenery) => [...scenery, element]);
      setSelectedId(element.id);
    },
    [setScenery]
  );

  const placeObject = useCallback(
    (objectType: SceneryObjectType, point: Vec2) => {
      const free = { x: point.x, y: point.y, rotationDeg: ghostRotation };
      const snapped = OBJECT_DEFINITIONS[objectType].snapsToTrack ? snapToTrack(free) : null;
      addElement({
        id: generateId(),
        kind: 'object',
        objectType,
        ...(snapped ?? free),
        scale: 1,
      });
    },
    [addElement, ghostRotation, snapToTrack]
  );

  const commitDraft = useCallback(
    (points: Vec2[]) => {
      const element = tool ? createFromDraft(tool, points) : null;
      if (element) {
        addElement(element);
        onToolDone();
      }
      setDraft(null);
    },
    [addElement, onToolDone, tool]
  );

  const deleteSelected = useCallback(() => {
    if (!selected) return;
    setScenery((scenery) => scenery.filter((element) => element.id !== selected.id));
    setSelectedId(null);
  }, [selected, setScenery]);

  const duplicateSelected = useCallback(() => {
    if (selected) addElement({ ...translateElement(selected, 40, 40), id: generateId() });
  }, [addElement, selected]);

  /** Restack within the layer: later elements are drawn on top. */
  const restackSelected = useCallback(
    (to: 'front' | 'back') => {
      if (!selected) return;
      setScenery((scenery) => {
        const others = scenery.filter((element) => element.id !== selected.id);
        return to === 'front' ? [...others, selected] : [selected, ...others];
      });
    },
    [selected, setScenery]
  );

  const clearSelection = useCallback(() => setSelectedId(null), []);

  const beginVertexDrag = (handle: string, removeVertex: boolean): SceneryPointerResult => {
    const [owner, action, rawIndex] = handle.split(':') as [OutlineOwner, string, string];
    if (action === 'rotate') {
      if (selected?.kind === 'object') dragRef.current = { type: 'rotate', original: selected };
      return 'handled';
    }
    const target =
      owner === 'board' ? selectedBoard : selected?.kind === 'object' ? null : selected;
    if (!target) return 'ignored';

    const index = Number(rawIndex);
    const points: OutlinePoint[] = target.points;
    const minimum = target.kind === 'path' ? 2 : 3;
    if (removeVertex && action === 'vertex') {
      if (points.length <= minimum) return 'handled';
      const remaining = points.filter((_, i) => i !== index);
      if (target.kind === 'polygon') updateBoardPoints(target.id, remaining);
      else updateElement({ ...target, points: remaining });
      return 'handled';
    }
    if (action === 'mid') {
      const a = points[index];
      const b = points[(index + 1) % points.length];
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const inserted = [...points.slice(0, index + 1), middle, ...points.slice(index + 1)];
      dragRef.current = {
        type: 'vertex',
        owner,
        index: index + 1,
        id: target.id,
        points: inserted,
      };
      return 'handled';
    }
    dragRef.current = { type: 'vertex', owner, index, id: target.id, points };
    return 'handled';
  };

  const beginDrawing = (world: Vec2, shiftKey: boolean): SceneryPointerResult => {
    if (!tool) return 'ignored';
    if (tool.kind === 'object') {
      placeObject(tool.objectType, world);
      return 'selected';
    }
    const base = draftPoints ?? [];
    const point = draftPoint(world, base, shiftKey);
    const last = base[base.length - 1];
    const reach = CLOSE_DISTANCE_PX * mmPerPx;
    const closesArea = tool.kind === 'area' && base.length >= 3 && distance(base[0], point) < reach;
    if (closesArea || (last && distance(last, point) < reach / 2)) {
      commitDraft(base);
      return 'selected';
    }
    dragRef.current = { type: 'freehand', base: [...base, point], stroke: [] };
    setDraft({ tool, points: [...base, point] });
    return 'selected';
  };

  /** Straight-edged materials snap to boards and other geometry; Shift keeps 90° corners. */
  const draftPoint = (world: Vec2, points: Vec2[], shiftKey: boolean): Vec2 => {
    if (!tool || tool.kind === 'object') return world;
    const definition =
      tool.kind === 'area' ? AREA_DEFINITIONS[tool.material] : PATH_DEFINITIONS[tool.material];
    const last = points[points.length - 1];
    const snapped = definition.smooth ? world : snapPoint(world);
    return shiftKey && last ? orthogonal(last, snapped) : { x: snapped.x, y: snapped.y };
  };

  const handlePointerDown = (
    event: ReactPointerEvent<SVGSVGElement>,
    world: Vec2
  ): SceneryPointerResult => {
    if (tool) return beginDrawing(world, event.shiftKey);
    const target = event.target instanceof Element ? event.target : null;
    const handle = target?.closest('[data-outline-handle]')?.getAttribute('data-outline-handle');
    if (handle) return beginVertexDrag(handle, event.altKey);
    if (!active) return 'ignored';

    const id = target?.closest('[data-scenery]')?.getAttribute('data-scenery');
    const element = elements.find((candidate) => candidate.id === id);
    if (!element) return 'ignored';
    // Large terrain must not move by accident: drag pans until the element is selected.
    if (element.kind !== 'object' && element.id !== selectedId) {
      dragRef.current = {
        type: 'click',
        id: element.id,
        clientX: event.clientX,
        clientY: event.clientY,
      };
      return 'pan';
    }
    setSelectedId(element.id);
    dragRef.current = { type: 'move', start: world, original: element };
    return 'selected';
  };

  /** Returns true when the move belongs to the scenery editor. */
  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>, world: Vec2): boolean => {
    const drag = dragRef.current;
    if (tool) setCursor(draftPoint(world, draftPoints ?? [], event.shiftKey));
    if (!drag || drag.type === 'click') return tool !== null;

    if (drag.type === 'freehand') {
      const last = drag.stroke[drag.stroke.length - 1] ?? drag.base[drag.base.length - 1];
      if (tool && distance(last, world) >= Math.max(FREEHAND_STEP_MM, 5 * mmPerPx)) {
        drag.stroke.push({ x: world.x, y: world.y });
        setDraft({ tool, points: [...drag.base, ...drag.stroke] });
      }
      return true;
    }
    if (drag.type === 'move') {
      const moved = translateElement(drag.original, world.x - drag.start.x, world.y - drag.start.y);
      const snaps =
        moved.kind === 'object' && OBJECT_DEFINITIONS[moved.objectType].snapsToTrack === true;
      setPreviewElement(snaps ? { ...moved, ...snapToTrack(moved) } : moved);
      return true;
    }
    if (drag.type === 'rotate') {
      const { x, y } = drag.original;
      const angle = (Math.atan2(world.y - y, world.x - x) * 180) / Math.PI + 90;
      const step = event.shiftKey ? ROTATION_STEP_DEG : 1;
      setPreviewElement({
        ...drag.original,
        rotationDeg: normalizeAngle(Math.round(angle / step) * step),
      });
      return true;
    }
    const points = drag.points.map((p, i) =>
      i === drag.index ? { ...p, x: world.x, y: world.y } : p
    );
    if (drag.owner === 'board') setBoardPoints(points);
    else if (selected && selected.kind !== 'object') setPreviewElement({ ...selected, points });
    return true;
  };

  useEffect(() => {
    const handlePointerUp = (event: PointerEvent) => {
      const drag = dragRef.current;
      dragRef.current = null;
      if (!drag) return;

      if (drag.type === 'click') {
        const travel = Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY);
        if (travel < CLICK_TOLERANCE_PX) setSelectedId(drag.id);
        return;
      }
      if (drag.type === 'freehand') {
        // A short wobble is still a click; a real stroke finishes the shape.
        if (drag.stroke.length > 3) {
          commitDraft(simplifyPolyline([...drag.base, ...drag.stroke], FREEHAND_TOLERANCE_MM));
        } else if (tool) {
          setDraft({ tool, points: drag.base });
        }
        return;
      }
      if (boardPoints && drag.type === 'vertex') updateBoardPoints(drag.id, boardPoints);
      if (previewElement) updateElement(previewElement);
      setBoardPoints(null);
      setPreviewElement(null);
    };
    window.addEventListener('pointerup', handlePointerUp);
    return () => window.removeEventListener('pointerup', handlePointerUp);
  }, [boardPoints, commitDraft, previewElement, tool, updateBoardPoints, updateElement]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey) return;
      if (event.key === 'Escape') {
        if (draftPoints) setDraft(null);
        else if (tool) onToolDone();
        else setSelectedId(null);
      } else if (event.key === 'Enter' && draftPoints) {
        event.preventDefault();
        commitDraft(draftPoints);
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        if (draftPoints && tool) {
          setDraft(draftPoints.length > 1 ? { tool, points: draftPoints.slice(0, -1) } : null);
        } else if (selected) {
          event.preventDefault();
          deleteSelected();
        }
      } else if (event.key.toLowerCase() === 'r') {
        const delta = event.shiftKey ? -ROTATION_STEP_DEG : ROTATION_STEP_DEG;
        if (tool?.kind === 'object') {
          setGhostRotation((previous) => normalizeAngle(previous + delta));
        } else if (selected?.kind === 'object') {
          updateElement({ ...selected, rotationDeg: normalizeAngle(selected.rotationDeg + delta) });
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [commitDraft, deleteSelected, draftPoints, onToolDone, selected, tool, updateElement]);

  const ghost: SceneryObject | null = useMemo(() => {
    if (tool?.kind !== 'object' || !cursor) return null;
    const free = { x: cursor.x, y: cursor.y, rotationDeg: ghostRotation };
    const snapped = OBJECT_DEFINITIONS[tool.objectType].snapsToTrack ? snapToTrack(free) : null;
    return {
      id: 'ghost',
      kind: 'object',
      objectType: tool.objectType,
      ...(snapped ?? free),
      scale: 1,
    };
  }, [cursor, ghostRotation, snapToTrack, tool]);

  return {
    elements,
    selected,
    selectedBoard,
    draftPoints,
    cursor: tool ? cursor : null,
    ghost,
    handlePointerDown,
    handlePointerMove,
    placeObject,
    updateElement,
    updateBoardPoints,
    deleteSelected,
    duplicateSelected,
    restackSelected,
    clearSelection,
  };
}
