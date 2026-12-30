import type { AreaMaterial, PathMaterial, SceneryObjectType } from '../types/scenery';

export interface AreaDefinition {
  label: string;
  swatch: string;
  smooth: boolean;
  /** Room surfaces sit below the boards; everything else is clipped onto them */
  isRoom?: boolean;
}

export interface PathDefinition {
  label: string;
  swatch: string;
  smooth: boolean;
  widthMm: number;
  isRoom?: boolean;
}

export type ObjectCategory =
  | 'Nature'
  | 'Buildings'
  | 'Railway'
  | 'Rolling stock'
  | 'Vehicles'
  | 'Room';

export interface ObjectDefinition {
  label: string;
  category: ObjectCategory;
  /** Unscaled footprint in mm (H0 for scenery, 1:1 for people and furniture) */
  widthMm: number;
  depthMm: number;
  /** Default tint; absent when the object cannot be recoloured */
  color?: string;
  /** Aligns with the nearest track when placed or dragged */
  snapsToTrack?: boolean;
}

export const AREA_DEFINITIONS: Record<AreaMaterial, AreaDefinition> = {
  forest: { label: 'Forest', swatch: '#3f6130', smooth: true },
  rock: { label: 'Rocks', swatch: '#c9cac8', smooth: true },
  grass: { label: 'Grass', swatch: '#9db67c', smooth: true },
  field: { label: 'Crop field', swatch: '#6f8a4a', smooth: false },
  water: { label: 'Lake', swatch: '#9fcbd8', smooth: true },
  gravel: { label: 'Gravel', swatch: '#a39a8c', smooth: true },
  asphalt: { label: 'Paved yard', swatch: '#a3a3a3', smooth: false },
  woodFloor: { label: 'Wood floor', swatch: '#a99584', smooth: false, isRoom: true },
};

export const PATH_DEFINITIONS: Record<PathMaterial, PathDefinition> = {
  road: { label: 'Road', swatch: '#a3a3a3', smooth: true, widthMm: 70 },
  footpath: { label: 'Footpath', swatch: '#b9ad93', smooth: true, widthMm: 18 },
  river: { label: 'River', swatch: '#9fcbd8', smooth: true, widthMm: 90 },
  platform: { label: 'Platform', swatch: '#bdbdbd', smooth: true, widthMm: 45 },
  bridge: { label: 'Bridge deck', swatch: '#82807a', smooth: true, widthMm: 70 },
  fence: { label: 'Fence', swatch: '#5b4a36', smooth: false, widthMm: 3 },
  hedge: { label: 'Hedge', swatch: '#4d7238', smooth: true, widthMm: 14 },
  wall: { label: 'Room wall', swatch: '#3a3a3a', smooth: false, widthMm: 150, isRoom: true },
  window: { label: 'Window', swatch: '#e5e9ec', smooth: false, widthMm: 150, isRoom: true },
};

const RED_ROOF = '#b3202a';
const GREY_ROOF = '#8d8587';

export const OBJECT_DEFINITIONS: Record<SceneryObjectType, ObjectDefinition> = {
  tree: { label: 'Tree', category: 'Nature', widthMm: 70, depthMm: 70, color: '#4d7238' },
  conifer: { label: 'Conifer', category: 'Nature', widthMm: 56, depthMm: 56, color: '#35562f' },
  bush: { label: 'Bush', category: 'Nature', widthMm: 34, depthMm: 28, color: '#6c953f' },
  boulder: { label: 'Boulder', category: 'Nature', widthMm: 60, depthMm: 46 },
  house: { label: 'House', category: 'Buildings', widthMm: 130, depthMm: 100, color: RED_ROOF },
  villa: { label: 'Villa', category: 'Buildings', widthMm: 140, depthMm: 125, color: RED_ROOF },
  farmhouse: {
    label: 'Farmhouse',
    category: 'Buildings',
    widthMm: 190,
    depthMm: 130,
    color: GREY_ROOF,
  },
  station: { label: 'Station', category: 'Buildings', widthMm: 330, depthMm: 120, color: RED_ROOF },
  warehouse: {
    label: 'Warehouse',
    category: 'Buildings',
    widthMm: 300,
    depthMm: 150,
    color: GREY_ROOF,
  },
  silo: { label: 'Silos', category: 'Buildings', widthMm: 150, depthMm: 80 },
  parasol: { label: 'Parasol', category: 'Buildings', widthMm: 28, depthMm: 28, color: '#e08a2c' },
  streetLamp: { label: 'Street lamp', category: 'Buildings', widthMm: 30, depthMm: 10 },
  engineShed: {
    label: 'Engine shed',
    category: 'Railway',
    widthMm: 260,
    depthMm: 140,
    color: RED_ROOF,
  },
  tunnelPortal: {
    label: 'Tunnel portal',
    category: 'Railway',
    widthMm: 24,
    depthMm: 130,
    snapsToTrack: true,
  },
  bufferStop: {
    label: 'Buffer stop',
    category: 'Railway',
    widthMm: 14,
    depthMm: 34,
    snapsToTrack: true,
  },
  signal: { label: 'Signal', category: 'Railway', widthMm: 26, depthMm: 10 },
  steamLoco: {
    label: 'Steam loco',
    category: 'Rolling stock',
    widthMm: 250,
    depthMm: 34,
    snapsToTrack: true,
  },
  dieselLoco: {
    label: 'Diesel loco',
    category: 'Rolling stock',
    widthMm: 200,
    depthMm: 34,
    color: '#a8232c',
    snapsToTrack: true,
  },
  coach: {
    label: 'Coach',
    category: 'Rolling stock',
    widthMm: 270,
    depthMm: 33,
    color: '#9a9ea3',
    snapsToTrack: true,
  },
  openWagon: {
    label: 'Coal wagon',
    category: 'Rolling stock',
    widthMm: 140,
    depthMm: 32,
    snapsToTrack: true,
  },
  tankWagon: {
    label: 'Tank wagon',
    category: 'Rolling stock',
    widthMm: 150,
    depthMm: 32,
    color: '#cfd2d4',
    snapsToTrack: true,
  },
  car: { label: 'Car', category: 'Vehicles', widthMm: 50, depthMm: 21, color: '#2f6ea8' },
  van: { label: 'Van', category: 'Vehicles', widthMm: 62, depthMm: 24, color: '#e8e8e6' },
  truck: { label: 'Truck', category: 'Vehicles', widthMm: 110, depthMm: 29, color: '#d98a24' },
  bus: { label: 'Bus', category: 'Vehicles', widthMm: 138, depthMm: 29, color: '#d8b52c' },
  person: { label: 'Person (1:1)', category: 'Room', widthMm: 520, depthMm: 420, color: '#7f99a3' },
  officeChair: { label: 'Office chair', category: 'Room', widthMm: 620, depthMm: 600 },
  controlDesk: { label: 'Control desk', category: 'Room', widthMm: 760, depthMm: 360 },
};

export const OBJECT_CATEGORIES: ObjectCategory[] = [
  'Nature',
  'Buildings',
  'Railway',
  'Rolling stock',
  'Vehicles',
  'Room',
];

/** Rolling stock snaps onto a track centerline within this distance */
export const TRACK_SNAP_DISTANCE_MM = 45;
/** Freehand strokes add a point after this much travel, then get simplified */
export const FREEHAND_STEP_MM = 20;
export const FREEHAND_TOLERANCE_MM = 9;
