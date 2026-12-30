import { Suspense, useMemo, useCallback, useRef, useEffect, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, GizmoHelper, GizmoViewport } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type { LayoutState, PlacedItem } from '../../types/layout';
import type { TrackSystemDefinition, TrackComponentDefinition } from '../../types/trackSystem';
import { TrackScene } from './canvas3d/TrackScene';
import { TrackLabels } from './canvas3d/TrackLabels';
import { LayoutScene } from './canvas3d/LayoutScene';
import { ElevationPanel } from './canvas3d/ElevationPanel';
import { isRoomElement } from '../../utils/sceneryUtils';
import { computeSceneBounds, type SceneBounds3D } from './canvas3d/sceneBounds';

export interface Canvas3DCameraState {
  position: [number, number, number];
  target: [number, number, number];
}

interface Canvas3DProps {
  layout: LayoutState | null;
  trackSystem: TrackSystemDefinition | null;
  projectId?: string | null;
  selectedItemIds?: Set<string>;
  onSelectionChange?: (ids: string[]) => void;
  onUpdateElevation?: (itemId: string, connectorElevationsMm: Record<string, number>) => void;
  cameraState?: Canvas3DCameraState | null;
  onCameraStateChange?: (state: Canvas3DCameraState) => void;
  /** Shows cables and boards until the user switches them off */
  wiringActive?: boolean;
}

interface PerfStats {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
}

function createFitCameraState(bounds: SceneBounds3D): Canvas3DCameraState {
  const orbitRadius = Math.max(bounds.sizeXZ * 0.8, 600);
  const targetY = Math.max(bounds.cy * 0.35, 0);
  const cameraY = bounds.maxY + orbitRadius * 0.7;
  return {
    target: [bounds.cx, targetY, bounds.cz],
    position: [bounds.cx + orbitRadius * 0.7, cameraY, bounds.cz + orbitRadius * 0.7],
  };
}

function CameraClipping({ bounds }: { bounds: SceneBounds3D }) {
  const camera = useThree((state) => state.camera as THREE.PerspectiveCamera);

  useEffect(() => {
    const near = Math.min(Math.max(bounds.sizeXZ * 0.003, 4), 12);
    const heightSpan = Math.max(bounds.maxY - bounds.minY, 200);
    const far = Math.max(bounds.sizeXZ * 8 + heightSpan * 4, 6000);
    camera.near = near;
    camera.far = far;
    camera.updateProjectionMatrix();
  }, [bounds, camera]);

  return null;
}

function PerformanceSampler({ onUpdate }: { onUpdate: (stats: PerfStats) => void }) {
  const gl = useThree((state) => state.gl);
  const accumulatorRef = useRef({
    seconds: 0,
    frames: 0,
    frameMsSum: 0,
  });

  useEffect(() => {
    // The gizmo renders in a second pass; without this the counters would only cover that pass.
    gl.info.autoReset = false;
    return () => {
      gl.info.autoReset = true;
    };
  }, [gl]);

  useFrame((_state, delta) => {
    const { calls, triangles } = gl.info.render;
    gl.info.reset();
    const accumulator = accumulatorRef.current;
    accumulator.seconds += delta;
    accumulator.frames += 1;
    accumulator.frameMsSum += delta * 1000;

    if (accumulator.seconds < 0.5) {
      return;
    }

    const frameCount = Math.max(accumulator.frames, 1);
    onUpdate({
      fps: frameCount / accumulator.seconds,
      frameMs: accumulator.frameMsSum / frameCount,
      drawCalls: calls,
      triangles,
    });

    accumulator.seconds = 0;
    accumulator.frames = 0;
    accumulator.frameMsSum = 0;
  });

  return null;
}

interface CameraControllerProps {
  bounds: SceneBounds3D;
  projectId?: string | null;
  cameraState?: Canvas3DCameraState | null;
  fitVersion: number;
  onCameraStateChange?: (state: Canvas3DCameraState) => void;
  onInteractionChange?: (isInteracting: boolean) => void;
}

