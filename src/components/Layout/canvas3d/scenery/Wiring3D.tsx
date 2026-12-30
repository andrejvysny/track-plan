import { memo, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LayoutWiring, WiringDeviceType } from '../../../../types/wiring';
import { CABLE_KINDS, WIRING_DEVICES } from '../../../../constants/wiring';
import { sweepProfile, type ProfileCorner } from '../../../../geometry/meshBuilders';
import { cableKind, wireRoute } from '../../../../utils/wiringAnalysis';
import { Instances } from '../Instances';
import { resampleRun } from '../worldTrack';
import { ModelBuilder } from './modelBuilder';
import type { Terrain } from './terrain';

const cableMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.6,
  side: THREE.DoubleSide,
});
const boardMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });

const CABLE_HALF_MM = 2.8;
const CABLE_LIFT_MM = 1;

function cableProfile(color: string): ProfileCorner[] {
  const tint = new THREE.Color(color);
  const h = CABLE_LIFT_MM;
  return [
    [-CABLE_HALF_MM, h],
    [-CABLE_HALF_MM * 0.6, h + 3, tint],
    [CABLE_HALF_MM * 0.6, h + 3, tint],
    [CABLE_HALF_MM, h, tint],
  ];
}

const boardModels = new Map<WiringDeviceType, THREE.BufferGeometry | undefined>();

/** Circuit board with terminal strips, a housing for supplies and a sloped desk for panels. */
function boardModel(deviceType: WiringDeviceType) {
  if (boardModels.has(deviceType)) return boardModels.get(deviceType);
  const { color, role } = WIRING_DEVICES[deviceType];
  const b = new ModelBuilder();
  if (role === 'source' || deviceType === 'commandStation') {
    b.box([0, 0, 0], [68, 30, 42], '#2a2f36').box([0, 30, 0], [60, 1.5, 34], color);
    if (deviceType === 'commandStation') {
      b.box([-10, 31.5, -4], [30, 1, 18], '#8fd0f2').column([20, 31.5, 0], 7, 7, '#d6dade');
    }
  } else if (deviceType === 'controlPanel') {
    b.box([0, 0, 0], [90, 14, 56], '#3b4552').box([0, 14, 0], [84, 1, 50], '#e4e7ea');
    for (let i = 0; i < 12; i++) {
      const tint = ['#e0342b', '#2faa55', '#f0b429'][i % 3];
      b.column([((i % 6) - 2.5) * 13, 15, i < 6 ? -11 : 11], 3.4, 4, tint, { sides: 10 });
    }
  } else {
    b.box([0, 3, 0], [68, 1.8, 42], color).box([0, 4.8, 0], [16, 3, 16], '#17191c');
    for (const side of [-1, 1]) {
      b.box([0, 4.8, side * 16.5], [56, 8, 7], '#2f9e63');
      for (const x of [-1, 1]) b.column([x * 30, 0, side * 17], 1.6, 3, '#c9cdd1', { sides: 6 });
    }
  }
  const geometry = b.build().solid;
  boardModels.set(deviceType, geometry);
  return geometry;
}

/** Boards and cables as they would lie on the layout, coloured by cable kind. */
export const Wiring3D = memo(function Wiring3D({
  wiring,
  terrain,
}: {
  wiring: LayoutWiring;
  terrain: Terrain;
}) {
  const cables = useMemo(() => {
    const byId = new Map(wiring.devices.map((device) => [device.id, device]));
    const parts = wiring.wires.flatMap((wire) => {
      const route = wireRoute(wire, byId).map((p) => new THREE.Vector3(p.x, 0, p.y));
      const points = resampleRun(route, 20);
      points.forEach((p) => p.setY(terrain.heightAt(p.x, p.z)));
      const profile = cableProfile(CABLE_KINDS[cableKind(wire, wiring)].color);
      return points.length > 1 ? [sweepProfile(points, profile)] : [];
    });
    if (parts.length === 0) return null;
    const merged = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    return merged;
  }, [wiring, terrain]);
  useEffect(() => () => cables?.dispose(), [cables]);

  const boards = useMemo(() => {
    const byType = new Map<WiringDeviceType, THREE.Matrix4[]>();
    for (const { deviceType, x, y } of wiring.devices) {
      // Loads are part of the building, signal or track they belong to.
      if (WIRING_DEVICES[deviceType].role === 'load') continue;
      const matrix = new THREE.Matrix4().makeTranslation(x, terrain.heightAt(x, y), y);
      byType.set(deviceType, [...(byType.get(deviceType) ?? []), matrix]);
    }
    return [...byType];
  }, [wiring.devices, terrain]);

  return (
    <group>
      {cables && <mesh geometry={cables} material={cableMaterial} raycast={() => null} />}
      {boards.map(([deviceType, matrices]) => {
        const geometry = boardModel(deviceType);
        if (!geometry) return null;
        return (
          <Instances
            key={deviceType}
            geometry={geometry}
            material={boardMaterial}
            matrices={matrices}
          />
        );
      })}
    </group>
  );
});
