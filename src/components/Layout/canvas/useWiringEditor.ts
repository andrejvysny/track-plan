import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LayoutState } from '../../../types/layout';
import type { Vec2 } from '../../../types/trackSystem';
import type {
  LayoutWiring,
  Wire,
  WiringDevice,
  WiringDeviceType,
  WiringSelection,
  WiringTool,
} from '../../../types/wiring';
import { generateId } from '../../../utils/idGenerator';
import { isTypingTarget } from '../../../utils/keyboard';
import { EMPTY_WIRING } from '../../../utils/wiringAnalysis';
import { createDevice, resolveConnection } from '../../../utils/wiringEditing';
import { findTarget, loadPosition, wiringTargets } from '../../../utils/wiringTargets';
import type { SceneryPointerResult } from './useSceneryEditor';

type Drag =
  | { type: 'device'; start: Vec2; original: WiringDevice; moved: boolean }
  | { type: 'bend'; wire: Wire; index: number };

export interface WireDraft {
  fromId: string;
  points: Vec2[];
}

interface WiringEditorOptions {
  layout: LayoutState | null;
  active: boolean;
  tool: WiringTool | null;
  selection: WiringSelection | null;
  mmPerPx: number;
  onSelect: (selection: WiringSelection | null) => void;
  onUpdateLayout: (updater: (layout: LayoutState) => LayoutState) => void;
  onToolDone: () => void;
}

const DRAG_START_PX = 4;

const attribute = (event: ReactPointerEvent<SVGSVGElement>, name: string) =>
  event.target instanceof Element
    ? (event.target.closest(`[${name}]`)?.getAttribute(name) ?? null)
    : null;

