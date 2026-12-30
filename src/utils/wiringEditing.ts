import type { LayoutState } from '../types/layout';
import type { Vec2 } from '../types/trackSystem';
import type {
  CableKind,
  LayoutWiring,
  Wire,
  WiringDevice,
  WiringDeviceType,
} from '../types/wiring';
import { WIRING_DEVICES } from '../constants/wiring';
import { generateId } from './idGenerator';
import { analyzeWiring, capacityOf, EMPTY_WIRING, feedsOf, isFedBy } from './wiringAnalysis';
import { loadPosition, wiringTargets, type WiringTarget } from './wiringTargets';

function nextLabel(deviceType: WiringDeviceType, devices: WiringDevice[]): string {
  const { prefix } = WIRING_DEVICES[deviceType];
  const used = new Set(devices.map((device) => device.label));
  let number = 1;
  while (used.has(`${prefix}${number}`)) number++;
  return `${prefix}${number}`;
}

export function createDevice(
  deviceType: WiringDeviceType,
  position: Vec2,
  target: WiringTarget | null,
  devices: WiringDevice[]
): WiringDevice {
  const { x, y } = target ? loadPosition(deviceType, target) : position;
  return {
    id: generateId(),
    deviceType,
    x,
    y,
    label: nextLabel(deviceType, devices),
    ...(target ? { targetId: target.id } : {}),
  };
}

function freeOutput(device: WiringDevice, wires: Wire[]): number | null {
  const used = new Set(
    wires.filter((wire) => wire.fromId === device.id).map((wire) => wire.output)
  );
  for (let output = 0; output < WIRING_DEVICES[device.deviceType].outputs; output++) {
    if (!used.has(output)) return output;
  }
  return null;
}

type Connection = { ok: true; fromId: string; output: number; toId: string };
type Refusal = { ok: false; reason: string };

/** A distribution block also has to suit everything that already hangs on it. */
function canTake(device: WiringDevice, kinds: CableKind[], wiring: LayoutWiring): boolean {
  const { accepts, feeds } = WIRING_DEVICES[device.deviceType];
  const usable = accepts.filter((kind) => kinds.includes(kind));
  if (usable.length === 0) return false;
  if (feeds !== 'input') return true;
  return wiring.wires
    .filter((wire) => wire.fromId === device.id)
    .every((wire) => {
      const child = wiring.devices.find((candidate) => candidate.id === wire.toId);
      return !child || canTake(child, usable, wiring);
    });
}

function connectOneWay(
  from: WiringDevice,
  to: WiringDevice,
  wiring: LayoutWiring
): Connection | Refusal {
  if (!canTake(to, feedsOf(from, wiring), wiring)) {
    const names = [from, to].map((device) => WIRING_DEVICES[device.deviceType].label.toLowerCase());
    return { ok: false, reason: `A ${names[0]} cannot feed a ${names[1]}` };
  }
  if (wiring.wires.some((wire) => wire.toId === to.id)) {
    return { ok: false, reason: `${to.label} already has a feed` };
  }
  if (isFedBy(from.id, to.id, wiring.wires)) {
    return { ok: false, reason: 'That would close a loop' };
  }
  const output = freeOutput(from, wiring.wires);
  if (output === null) return { ok: false, reason: `${from.label} has no free output` };
  return { ok: true, fromId: from.id, output, toId: to.id };
}

const ROLE_ORDER = { source: 0, board: 1, load: 2 };

/** Works out which of two devices feeds the other. */
export function resolveConnection(
  a: WiringDevice,
  b: WiringDevice,
  wiring: LayoutWiring
): Connection | Refusal {
  if (a.id === b.id) return { ok: false, reason: 'Pick another device' };
  const forward = connectOneWay(a, b, wiring);
  if (forward.ok) return forward;
  const backward = connectOneWay(b, a, wiring);
  if (backward.ok) return backward;
  // Explain the direction in which current would normally flow.
  return ROLE_ORDER[WIRING_DEVICES[a.deviceType].role] <=
    ROLE_ORDER[WIRING_DEVICES[b.deviceType].role]
    ? forward
    : backward;
}

/** Adds one load of this type to every matching object that has none. */
export function addMissingLoads(layout: LayoutState, deviceType: WiringDeviceType): LayoutState {
  const kind = WIRING_DEVICES[deviceType].target;
  if (!kind) return layout;
  const wiring = layout.wiring ?? EMPTY_WIRING;
  const equipped = new Set(
    wiring.devices
      .filter((device) => device.deviceType === deviceType)
      .map((device) => device.targetId)
  );
  const devices = [...wiring.devices];
  for (const target of wiringTargets(layout)) {
    if (!target.kinds.includes(kind) || equipped.has(target.id)) continue;
    devices.push(createDevice(deviceType, target, target, devices));
  }
  return { ...layout, wiring: { ...wiring, devices } };
}

/** Best feeder for a device: the nearest one with a free output and enough capacity. */
function nearestFeeder(device: WiringDevice, wiring: LayoutWiring): Connection | null {
  const { currentMa } = analyzeWiring(wiring);
  const demand = currentMa.get(device.id) ?? 0;
  let best: { connection: Connection; score: number } | null = null;
  for (const candidate of wiring.devices) {
    const connection = connectOneWay(candidate, device, wiring);
    if (!connection.ok) continue;
    const isPulse = WIRING_DEVICES[device.deviceType].isPulse ?? false;
    const load = isPulse ? demand : (currentMa.get(candidate.id) ?? 0) + demand;
    if (load > (capacityOf(candidate) ?? Infinity)) continue;
    // Dedicated boards come first; panels and supplies are only used when nothing else fits.
    const { feeds, role } = WIRING_DEVICES[candidate.deviceType];
    const isDedicated = role === 'board' && feeds !== 'input' && feeds.length === 1;
    const penalty = isDedicated ? 0 : 1e6;
    const score = penalty + Math.hypot(candidate.x - device.x, candidate.y - device.y);
    if (!best || score < best.score) best = { connection, score };
  }
  return best?.connection ?? null;
}

/** Connects every device without a feed: loads to boards first, then boards to supplies. */
export function autoConnect(layout: LayoutState): LayoutState {
  let wiring = layout.wiring ?? EMPTY_WIRING;
  for (const role of ['load', 'board'] as const) {
    for (const device of wiring.devices) {
      if (WIRING_DEVICES[device.deviceType].role !== role) continue;
      const connection = nearestFeeder(device, wiring);
      if (!connection) continue;
      const { fromId, output, toId } = connection;
      const wire: Wire = { id: generateId(), fromId, output, toId, points: [] };
      wiring = { ...wiring, wires: [...wiring.wires, wire] };
    }
  }
  return { ...layout, wiring };
}
