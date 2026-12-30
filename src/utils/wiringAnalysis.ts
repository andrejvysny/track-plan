import type { Vec2 } from '../types/trackSystem';
import type { CableKind, LayoutWiring, Wire, WiringDevice } from '../types/wiring';
import { CABLE_KINDS, WIRE_ALLOWANCE_MM, WIRING_DEVICES } from '../constants/wiring';

export const EMPTY_WIRING: LayoutWiring = { devices: [], wires: [] };

export interface WiringIssue {
  severity: 'error' | 'warning';
  deviceId: string;
  text: string;
}

export interface WiringAnalysis {
  /** Current through each device in mA, including everything it feeds */
  currentMa: Map<string, number>;
  powered: Set<string>;
  issues: WiringIssue[];
  cables: { kind: CableKind; count: number; lengthMm: number }[];
}

export const capacityOf = (device: WiringDevice) =>
  device.capacityMa ?? WIRING_DEVICES[device.deviceType].capacityMa;

export const consumptionOf = (device: WiringDevice) =>
  device.currentMa ?? WIRING_DEVICES[device.deviceType].currentMa;

/** Route on the plan from device to device. */
export function wireRoute(wire: Wire, devices: Map<string, WiringDevice>): Vec2[] {
  const from = devices.get(wire.fromId);
  const to = devices.get(wire.toId);
  if (!from || !to) return [];
  return [{ x: from.x, y: from.y }, ...wire.points, { x: to.x, y: to.y }];
}

/** Cable to cut: the route plus an allowance for both ends. */
export function wireLengthMm(wire: Wire, devices: Map<string, WiringDevice>): number {
  const route = wireRoute(wire, devices);
  return route.reduce(
    (sum, p, i) => (i === 0 ? sum : sum + Math.hypot(p.x - route[i - 1].x, p.y - route[i - 1].y)),
    WIRE_ALLOWANCE_MM
  );
}

/** Kinds a device can feed; a distribution block passes on what it receives. */
export function feedsOf(
  device: WiringDevice,
  wiring: LayoutWiring,
  visited = new Set<string>()
): CableKind[] {
  const { feeds, accepts } = WIRING_DEVICES[device.deviceType];
  if (feeds !== 'input') return feeds;
  const input = wiring.wires.find((wire) => wire.toId === device.id);
  const source = wiring.devices.find((candidate) => candidate.id === input?.fromId);
  if (!source || visited.has(device.id)) return accepts;
  const kinds = feedsOf(source, wiring, new Set(visited).add(device.id));
  return accepts.filter((kind) => kinds.includes(kind));
}

export function cableKind(wire: Wire, wiring: LayoutWiring): CableKind {
  const from = wiring.devices.find((device) => device.id === wire.fromId);
  const to = wiring.devices.find((device) => device.id === wire.toId);
  if (!from || !to) return 'power';
  const kinds = feedsOf(from, wiring);
  return WIRING_DEVICES[to.deviceType].accepts.find((kind) => kinds.includes(kind)) ?? 'power';
}

/** Copper cross-section commonly used on model railways for this current. */
export function crossSectionMm2(currentMa: number): number {
  if (currentMa <= 500) return 0.14;
  return currentMa <= 2000 ? 0.5 : 1.5;
}

interface Load {
  steady: number;
  pulse: number;
}

function currents(wiring: LayoutWiring, byId: Map<string, WiringDevice>) {
  const children = new Map<string, string[]>();
  for (const { fromId, toId } of wiring.wires) {
    children.set(fromId, [...(children.get(fromId) ?? []), toId]);
  }
  const loads = new Map<string, Load>();
  const visit = (id: string): Load => {
    const known = loads.get(id);
    if (known) return known;
    const device = byId.get(id);
    if (!device) return { steady: 0, pulse: 0 };
    const own = consumptionOf(device);
    const isPulse = WIRING_DEVICES[device.deviceType].isPulse ?? false;
    const load: Load = { steady: isPulse ? 0 : own, pulse: isPulse ? own : 0 };
    loads.set(id, load);
    for (const child of children.get(id) ?? []) {
      const { steady, pulse } = visit(child);
      load.steady += steady;
      // Turnouts are thrown one after the other, so only the largest pulse counts.
      load.pulse = Math.max(load.pulse, pulse);
    }
    return load;
  };
  wiring.devices.forEach((device) => visit(device.id));

  const powered = new Set<string>();
  const energize = (id: string) => {
    if (powered.has(id)) return;
    powered.add(id);
    children.get(id)?.forEach(energize);
  };
  wiring.devices
    .filter((device) => WIRING_DEVICES[device.deviceType].role === 'source')
    .forEach((device) => energize(device.id));

  return {
    powered,
    currentMa: new Map([...loads].map(([id, { steady, pulse }]) => [id, steady + pulse])),
  };
}

