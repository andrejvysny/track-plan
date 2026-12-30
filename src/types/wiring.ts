import type { Vec2 } from './trackSystem';

export type WiringDeviceType =
  | 'powerSupply'
  | 'commandStation'
  | 'distribution'
  | 'controlPanel'
  | 'lightBoard'
  | 'signalDecoder'
  | 'switchDecoder'
  | 'buildingLight'
  | 'streetLight'
  | 'signalLight'
  | 'switchMotor'
  | 'trackFeed';

export type CableKind = 'power' | 'track' | 'light' | 'signal' | 'switch';

export interface WiringDevice {
  id: string;
  deviceType: WiringDeviceType;
  /** Position in mm; follows the linked object when there is one */
  x: number;
  y: number;
  /** Short name used in the cable list, e.g. "LB1" */
  label: string;
  /** Scenery object or placed track this load belongs to */
  targetId?: string;
  /** Overrides the default consumption of this device type */
  currentMa?: number;
  /** Overrides the default maximum of a supply or board */
  capacityMa?: number;
}

/** One two-core cable from a numbered output to the single input of another device. */
export interface Wire {
  id: string;
  fromId: string;
  /** Zero-based output number on the feeding device */
  output: number;
  toId: string;
  /** Optional bends between the two devices */
  points: Vec2[];
}

export interface LayoutWiring {
  devices: WiringDevice[];
  wires: Wire[];
}

export type WiringTool = { kind: 'device'; deviceType: WiringDeviceType } | { kind: 'wire' };

export type WiringSelection = { kind: 'device' | 'wire'; id: string };