function CameraController({
  bounds,
  projectId,
  cameraState,
  fitVersion,
  onCameraStateChange,
  onInteractionChange,
}: CameraControllerProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const hasInitialized = useRef(false);
  const previousProjectId = useRef<string | null | undefined>(undefined);
  const lastFitVersion = useRef(fitVersion);

  const emitCameraState = useCallback(() => {
    if (!onCameraStateChange) {
      return;
    }
    const controls = controlsRef.current;
    if (!controls) {
      return;
    }
    onCameraStateChange({
      position: [
        controls.object.position.x,
        controls.object.position.y,
        controls.object.position.z,
      ],
      target: [controls.target.x, controls.target.y, controls.target.z],
    });
  }, [onCameraStateChange]);

  const applyCameraState = useCallback(
    (nextState: Canvas3DCameraState) => {
      const controls = controlsRef.current;
      if (!controls) {
        return;
      }
      controls.target.set(...nextState.target);
      controls.object.position.set(...nextState.position);
      controls.update();
      emitCameraState();
    },
    [emitCameraState]
  );

  const fitCamera = useCallback(() => {
    applyCameraState(createFitCameraState(bounds));
  }, [applyCameraState, bounds]);

  useEffect(() => {
    if (!controlsRef.current) {
      return;
    }

    if (!hasInitialized.current) {
      hasInitialized.current = true;
      previousProjectId.current = projectId;
      if (cameraState) {
        applyCameraState(cameraState);
      } else {
        fitCamera();
      }
      return;
    }

    if (previousProjectId.current !== projectId) {
      previousProjectId.current = projectId;
      fitCamera();
    }
  }, [applyCameraState, cameraState, fitCamera, projectId]);

  useEffect(() => {
    if (fitVersion === lastFitVersion.current) {
      return;
    }
    lastFitVersion.current = fitVersion;
    fitCamera();
  }, [fitCamera, fitVersion]);

  const maxDistance = Math.max(bounds.sizeXZ * 7.5, 4000);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      screenSpacePanning={false}
      dampingFactor={0.1}
      minDistance={70}
      maxDistance={maxDistance}
      maxPolarAngle={Math.PI / 2 - 0.02}
      onStart={() => onInteractionChange?.(true)}
      onEnd={() => {
        onInteractionChange?.(false);
        emitCameraState();
      }}
    />
  );
}

interface ViewToggleProps {
  label: string;
  active: boolean;
  onChange: (active: boolean) => void;
}

function ViewToggle({ label, active, onChange }: ViewToggleProps) {
  return (
    <button
      onClick={() => onChange(!active)}
      aria-pressed={active}
      className={`rounded px-2 py-1 text-xs ${
        active ? 'bg-sky-600 text-white' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
      }`}
    >
      {label}
    </button>
  );
}

