import type { LayoutState, PlacedItem } from '../types/layout';
import type { SceneryObject } from '../types/scenery';
import type { TrackComponentDefinition, Vec2 } from '../types/trackSystem';
import type { WiringDevice } from '../types/wiring';
import { OBJECT_DEFINITIONS } from '../constants/scenery';
import { TARGET_REACH_MM, WIRING_DEVICES, type WiringTargetKind } from '../constants/wiring';
import { getComponentGeometry, rotatePointLocal } from '../geometry/trackGeometry';
import { sampleTrackPath } from '../geometry/trackPath2D';

export interface WiringTarget extends Vec2 {
  id: string;
  kinds: WiringTargetKind[];
  label: string;
  /** Radius within which a dropped load attaches */
  reach: number;
}

const UNLIT = new Set(['parasol', 'streetLamp']);

function objectTarget(object: SceneryObject): WiringTarget | null {
  const definition = OBJECT_DEFINITIONS[object.objectType];
  const kind: WiringTargetKind | null =
    object.objectType === 'signal'
      ? 'signal'
      : object.objectType === 'streetLamp'
        ? 'streetLamp'
        : object.objectType === 'engineShed' ||
            (definition.category === 'Buildings' && !UNLIT.has(object.objectType))
          ? 'building'
          : null;
  if (!kind) return null;
  const size = (Math.max(definition.widthMm, definition.depthMm) / 2) * object.scale;
  return {
    id: object.id,
    kinds: [kind],
    label: definition.label,
    x: object.x,
    y: object.y,
    reach: size + TARGET_REACH_MM,
  };
}

function trackTarget(item: PlacedItem, component: TrackComponentDefinition): WiringTarget {
  const route = sampleTrackPath(getComponentGeometry(component).buildPathD())[0];
  const last = route[route.length - 1];
  const local =
    route.length > 2
      ? route[Math.floor(route.length / 2)]
      : { x: (route[0].x + last.x) / 2, y: (route[0].y + last.y) / 2 };
  const { x, y } = rotatePointLocal(local.x, local.y, item.rotationDeg);
  return {
    id: item.id,
    kinds: component.type === 'switch' ? ['switch', 'track'] : ['track'],
    label: component.label,
    x: x + item.x,
    y: y + item.y,
    reach: Math.hypot(last.x - route[0].x, last.y - route[0].y) / 2 + TARGET_REACH_MM / 2,
  };
}

/** Everything in the plan a light, signal, motor or feed can belong to. */
export function wiringTargets(layout: LayoutState): WiringTarget[] {
  const components = new Map(
    layout.trackSystems.flatMap((system) =>
      system.components.map((component) => [`${system.id}:${component.id}`, component] as const)
    )
  );
  const objects = (layout.scenery ?? []).flatMap((element) => {
    const target = element.kind === 'object' ? objectTarget(element) : null;
    return target ? [target] : [];
  });
  const tracks = layout.placedItems.flatMap((item) => {
    const component = components.get(`${item.trackSystemId}:${item.componentId}`);
    return component ? [trackTarget(item, component)] : [];
  });
  return [...objects, ...tracks];
}

/** Turnouts carry a motor and often a feed as well, so the motor sits beside the rails. */
const SWITCH_MOTOR_OFFSET_MM = 32;

export function loadPosition(deviceType: WiringDevice['deviceType'], target: WiringTarget): Vec2 {
  const offset = deviceType === 'switchMotor' ? SWITCH_MOTOR_OFFSET_MM : 0;
  return { x: target.x, y: target.y + offset };
}

/** Closest matching target around a point that does not have such a load yet. */
export function findTarget(
  point: Vec2,
  deviceType: WiringDevice['deviceType'],
  targets: WiringTarget[],
  devices: WiringDevice[]
): WiringTarget | null {
  const kind = WIRING_DEVICES[deviceType].target;
  if (!kind) return null;
  const taken = new Set(
    devices.filter((device) => device.deviceType === deviceType).map((device) => device.targetId)
  );
  let best: WiringTarget | null = null;
  let bestDistance = Infinity;
  for (const target of targets) {
    if (!target.kinds.includes(kind) || taken.has(target.id)) continue;
    const distance = Math.hypot(target.x - point.x, target.y - point.y);
    if (distance <= target.reach && distance < bestDistance) {
      best = target;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Keeps wiring consistent after any layout change: linked loads follow their object,
 * links to deleted objects and cables to deleted devices disappear.
 */
export function syncWiring(layout: LayoutState): LayoutState {
  const { wiring } = layout;
  if (!wiring || wiring.devices.length === 0) {
    return wiring && wiring.wires.length > 0
      ? { ...layout, wiring: { devices: [], wires: [] } }
      : layout;
  }
  let changed = false;
  const targets = wiring.devices.some((device) => device.targetId)
    ? new Map(wiringTargets(layout).map((target) => [target.id, target]))
    : new Map<string, WiringTarget>();

  const devices = wiring.devices.map((device) => {
    if (!device.targetId) return device;
    const target = targets.get(device.targetId);
    const kind = WIRING_DEVICES[device.deviceType].target;
    if (!target || !kind || !target.kinds.includes(kind)) {
      changed = true;
      return { ...device, targetId: undefined };
    }
    const { x, y } = loadPosition(device.deviceType, target);
    if (x === device.x && y === device.y) return device;
    changed = true;
    return { ...device, x, y };
  });
  const ids = new Set(devices.map((device) => device.id));
  const wires = wiring.wires.filter((wire) => ids.has(wire.fromId) && ids.has(wire.toId));
  if (!changed && wires.length === wiring.wires.length) return layout;
  return { ...layout, wiring: { devices, wires } };
}
