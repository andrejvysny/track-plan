import type { LayoutWiring, Wire, WiringDevice, WiringDeviceType } from '../types/wiring';
import type { Vec2 } from '../types/trackSystem';
import { WIRING_DEVICES } from '../constants/wiring';
import { isFedBy } from './wiringAnalysis';

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const isDeviceType = (value: unknown): value is WiringDeviceType =>
  typeof value === 'string' && Object.hasOwn(WIRING_DEVICES, value);

function validateDevice(raw: unknown): WiringDevice | null {
  if (!isObject(raw) || typeof raw.id !== 'string' || !isDeviceType(raw.deviceType)) return null;
  if (!isNumber(raw.x) || !isNumber(raw.y)) return null;
  const positive = (value: unknown) => (isNumber(value) && value >= 0 ? value : undefined);
  const currentMa = positive(raw.currentMa);
  const capacityMa = positive(raw.capacityMa);
  return {
    id: raw.id,
    deviceType: raw.deviceType,
    x: raw.x,
    y: raw.y,
    label: typeof raw.label === 'string' ? raw.label : WIRING_DEVICES[raw.deviceType].prefix,
    ...(typeof raw.targetId === 'string' ? { targetId: raw.targetId } : {}),
    ...(currentMa !== undefined ? { currentMa } : {}),
    ...(capacityMa !== undefined ? { capacityMa } : {}),
  };
}

function validateWire(raw: unknown, devices: Map<string, WiringDevice>): Wire | null {
  if (!isObject(raw) || typeof raw.id !== 'string') return null;
  if (typeof raw.fromId !== 'string' || typeof raw.toId !== 'string') return null;
  const from = devices.get(raw.fromId);
  if (!from || !devices.has(raw.toId) || raw.fromId === raw.toId) return null;
  const { output } = raw;
  const { outputs } = WIRING_DEVICES[from.deviceType];
  if (!isNumber(output) || !Number.isInteger(output) || output < 0 || output >= outputs)
    return null;
  const points = (Array.isArray(raw.points) ? raw.points : []).flatMap((p: unknown): Vec2[] =>
    isObject(p) && isNumber(p.x) && isNumber(p.y) ? [{ x: p.x, y: p.y }] : []
  );
  return { id: raw.id, fromId: raw.fromId, output, toId: raw.toId, points };
}

/** Drops malformed devices and cables, double-used ports, loops and cables without both ends. */
export function validateWiring(candidate: unknown): LayoutWiring | undefined {
  if (!isObject(candidate) || !Array.isArray(candidate.devices)) return undefined;
  const devices = new Map<string, WiringDevice>();
  for (const raw of candidate.devices) {
    const device = validateDevice(raw);
    if (device && !devices.has(device.id)) devices.set(device.id, device);
  }
  if (devices.size === 0) return undefined;

  const usedOutputs = new Set<string>();
  const usedInputs = new Set<string>();
  const wires: Wire[] = [];
  for (const raw of Array.isArray(candidate.wires) ? candidate.wires : []) {
    const wire = validateWire(raw, devices);
    if (!wire) continue;
    const output = `${wire.fromId}:${wire.output}`;
    if (usedOutputs.has(output) || usedInputs.has(wire.toId)) continue;
    if (isFedBy(wire.fromId, wire.toId, wires)) continue;
    usedOutputs.add(output);
    usedInputs.add(wire.toId);
    wires.push(wire);
  }
  return { devices: [...devices.values()], wires };
}
