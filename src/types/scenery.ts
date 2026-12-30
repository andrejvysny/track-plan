import type { Vec2 } from './trackSystem';

/** Outline vertex; `radiusMm` rounds that corner when the outline is drawn. */
export interface OutlinePoint extends Vec2 {
  radiusMm?: number;
}

export type AreaMaterial =
  | 'forest'
  | 'rock'
  | 'grass'
  | 'field'
  | 'water'
  | 'gravel'
  | 'asphalt'
  | 'woodFloor';

export type PathMaterial =
  | 'road'
  | 'footpath'
  | 'river'
  | 'platform'
  | 'bridge'
  | 'fence'
  | 'hedge'
  | 'wall'
  | 'window';

export type SceneryObjectType =
  | 'tree'
  | 'conifer'
  | 'bush'
  | 'boulder'
  | 'house'
  | 'villa'
  | 'farmhouse'
  | 'station'
  | 'warehouse'
  | 'engineShed'
  | 'silo'
  | 'parasol'
  | 'streetLamp'
  | 'tunnelPortal'
  | 'bufferStop'
  | 'signal'
  | 'car'
  | 'van'
  | 'truck'
  | 'bus'
  | 'steamLoco'
  | 'dieselLoco'
  | 'coach'
  | 'openWagon'
  | 'tankWagon'
  | 'person'
  | 'officeChair'
  | 'controlDesk';

/** Closed terrain (or floor) region, in mm. */
export interface SceneryArea {
  id: string;
  kind: 'area';
  material: AreaMaterial;
  points: Vec2[];
  /** Draw a smooth curve through the points instead of straight edges */
  smooth: boolean;
  /** Drawn above the tracks, so they disappear underneath (tunnels) */
  coversTracks?: boolean;
}

/** Strip of constant width following a polyline, in mm. */
export interface SceneryPath {
  id: string;
  kind: 'path';
  material: PathMaterial;
  points: Vec2[];
  smooth: boolean;
  widthMm: number;
}

export interface SceneryObject {
  id: string;
  kind: 'object';
  objectType: SceneryObjectType;
  /** Center in mm */
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
  color?: string;
}

export type SceneryElement = SceneryArea | SceneryPath | SceneryObject;

/** Active palette entry: what the next canvas click/drag creates. */
export type SceneryTool =
  | { kind: 'area'; material: AreaMaterial }
  | { kind: 'path'; material: PathMaterial }
  | { kind: 'object'; objectType: SceneryObjectType };
