import type { LayoutState, PlacedItem } from '../types/layout';
import type { Vec2 } from '../types/trackSystem';
import { getComponentGeometry, normalizeAngle, rotatePointLocal } from '../geometry/trackGeometry';
import { listConnectorEntries } from '../utils/shapeGeometry';
import { createDefaultLayoutState } from '../state/layoutState';
import { createExampleScenery } from './exampleScenery';
import { pikoA_H0 } from './pikoA_H0';
import type { LayoutWiring, WiringDevice, WiringDeviceType } from '../types/wiring';
import {
  addMissingLoads,
  autoConnect,
  createDevice,
  resolveConnection,
} from '../utils/wiringEditing';
import { findTarget, wiringTargets } from '../utils/wiringTargets';

type Pose = Vec2 & { headingDeg: number; itemId?: string; connectorKey?: string };

/** Lays connected track pieces end to end, starting from an open pose. */
function createTrackBuilder(layout: LayoutState) {
  return function lay(start: Pose, componentId: string, enter = 'start', exit = 'end') {
    const definition = pikoA_H0.components.find((component) => component.id === componentId);
    if (!definition) throw new Error(`Unknown track component ${componentId}`);
    const connectors = new Map(
      listConnectorEntries(getComponentGeometry(definition)).map(({ key, local }) => [key, local])
    );
    const entry = connectors.get(enter)!;
    const rotationDeg = normalizeAngle(start.headingDeg + 180 - entry.directionDeg);
    const offset = rotatePointLocal(entry.xMm, entry.yMm, rotationDeg);
    const item: PlacedItem = {
      id: `track-${layout.placedItems.length + 1}`,
      trackSystemId: pikoA_H0.id,
      componentId,
      x: start.x - offset.x,
      y: start.y - offset.y,
      rotationDeg,
    };
    layout.placedItems.push(item);
    if (start.itemId && start.connectorKey) {
      layout.connections.push({
        endpoints: [
          { itemId: start.itemId, connectorKey: start.connectorKey },
          { itemId: item.id, connectorKey: enter },
        ],
      });
    }
    return (key = exit): Pose => {
      const connector = connectors.get(key)!;
      const p = rotatePointLocal(connector.xMm, connector.yMm, rotationDeg);
      return {
        x: item.x + p.x,
        y: item.y + p.y,
        headingDeg: normalizeAngle(connector.directionDeg + rotationDeg),
        itemId: item.id,
        connectorKey: key,
      };
    };
  };
}

function buildTracks(layout: LayoutState) {
  const lay = createTrackBuilder(layout);
  const run = (start: Pose, componentId: string, count: number) => {
    let pose = start;
    for (let i = 0; i < count; i++) pose = lay(pose, componentId)();
    return pose;
  };

  // Outer main line: top station, left-hand half circle, bottom straight.
  let outer = run({ x: 3780, y: 640, headingDeg: 180 }, 'G231', 2);
  const topSwitch = lay(outer, 'WR');
  outer = run(topSwitch(), 'G231', 8);
  outer = run(outer, 'R4-30', 6);
  outer = run(outer, 'G231', 2);
  const bottomSwitch = lay(outer, 'WR');
  run(bottomSwitch(), 'G231', 9);

  // Station loop above, freight siding below.
  run(lay(topSwitch('branch'), 'R9-15')(), 'G231', 7);
  const siding = lay(lay(bottomSwitch('branch'), 'R9-15')(), 'WR');
  run(siding(), 'G231', 6);
  run(lay(siding('branch'), 'R9-15')(), 'G231', 5);

  // Inner main line runs parallel at 61.88 mm.
  let inner = run({ x: 3780, y: 701.8, headingDeg: 180 }, 'G231', 11);
  inner = run(inner, 'R3-30', 6);
  run(inner, 'G231', 12);
}

const EXAMPLE_BOARDS: [WiringDeviceType, number, number][] = [
  ['powerSupply', 1330, 2090],
  ['commandStation', 1180, 1960],
  ['distribution', 1490, 860],
  ['distribution', 1560, 2010],
  ['lightBoard', 2150, 560],
  ['lightBoard', 3000, 880],
  ['lightBoard', 1930, 2290],
  ['lightBoard', 2900, 2290],
  ['signalDecoder', 1750, 860],
  ['switchDecoder', 2900, 560],
  ['switchDecoder', 1900, 2010],
];

/** Which board feeds which, by label; the cables go around the operator's aisle. */
const EXAMPLE_FEEDS = [
  ['PS1', 'CS1'],
  ['CS1', 'DB1'],
  ['CS1', 'DB2'],
  ['CS1', 'TF2'],
  ['DB1', 'TF1'],
  ...['LB1', 'LB2', 'SD1', 'WD1'].map((label) => ['DB1', label]),
  ...['LB3', 'LB4', 'WD2'].map((label) => ['DB2', label]),
];

function connectByLabel(wiring: LayoutWiring, [from, to]: string[]): LayoutWiring {
  const byLabel = (label: string) => wiring.devices.find((device) => device.label === label);
  const [a, b] = [byLabel(from), byLabel(to)];
  const connection = a && b ? resolveConnection(a, b, wiring) : null;
  if (!connection?.ok) return wiring;
  const { fromId, output, toId } = connection;
  const wire = { id: `wire-${wiring.wires.length + 1}`, fromId, output, toId, points: [] };
  return { ...wiring, wires: [...wiring.wires, wire] };
}

/** Digital layout wiring; lights, signals and motors are planned by the app's own helpers. */
function addExampleWiring(layout: LayoutState): LayoutState {
  const devices: WiringDevice[] = [];
  for (const [deviceType, x, y] of EXAMPLE_BOARDS) {
    devices.push(createDevice(deviceType, { x, y }, null, devices));
  }
  const targets = wiringTargets(layout);
  for (const point of [
    { x: 1900, y: 640 },
    { x: 1900, y: 1670 },
  ]) {
    const target = findTarget(point, 'trackFeed', targets, devices);
    devices.push(createDevice('trackFeed', point, target, devices));
  }
  const loads = ['buildingLight', 'streetLight', 'signalLight', 'switchMotor'] as const;
  const wiring = EXAMPLE_FEEDS.reduce(connectByLabel, { devices, wires: [] });
  return autoConnect(loads.reduce(addMissingLoads, { ...layout, wiring }));
}

/** Illustrated U-shaped H0 plan that shows every scenery and wiring feature. */
export function createExampleLayout(): LayoutState {
  const layout = createDefaultLayoutState();
  buildTracks(layout);

  layout.scenery = createExampleScenery();

  const corner = (x: number, y: number, radiusMm?: number) => ({ x, y, radiusMm });
  layout.basePlane = {
    boards: [
      {
        id: 'board-1',
        kind: 'polygon',
        points: [
          corner(0, 0, 280),
          corner(4200, 0, 280),
          corner(4200, 1000),
          corner(1700, 1000, 310),
          corner(1700, 1620, 310),
          corner(4200, 1620),
          corner(4200, 2600, 280),
          corner(0, 2600, 280),
        ],
      },
    ],
  };
  layout.shapes = [
    { id: 'dim-1', type: 'dimension', x: 2100, y: 3180, length: 4200, rotationDeg: 0, offsetMm: 0 },
    {
      id: 'dim-2',
      type: 'dimension',
      x: 4500,
      y: 1300,
      length: 2600,
      rotationDeg: 90,
      offsetMm: 0,
    },
  ];
  return addExampleWiring(layout);
}
