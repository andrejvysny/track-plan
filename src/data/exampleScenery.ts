import type {
  AreaMaterial,
  PathMaterial,
  SceneryElement,
  SceneryObjectType,
} from '../types/scenery';
import { AREA_DEFINITIONS, PATH_DEFINITIONS } from '../constants/scenery';

type Tuple = [number, number];

const toPoints = (tuples: Tuple[]) => tuples.map(([x, y]) => ({ x, y }));

function createSceneryBuilder() {
  const scenery: SceneryElement[] = [];
  const nextId = () => `scenery-${scenery.length + 1}`;
  return {
    scenery,
    area: (material: AreaMaterial, points: Tuple[], coversTracks = false) =>
      scenery.push({
        id: nextId(),
        kind: 'area',
        material,
        points: toPoints(points),
        smooth: AREA_DEFINITIONS[material].smooth,
        ...(coversTracks ? { coversTracks } : {}),
      }),
    path: (material: PathMaterial, points: Tuple[], widthMm?: number) =>
      scenery.push({
        id: nextId(),
        kind: 'path',
        material,
        points: toPoints(points),
        smooth: PATH_DEFINITIONS[material].smooth,
        widthMm: widthMm ?? PATH_DEFINITIONS[material].widthMm,
      }),
    object: (
      objectType: SceneryObjectType,
      x: number,
      y: number,
      rotationDeg = 0,
      color?: string
    ) =>
      scenery.push({
        id: nextId(),
        kind: 'object',
        objectType,
        x,
        y,
        rotationDeg,
        scale: 1,
        ...(color ? { color } : {}),
      }),
  };
}

type SceneryBuilder = ReturnType<typeof createSceneryBuilder>;

function buildRoom({ area, path, object }: SceneryBuilder) {
  area('woodFloor', [
    [-750, -350],
    [4900, -350],
    [4900, 3300],
    [-750, 3300],
  ]);
  path('wall', [
    [4900, -425],
    [-825, -425],
    [-825, 3300],
  ]);
  path('window', [
    [1100, -425],
    [2900, -425],
  ]);
  object('person', 3150, 1310, 160);
  object('person', 2350, 2950, 180, '#79b97e');
  object('person', -400, 900, -90, '#2f6577');
  object('controlDesk', 2330, 1310, 0);
  object('officeChair', 3900, 1330, 75);
}

function buildTerrain({ area, path }: SceneryBuilder) {
  area('rock', [
    [-40, 1150],
    [420, 1080],
    [640, 1230],
    [900, 1130],
    [1260, 1160],
    [1700, 1080],
    [1750, 1420],
    [1250, 1420],
    [820, 1500],
    [540, 1440],
    [-40, 1560],
  ]);
  area('rock', [
    [250, 180],
    [700, 330],
    [1100, 420],
    [1040, 540],
    [760, 600],
    [480, 860],
    [330, 760],
    [160, 460],
  ]);
  area('rock', [
    [-40, 1980],
    [380, 1900],
    [700, 2060],
    [1150, 2150],
    [1130, 2300],
    [600, 2250],
    [-40, 2330],
  ]);
  area('rock', [
    [3300, 2070],
    [3700, 2010],
    [4240, 2060],
    [4240, 2230],
    [3650, 2200],
  ]);
  path(
    'river',
    [
      [-60, 1330],
      [380, 1300],
      [760, 1340],
      [1180, 1270],
      [1760, 1300],
    ],
    150
  );
  area('forest', [
    [-40, -40],
    [560, -40],
    [640, 120],
    [470, 240],
    [260, 330],
    [170, 560],
    [-40, 640],
  ]);
  area('forest', [
    [-40, 760],
    [200, 700],
    [420, 930],
    [330, 1110],
    [120, 1140],
    [-40, 1100],
  ]);
  area('forest', [
    [830, 900],
    [1000, 760],
    [1380, 800],
    [1500, 940],
    [1330, 1090],
    [1010, 1080],
    [830, 1010],
  ]);
  area('forest', [
    [840, 1540],
    [1180, 1470],
    [1560, 1520],
    [1480, 1650],
    [1080, 1690],
    [880, 1640],
  ]);
  area('forest', [
    [-40, 1600],
    [260, 1540],
    [470, 1640],
    [520, 1800],
    [300, 1880],
    [-40, 1940],
  ]);
  area('forest', [
    [-40, 2380],
    [500, 2310],
    [900, 2360],
    [1150, 2420],
    [1350, 2660],
    [-40, 2660],
  ]);
  area('forest', [
    [1200, -40],
    [1880, -40],
    [1820, 100],
    [1480, 160],
    [1230, 90],
  ]);
  area('forest', [
    [3640, 2290],
    [3960, 2230],
    [4240, 2280],
    [4240, 2660],
    [3480, 2660],
  ]);
  area('field', [
    [2180, 1650],
    [2980, 1650],
    [2980, 1712],
    [2180, 1712],
  ]);
}