/** Placing, connecting and moving wiring devices; the pointer API matches the scenery editor. */
export function useWiringEditor({
  layout,
  active,
  tool,
  selection,
  mmPerPx,
  onSelect,
  onUpdateLayout,
  onToolDone,
}: WiringEditorOptions) {
  const [draft, setDraft] = useState<WireDraft | null>(null);
  const [cursor, setCursor] = useState<Vec2 | null>(null);
  const [preview, setPreview] = useState<LayoutWiring | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const dragRef = useRef<Drag | null>(null);

  const stored = layout?.wiring ?? EMPTY_WIRING;
  const wiring = preview ?? stored;
  const targets = useMemo(() => (active && layout ? wiringTargets(layout) : []), [active, layout]);
  const activeDraft = tool?.kind === 'wire' ? draft : null;

  const updateWiring = useCallback(
    (update: (wiring: LayoutWiring) => LayoutWiring) =>
      onUpdateLayout((previous) => ({
        ...previous,
        wiring: update(previous.wiring ?? EMPTY_WIRING),
      })),
    [onUpdateLayout]
  );

  const placeDevice = useCallback(
    (deviceType: WiringDeviceType, point: Vec2) => {
      const target = findTarget(point, deviceType, targets, stored.devices);
      const device = createDevice(deviceType, point, target, stored.devices);
      updateWiring((previous) => ({ ...previous, devices: [...previous.devices, device] }));
      onSelect({ kind: 'device', id: device.id });
    },
    [onSelect, stored.devices, targets, updateWiring]
  );

  const updateDevice = useCallback(
    (device: WiringDevice) =>
      updateWiring((previous) => ({
        ...previous,
        devices: previous.devices.map((other) => (other.id === device.id ? device : other)),
      })),
    [updateWiring]
  );

  const deleteSelected = useCallback(() => {
    if (!selection) return;
    updateWiring(({ devices, wires }) => ({
      devices: devices.filter((device) => device.id !== selection.id),
      wires: wires.filter(({ id, fromId, toId }) => ![id, fromId, toId].includes(selection.id)),
    }));
    onSelect(null);
  }, [onSelect, selection, updateWiring]);

  const continueWire = (deviceId: string | null, point: Vec2): SceneryPointerResult => {
    const device = stored.devices.find((candidate) => candidate.id === deviceId);
    setMessage(null);
    if (!activeDraft) {
      if (device) setDraft({ fromId: device.id, points: [] });
      return device ? 'selected' : 'pan';
    }
    if (!device) {
      setDraft({ ...activeDraft, points: [...activeDraft.points, { x: point.x, y: point.y }] });
      return 'selected';
    }
    const start = stored.devices.find((candidate) => candidate.id === activeDraft.fromId);
    if (!start) {
      setDraft(null);
      return 'selected';
    }
    const connection = resolveConnection(start, device, stored);
    if (!connection.ok) {
      setMessage(connection.reason);
      return 'selected';
    }
    const { fromId, output, toId } = connection;
    const points = fromId === start.id ? activeDraft.points : [...activeDraft.points].reverse();
    const wire: Wire = { id: generateId(), fromId, output, toId, points };
    updateWiring((previous) => ({ ...previous, wires: [...previous.wires, wire] }));
    onSelect({ kind: 'wire', id: wire.id });
    setDraft(null);
    return 'selected';
  };

  const beginBendDrag = (handle: string, remove: boolean): SceneryPointerResult => {
    const [action, rawIndex] = handle.split(':');
    const wire = stored.wires.find((candidate) => candidate.id === selection?.id);
    if (!wire) return 'ignored';
    const index = Number(rawIndex);
    if (action === 'bend' && remove) {
      const points = wire.points.filter((_, i) => i !== index);
      updateWiring((previous) => ({
        ...previous,
        wires: previous.wires.map((other) => (other.id === wire.id ? { ...wire, points } : other)),
      }));
      return 'handled';
    }
    const points =
      action === 'mid'
        ? [...wire.points.slice(0, index), { x: 0, y: 0 }, ...wire.points.slice(index)]
        : wire.points;
    dragRef.current = { type: 'bend', wire: { ...wire, points }, index };
    return 'handled';
  };

  const handlePointerDown = (
    event: ReactPointerEvent<SVGSVGElement>,
    world: Vec2
  ): SceneryPointerResult => {
    if (!active) return 'ignored';
    const deviceId = attribute(event, 'data-wiring-device');
    if (tool?.kind === 'device') {
      placeDevice(tool.deviceType, world);
      return 'selected';
    }
    if (tool?.kind === 'wire') return continueWire(deviceId, world);

    const handle = attribute(event, 'data-wire-handle');
    if (handle) return beginBendDrag(handle, event.altKey);
    const device = stored.devices.find((candidate) => candidate.id === deviceId);
    if (device) {
      onSelect({ kind: 'device', id: device.id });
      dragRef.current = { type: 'device', start: world, original: device, moved: false };
      return 'selected';
    }
    const wireId = attribute(event, 'data-wire');
    if (!wireId) {
      // Boards and shapes lie under the wiring and must not move while planning it.
      onSelect(null);
      return 'pan';
    }
    onSelect({ kind: 'wire', id: wireId });
    return 'selected';
  };

  const previewDevice = (drag: Extract<Drag, { type: 'device' }>, world: Vec2) => {
    const { original, start } = drag;
    const point = { x: original.x + world.x - start.x, y: original.y + world.y - start.y };
    if (
      !drag.moved &&
      Math.hypot(point.x - original.x, point.y - original.y) < DRAG_START_PX * mmPerPx
    )
      return;
    drag.moved = true;
    const others = stored.devices.filter((device) => device.id !== original.id);
    const target = findTarget(point, original.deviceType, targets, others);
    const position = target ? loadPosition(original.deviceType, target) : point;
    const moved: WiringDevice = { ...original, ...position, targetId: target?.id };
    setPreview({
      ...stored,
      devices: stored.devices.map((device) => (device.id === moved.id ? moved : device)),
    });
  };

  /** Returns true when the move belongs to the wiring editor. */
  const handlePointerMove = (_event: ReactPointerEvent<SVGSVGElement>, world: Vec2): boolean => {
    if (!active) return false;
    if (tool) setCursor({ x: world.x, y: world.y });
    const drag = dragRef.current;
    if (!drag) return tool !== null;
    if (drag.type === 'device') {
      previewDevice(drag, world);
      return true;
    }
    const points = drag.wire.points.map((p, i) =>
      i === drag.index ? { x: world.x, y: world.y } : p
    );
    setPreview({
      ...stored,
      wires: stored.wires.map((wire) =>
        wire.id === drag.wire.id ? { ...drag.wire, points } : wire
      ),
    });
    return true;
  };

  useEffect(() => {
    const handlePointerUp = () => {
      dragRef.current = null;
      if (!preview) return;
      updateWiring(() => preview);
      setPreview(null);
    };
    window.addEventListener('pointerup', handlePointerUp);
    return () => window.removeEventListener('pointerup', handlePointerUp);
  }, [preview, updateWiring]);

  useEffect(() => {
    if (!active) return;
    const handleKey = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey) return;
      if (event.key === 'Escape') {
        setMessage(null);
        if (activeDraft) setDraft(null);
        else if (tool) onToolDone();
        else onSelect(null);
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        if (activeDraft) {
          const points = activeDraft.points.slice(0, -1);
          setDraft(activeDraft.points.length > 0 ? { ...activeDraft, points } : null);
        } else if (selection) {
          event.preventDefault();
          deleteSelected();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [active, activeDraft, deleteSelected, onSelect, onToolDone, selection, tool]);

  const clearSelection = useCallback(() => onSelect(null), [onSelect]);
  const ghost =
    tool?.kind === 'device' && cursor
      ? {
          deviceType: tool.deviceType,
          ...cursor,
          target: findTarget(cursor, tool.deviceType, targets, stored.devices),
        }
      : null;

  return {
    wiring,
    targets,
    draft: activeDraft,
    cursor,
    ghost,
    message: tool?.kind === 'wire' ? message : null,
    handlePointerDown,
    handlePointerMove,
    placeDevice,
    updateDevice,
    deleteSelected,
    clearSelection,
  };
}