export default function Canvas3D({
  layout,
  trackSystem,
  projectId,
  selectedItemIds,
  onSelectionChange,
  onUpdateElevation,
  cameraState,
  onCameraStateChange,
  wiringActive = false,
}: Canvas3DProps) {
  const [showLabels, setShowLabels] = useState(false);
  const [showEndpoints, setShowEndpoints] = useState(false);
  const [night, setNight] = useState(false);
  const [showRoom, setShowRoom] = useState(true);
  const [wiringChoice, setWiringChoice] = useState<boolean | null>(null);
  const showWiring = wiringChoice ?? wiringActive;
  const [fitVersion, setFitVersion] = useState(0);
  const [isInteracting, setIsInteracting] = useState(false);
  const [perfStats, setPerfStats] = useState<PerfStats | null>(null);

  const maxDpr = useMemo(() => {
    if (typeof window === 'undefined') {
      return 1;
    }
    return Math.min(window.devicePixelRatio || 1, 2);
  }, []);
  const currentDpr = isInteracting ? Math.min(maxDpr, 1.25) : maxDpr;

  const handlePointerMissed = useCallback(
    (event: unknown) => {
      const pointerEvent = event as { button?: number; delta?: number };
      if (pointerEvent.button !== undefined && pointerEvent.button !== 0) {
        return;
      }
      if ((pointerEvent.delta ?? 0) > 5) {
        return;
      }
      onSelectionChange?.([]);
    },
    [onSelectionChange]
  );

  const handleItemClick = useCallback(
    (itemId: string) => {
      onSelectionChange?.([itemId]);
    },
    [onSelectionChange]
  );

  const componentMap = useMemo(() => {
    if (!trackSystem) return new Map<string, TrackComponentDefinition>();
    const map = new Map<string, TrackComponentDefinition>();
    for (const comp of trackSystem.components) {
      map.set(comp.id, comp);
    }
    return map;
  }, [trackSystem]);

  const sceneBounds = useMemo(
    () => computeSceneBounds(layout, componentMap),
    [layout, componentMap]
  );

  const hasRoom = useMemo(() => layout?.scenery?.some(isRoomElement) ?? false, [layout?.scenery]);

  const selectedItem: PlacedItem | null = useMemo(() => {
    if (!layout || !selectedItemIds || selectedItemIds.size !== 1) return null;
    const id = selectedItemIds.values().next().value as string;
    return layout.placedItems.find((item) => item.id === id) ?? null;
  }, [layout, selectedItemIds]);

  const selectedDef = selectedItem ? (componentMap.get(selectedItem.componentId) ?? null) : null;

  const initialCameraState = useMemo(() => createFitCameraState(sceneBounds), [sceneBounds]);

  return (
    <div className="relative flex-1 h-full">
      <Canvas
        frameloop="demand"
        dpr={currentDpr}
        camera={{ fov: 50, near: 5, far: 30000, position: initialCameraState.position }}
        shadows="percentage"
        gl={{ toneMapping: THREE.NeutralToneMapping }}
        onPointerMissed={handlePointerMissed}
      >
        <Suspense fallback={null}>
          <CameraClipping bounds={sceneBounds} />
          <CameraController
            bounds={sceneBounds}
            projectId={projectId}
            cameraState={cameraState}
            fitVersion={fitVersion}
            onCameraStateChange={onCameraStateChange}
            onInteractionChange={setIsInteracting}
          />
          {layout && trackSystem && (
            <>
              <LayoutScene
                layout={layout}
                componentMap={componentMap}
                bounds={sceneBounds}
                night={night}
                showRoom={showRoom}
                showWiring={showWiring}
              />
              <TrackScene
                layout={layout}
                trackSystem={trackSystem}
                selectedItemIds={selectedItemIds}
                onItemClick={handleItemClick}
                showEndpoints={showEndpoints}
              />
              {showLabels && (
                <TrackLabels
                  items={layout.placedItems}
                  componentMap={componentMap}
                  selectedItemIds={selectedItemIds}
                />
              )}
            </>
          )}
          <GizmoHelper alignment="bottom-right" margin={[80, 80]}>
            <GizmoViewport axisColors={['#ef4444', '#22c55e', '#3b82f6']} labelColor="white" />
          </GizmoHelper>
          {import.meta.env.DEV && <PerformanceSampler onUpdate={setPerfStats} />}
        </Suspense>
      </Canvas>

      <div className="absolute top-3 left-3 flex items-center gap-2">
        <ViewToggle label="Labels" active={showLabels} onChange={setShowLabels} />
        <ViewToggle label="Endpoints" active={showEndpoints} onChange={setShowEndpoints} />
        <ViewToggle label="Night" active={night} onChange={setNight} />
        {layout?.wiring && layout.wiring.devices.length > 0 && (
          <ViewToggle label="Wiring" active={showWiring} onChange={setWiringChoice} />
        )}
        {hasRoom && <ViewToggle label="Room" active={showRoom} onChange={setShowRoom} />}
        <button
          onClick={() => setFitVersion((value) => value + 1)}
          className="rounded bg-slate-800/80 px-2 py-1 text-xs text-slate-300 hover:bg-slate-700"
        >
          Fit
        </button>
      </div>

      {import.meta.env.DEV && perfStats && (
        <div className="pointer-events-none absolute top-3 right-3 rounded bg-slate-950/85 px-2 py-1 text-[10px] text-slate-200">
          <div>FPS {perfStats.fps.toFixed(0)}</div>
          <div>Frame {perfStats.frameMs.toFixed(1)}ms</div>
          <div>Calls {perfStats.drawCalls}</div>
          <div>Tri {Math.round(perfStats.triangles / 1000)}k</div>
        </div>
      )}

      {selectedItem && selectedDef && onUpdateElevation && (
        <ElevationPanel
          item={selectedItem}
          componentDef={selectedDef}
          onUpdateElevation={onUpdateElevation}
        />
      )}
    </div>
  );
}