function buildStation({ area, path, object }: SceneryBuilder) {
  path('road', [
    [1130, -40],
    [1160, 200],
    [1330, 330],
    [1800, 300],
    [2500, 260],
    [3150, 300],
    [3600, 220],
    [4240, 260],
  ]);
  path(
    'road',
    [
      [2320, 270],
      [2260, 130],
      [2340, -40],
    ],
    55
  );
  area('asphalt', [
    [2060, 330],
    [2820, 330],
    [2820, 470],
    [2060, 470],
  ]);
  path(
    'platform',
    [
      [1700, 536],
      [3080, 536],
    ],
    40
  );
  path(
    'platform',
    [
      [1500, 609],
      [3080, 609],
    ],
    22
  );
  object('station', 2440, 425);
  object('warehouse', 3450, 440, 0);
  object('house', 1980, 130, 8);
  object('villa', 2520, 110, -6);
  object('house', 2790, 130, 94);
  object('farmhouse', 3080, 120, 4);
  object('house', 3420, 100, -8, '#8b5a3c');
  object('villa', 3760, 70, 12);
  object('house', 1420, 480, 25);
  path('hedge', [
    [2660, 30],
    [2660, 210],
  ]);
  path('hedge', [
    [2900, 30],
    [2910, 200],
  ]);
  path('fence', [
    [3210, 20],
    [3210, 210],
    [3560, 190],
    [3560, 20],
  ]);
  object('parasol', 2420, 205, 0);
  object('parasol', 2640, 215, 0, '#b3202a');
  object('car', 2120, 365, 90);
  object('car', 2160, 365, 90, '#c9a227');
  object('car', 2200, 368, 90, '#d9d9d9');
  object('car', 2690, 368, 90, '#a8232c');
  object('van', 1600, 322, -4);
  object('bus', 2950, 268, 6);
  object('car', 3800, 210, 5, '#c9a227');
  for (const [x, y] of [
    [1720, 180],
    [2120, 160],
    [2230, 440],
    [2900, 420],
    [3260, 180],
    [3640, 330],
    [3950, 420],
    [4060, 130],
    [1530, 220],
  ]) {
    object('tree', x, y, x % 360);
  }
  for (const [x, y] of [
    [1860, 200],
    [2060, 60],
    [3340, 200],
    [3900, 330],
    [4100, 400],
    [3130, 215],
  ]) {
    object('bush', x, y, y % 180);
  }
}

function buildFreightYard({ area, path, object }: SceneryBuilder) {
  area('gravel', [
    [2020, 1880],
    [3300, 1880],
    [3360, 2060],
    [2900, 2160],
    [2150, 2130],
  ]);
  path('road', [
    [1430, 2660],
    [1560, 2400],
    [1900, 2310],
    [2500, 2330],
    [3000, 2270],
    [3330, 2330],
    [3440, 2660],
  ]);
  path(
    'road',
    [
      [2560, 2320],
      [2520, 2220],
      [2560, 2120],
    ],
    55
  );
  object('engineShed', 3330, 1965, 180);
  object('silo', 2780, 2150, 0);
  object('warehouse', 2310, 2175, 0, '#8b3a2a');
  object('farmhouse', 1750, 2170, -14);
  object('house', 2050, 2480, 6);
  object('villa', 2380, 2490, -4);
  object('house', 2740, 2470, 10);
  object('farmhouse', 3080, 2480, -5);
  path('hedge', [
    [2200, 2400],
    [2210, 2560],
  ]);
  path('hedge', [
    [2560, 2410],
    [2570, 2560],
  ]);
  object('truck', 2580, 2180, 95);
  object('truck', 2170, 2314, 2, '#2f6ea8');
  object('car', 1660, 2362, -24, '#c9a227');
  object('car', 2860, 2300, -8);
  for (const [x, y] of [
    [1900, 2450],
    [2190, 2380],
    [2600, 2560],
    [2900, 2400],
    [3260, 2420],
    [1560, 2240],
    [1640, 2500],
    [1980, 2230],
    [1420, 2060],
    [1700, 2010],
  ]) {
    object('tree', x, y, x % 360);
  }
  for (const [x, y] of [
    [1340, 2200],
    [1480, 2130],
    [1830, 2040],
    [2480, 2420],
    [1230, 2050],
  ]) {
    object('bush', x, y, y % 180);
  }
}

function buildRailway({ area, path, object }: SceneryBuilder) {
  path(
    'bridge',
    [
      [728, 1100],
      [721, 1186],
      [727, 1260],
      [754, 1380],
      [800, 1465],
    ],
    175
  );
  // Mountain on the right: both ends of the main line disappear in tunnels.
  area(
    'forest',
    [
      [4240, 480],
      [3780, 540],
      [3700, 620],
      [3700, 740],
      [3800, 830],
      [4240, 870],
    ],
    true
  );
  area(
    'forest',
    [
      [4240, 1600],
      [3830, 1640],
      [3760, 1710],
      [3770, 1840],
      [3860, 1910],
      [4240, 1960],
    ],
    true
  );
  object('tunnelPortal', 3680, 671, 180);
  object('tunnelPortal', 3740, 1762, 180);
  object('steamLoco', 2850, 640, 180);
  for (const x of [2630, 2478, 2326, 2174]) object('openWagon', x, 640, 180);
  object('dieselLoco', 2050, 1669, 0);
  for (const x of [2320, 2600]) object('coach', x, 1669, 0);
  object('coach', 1810, 1669, 0);
  for (const x of [2560, 2714]) object('tankWagon', x, 1855, 0);
  object('signal', 1660, 740, 0);
  object('streetLamp', 1420, 270, -90);
  object('streetLamp', 2080, 430, 90);
  object('streetLamp', 2830, 430, 90);
  object('streetLamp', 3400, 180, 90);
  object('streetLamp', 1950, 2370, -90);
  object('streetLamp', 2620, 2215, 90);
  object('streetLamp', 3150, 2370, -90);
  object('signal', 1500, 1770, 0);
}

/** Scenery of the example plan; coordinates match the board in `exampleLayout.ts`. */
export function createExampleScenery(): SceneryElement[] {
  const builder = createSceneryBuilder();
  buildRoom(builder);
  buildTerrain(builder);
  buildStation(builder);
  buildFreightYard(builder);
  buildRailway(builder);
  return builder.scenery;
}