function findIssues(
  wiring: LayoutWiring,
  currentMa: Map<string, number>,
  powered: Set<string>
): WiringIssue[] {
  const issues: WiringIssue[] = [];
  for (const device of wiring.devices) {
    const definition = WIRING_DEVICES[device.deviceType];
    const add = (severity: WiringIssue['severity'], text: string) =>
      issues.push({ severity, deviceId: device.id, text: `${device.label}: ${text}` });
    const capacity = capacityOf(device);
    const current = currentMa.get(device.id) ?? 0;
    if (capacity !== undefined && current > capacity) {
      add('error', `overloaded, ${current} of ${capacity} mA`);
    }
    if (!powered.has(device.id)) {
      const connected = wiring.wires.some((wire) => wire.toId === device.id);
      add('warning', connected ? 'its board has no power' : 'not connected');
    }
    if (definition.target && !device.targetId) {
      add('warning', `not attached to a ${TARGET_NAMES[definition.target]}`);
    }
  }
  return issues.sort((a, b) => a.severity.localeCompare(b.severity));
}

const TARGET_NAMES = {
  building: 'building',
  streetLamp: 'street lamp',
  signal: 'signal',
  switch: 'turnout',
  track: 'track',
};

export function analyzeWiring(wiring: LayoutWiring): WiringAnalysis {
  const byId = new Map(wiring.devices.map((device) => [device.id, device]));
  const { currentMa, powered } = currents(wiring, byId);
  const cables = (Object.keys(CABLE_KINDS) as CableKind[]).flatMap((kind) => {
    const wires = wiring.wires.filter((wire) => cableKind(wire, wiring) === kind);
    if (wires.length === 0) return [];
    const lengthMm = wires.reduce((sum, wire) => sum + wireLengthMm(wire, byId), 0);
    return [{ kind, count: wires.length, lengthMm }];
  });
  return { currentMa, powered, issues: findIssues(wiring, currentMa, powered), cables };
}

/** True when `id` is fed, directly or not, by `sourceId`. */
export function isFedBy(id: string, sourceId: string, wires: Wire[]): boolean {
  const visited = new Set<string>();
  let current: string | undefined = id;
  while (current && !visited.has(current)) {
    if (current === sourceId) return true;
    visited.add(current);
    const input = wires.find((wire) => wire.toId === current);
    current = input?.fromId;
  }
  return false;
}

/** Objects whose light has power, or null when nothing is planned and all lights may shine. */
export function poweredTargets(wiring: LayoutWiring | undefined): Set<string> | null {
  if (!wiring || wiring.devices.length === 0) return null;
  const { powered } = analyzeWiring(wiring);
  const isLight = new Set(['buildingLight', 'streetLight', 'signalLight']);
  return new Set(
    wiring.devices.flatMap(({ id, deviceType, targetId }) =>
      targetId && isLight.has(deviceType) && powered.has(id) ? [targetId] : []
    )
  );
}

const csvCell = (value: string | number) => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Cable list for the workbench: one row per cable, ready for a spreadsheet. */
export function buildCableListCsv(wiring: LayoutWiring): string {
  const byId = new Map(wiring.devices.map((device) => [device.id, device]));
  const { currentMa } = analyzeWiring(wiring);
  const rows = wiring.wires.map((wire, i) => {
    const from = byId.get(wire.fromId);
    const to = byId.get(wire.toId);
    const current = currentMa.get(wire.toId) ?? 0;
    return [
      i + 1,
      from?.label ?? '',
      from ? WIRING_DEVICES[from.deviceType].label : '',
      wire.output + 1,
      to?.label ?? '',
      to ? WIRING_DEVICES[to.deviceType].label : '',
      CABLE_KINDS[cableKind(wire, wiring)].label,
      (wireLengthMm(wire, byId) / 1000).toFixed(2),
      current,
      crossSectionMm2(current),
    ];
  });
  const header = [
    'No.',
    'From',
    'From type',
    'Output',
    'To',
    'To type',
    'Cable',
    'Length m',
    'Current mA',
    'Cross-section mm2',
  ];
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}
