import { memo, useLayoutEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface InstancesProps {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrices: THREE.Matrix4[];
  /** Optional tint per instance, multiplied with the vertex colours */
  colors?: THREE.Color[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}

const ignorePointer = () => null;

/** Static instanced mesh. Never blocks clicks, so tracks behind scenery stay selectable. */
export const Instances = memo(function Instances({
  geometry,
  material,
  matrices,
  colors,
  castShadow = true,
  receiveShadow = true,
}: InstancesProps) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    colors?.forEach((color, i) => mesh.setColorAt(i, color));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    invalidate();
  }, [matrices, colors, invalidate, geometry, material]);

  if (matrices.length === 0) return null;
  return (
    <instancedMesh
      key={matrices.length}
      ref={ref}
      args={[geometry, material, matrices.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      raycast={ignorePointer}
    />
  );
});
