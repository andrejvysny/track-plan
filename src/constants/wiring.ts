import type { CableKind, WiringDeviceType } from '../types/wiring';

/** What a load can be attached to. */
export type WiringTargetKind = 'building' | 'streetLamp' | 'signal' | 'switch' | 'track';

export interface WiringDeviceDefinition {
  label: string;
  prefix: string;
  role: 'source' | 'board' | 'load';
  hint: string;
  color: string;
  /** Cable kinds its input takes; empty for a source */
  accepts: CableKind[];
  outputs: number;
  /** Cable kinds an output can feed; 'input' passes on whatever arrives */
  feeds: CableKind[] | 'input';
  /** Own consumption, typical value */
  currentMa: number;
  /** Short pulse: only one of these runs at a time */
  isPulse?: boolean;
  capacityMa?: number;
  target?: WiringTargetKind;
}

// Currents are typical catalogue values for planning; every device can override them.
export const WIRING_DEVICES: Record<WiringDeviceType, WiringDeviceDefinition> = {
  powerSupply: {
    label: 'Power supply',
    prefix: 'PS',
    role: 'source',
    hint: 'Transformer or DC adapter',
    color: '#b91c1c',
    accepts: [],
    outputs: 4,
    feeds: ['power'],
    currentMa: 0,
    capacityMa: 3000,
  },
  commandStation: {
    label: 'Command station',
    prefix: 'CS',
    role: 'board',
    hint: 'Digital centre or throttle, feeds the tracks',
    color: '#1d4ed8',
    accepts: ['power'],
    outputs: 4,
    feeds: ['track'],
    currentMa: 150,
    capacityMa: 3000,
  },
  distribution: {
    label: 'Distribution block',
    prefix: 'DB',
    role: 'board',
    hint: 'Splits one power or track cable into eight',
    color: '#475569',
    accepts: ['power', 'track'],
    outputs: 8,
    feeds: 'input',
    currentMa: 0,
    capacityMa: 6000,
  },
  controlPanel: {
    label: 'Control panel',
    prefix: 'CP',
    role: 'board',
    hint: 'Switches and buttons for lights, signals and turnouts',
    color: '#334155',
    accepts: ['power'],
    outputs: 12,
    feeds: ['light', 'signal', 'switch'],
    currentMa: 0,
    capacityMa: 2000,
  },
  lightBoard: {
    label: 'Light board',
    prefix: 'LB',
    role: 'board',
    hint: 'Eight outputs for house and street lights',
    color: '#b45309',
    accepts: ['power', 'track'],
    outputs: 8,
    feeds: ['light'],
    currentMa: 20,
    capacityMa: 800,
  },
  signalDecoder: {
    label: 'Signal decoder',
    prefix: 'SD',
    role: 'board',
    hint: 'Four colour light signals',
    color: '#15803d',
    accepts: ['power', 'track'],
    outputs: 4,
    feeds: ['signal'],
    currentMa: 20,
    capacityMa: 500,
  },
  switchDecoder: {
    label: 'Switch decoder',
    prefix: 'WD',
    role: 'board',
    hint: 'Four turnout motors, one at a time',
    color: '#7e22ce',
    accepts: ['power', 'track'],
    outputs: 4,
    feeds: ['switch'],
    currentMa: 20,
    capacityMa: 1200,
  },
  buildingLight: {
    label: 'Building light',
    prefix: 'BL',
    role: 'load',
    hint: 'LED lighting inside a building',
    color: '#f59e0b',
    accepts: ['light', 'power'],
    outputs: 0,
    feeds: [],
    currentMa: 30,
    target: 'building',
  },
  streetLight: {
    label: 'Street light',
    prefix: 'SL',
    role: 'load',
    hint: 'A street lamp',
    color: '#fbbf24',
    accepts: ['light', 'power'],
    outputs: 0,
    feeds: [],
    currentMa: 15,
    target: 'streetLamp',
  },
  signalLight: {
    label: 'Signal light',
    prefix: 'S',
    role: 'load',
    hint: 'A colour light signal',
    color: '#22c55e',
    accepts: ['signal'],
    outputs: 0,
    feeds: [],
    currentMa: 20,
    target: 'signal',
  },
  switchMotor: {
    label: 'Switch motor',
    prefix: 'M',
    role: 'load',
    hint: 'Turnout drive, short current pulse',
    color: '#a855f7',
    accepts: ['switch'],
    outputs: 0,
    feeds: [],
    currentMa: 800,
    isPulse: true,
    target: 'switch',
  },
  trackFeed: {
    label: 'Track feed',
    prefix: 'TF',
    role: 'load',
    hint: 'Feeds traction current into the rails',
    color: '#3b82f6',
    accepts: ['track'],
    outputs: 0,
    feeds: [],
    currentMa: 600,
    target: 'track',
  },
};

export const CABLE_KINDS: Record<CableKind, { label: string; color: string }> = {
  power: { label: 'Power', color: '#dc2626' },
  track: { label: 'Track', color: '#2563eb' },
  light: { label: 'Lights', color: '#f59e0b' },
  signal: { label: 'Signals', color: '#16a34a' },
  switch: { label: 'Turnouts', color: '#9333ea' },
};

/** Added to every cable for both drops through the board and the connections */
export const WIRE_ALLOWANCE_MM = 200;
/** How far outside an object a load may be dropped and still attach to it */
export const TARGET_REACH_MM = 40;
