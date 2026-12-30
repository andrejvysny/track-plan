import type { ChangeEventHandler } from 'react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TrackComponentDefinition, TrackComponentType } from './types/trackSystem';
import type { Canvas3DCameraState } from './components/Layout/Canvas3D';
import { pikoA_H0 } from './data/pikoA_H0';
import { Canvas, type CanvasHandle } from './components/Layout/Canvas';
import { ComponentsSidebar, type SidebarTab } from './components/Layout/ComponentsSidebar';
import { ProjectsSidebar } from './components/Layout/ProjectsSidebar';
import { WiringPanel } from './components/Layout/WiringPanel';
import { TopToolbar } from './components/Layout/TopToolbar';
import { TrackUsageCounter } from './components/Layout/TrackUsageCounter';
import { useProjectsState } from './state/projectsState';
import { buildLayoutSvgString } from './export/exportSvg';
import type { EndpointRef } from './types/trackSystem';
import type { DrawingTool } from './types/layout';
import type { SceneryTool } from './types/scenery';
import type { WiringSelection, WiringTool } from './types/wiring';
import { ROTATION_STEP_DEG } from './constants/layout';
import { isTypingTarget } from './utils/keyboard';
import { generateId } from './utils/idGenerator';
import { TRACK_COMPONENT_TYPES } from './constants/trackUsage';
import type { TrackUsageComponentCount, TrackUsageSummary } from './types/trackUsage';
import { connectionMatchesEndpoints } from './utils/connectionUtils';
import { buildProjectExport, parseProjectImport } from './utils/projectSerialization';
import { buildCableListCsv } from './utils/wiringAnalysis';
import { propagateConnectorElevations } from './utils/elevationUtils';

const Canvas3D = lazy(() => import('./components/Layout/Canvas3D'));

function App() {
  const {
    projectsState,
    activeProject,
    setActiveProjectId,
    createProject,
    renameProject,
    deleteProject,
    updateActiveProjectLayout,
    reloadFromLocalStorage,
    undo,
    redo,
    canUndo,
    canRedo,
    addImportedProject,
  } = useProjectsState();

  const activeLayout = activeProject?.layout ?? null;
  const canvasRef = useRef<CanvasHandle | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
  const [selectedEndpoints, setSelectedEndpoints] = useState<EndpointRef[]>([]);
  const [debugMode, setDebugMode] = useState(false);
  const [showColors, setShowColors] = useState(true);
  const [drawingTool, setDrawingTool] = useState<DrawingTool | null>(null);
  const [illustrated, setIllustrated] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('tracks');
  const [sceneryTool, setSceneryTool] = useState<SceneryTool | null>(null);
  const [wiringTool, setWiringTool] = useState<WiringTool | null>(null);
  const [wiringSelection, setWiringSelection] = useState<WiringSelection | null>(null);
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [cameraByProjectId, setCameraByProjectId] = useState<Record<string, Canvas3DCameraState>>(
    {}
  );

  // Stable handler: an inline arrow here makes the canvas' selection effect re-run every
  // render, which feeds back into setState and trips React's max-update-depth guard.
  const handleSelectionChange = useCallback(
    (ids: string[]) => setSelectedItemIds(new Set(ids)),
    []
  );

  // Scenery, which wiring attaches to, only shows in the plan, so the two switches move together.
  const handleSidebarTabChange = (tab: SidebarTab) => {
    setSidebarTab(tab);
    setSceneryTool(null);
    setWiringTool(null);
    setWiringSelection(null);
    setSelectedItemIds(new Set());
    setSelectedEndpoints([]);
    if (tab !== 'tracks') setIllustrated(true);
  };

  const handleToggleIllustrated = () => {
    if (illustrated) handleSidebarTabChange('tracks');
    setIllustrated(!illustrated);
  };

  const handleSceneryToolChange = (tool: SceneryTool | null) => {
    setSceneryTool(tool);
    if (tool) {
      setDrawingTool(null);
      setViewMode('2d');
    }
  };

  const handleDrawingToolChange = (tool: DrawingTool | null) => {
    setDrawingTool(tool);
    if (tool) {
      setSceneryTool(null);
      setWiringTool(null);
    }
  };

  const handleWiringToolChange = (tool: WiringTool | null) => {
    setWiringTool(tool);
    if (tool) {
      setDrawingTool(null);
      setViewMode('2d');
    }
  };

  const handleSceneryToolDone = useCallback(() => setSceneryTool(null), []);
  const handleWiringToolDone = useCallback(() => setWiringTool(null), []);

  const handleCreateExample = async () => {
    const { createExampleLayout } = await import('./data/exampleLayout');
    addImportedProject({ name: 'Example plan', layout: createExampleLayout() });
    setViewMode('2d');
    setIllustrated(true);
    requestAnimationFrame(() => canvasRef.current?.fitView());
  };

  const activeTrackSystem = useMemo(() => {
    const system =
      activeLayout?.trackSystems.find((system) => system.id === activeLayout.activeTrackSystemId) ??
      null;
    // Always use the fresh definition for Piko A H0 to ensure we have the latest metadata (colors, etc)
    if (system?.id === pikoA_H0.id) {
      return pikoA_H0;
    }
    return system;
  }, [activeLayout]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;

      const isMod = event.ctrlKey || event.metaKey;
      const isShift = event.shiftKey;

      if (isMod && !isShift && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (canUndo) undo();
      }

      if (
        (isMod && isShift && event.key.toLowerCase() === 'z') ||
        (isMod && event.key.toLowerCase() === 'y')
      ) {
        event.preventDefault();
        if (canRedo) redo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canUndo, canRedo, undo, redo]);

  const trackUsageSummary = useMemo<TrackUsageSummary>(() => {
    const countsByType = TRACK_COMPONENT_TYPES.reduce<Record<TrackComponentType, number>>(
      (acc, type) => {
        acc[type] = 0;
        return acc;
      },
      {} as Record<TrackComponentType, number>
    );

    if (!activeLayout || !activeTrackSystem) {
      return {
        totalCount: 0,
        countsByType,
        componentCounts: [],
      };
    }

    const componentCountMap = new Map<string, TrackUsageComponentCount>();

    activeTrackSystem.components.forEach((component) => {
      componentCountMap.set(component.id, {
        componentId: component.id,
        label: component.label,
        type: component.type,
        article: component.article,
        count: 0,
      });
    });

    activeLayout.placedItems.forEach((item) => {
      const existingEntry = componentCountMap.get(item.componentId);
      const type = existingEntry?.type ?? 'other';
      countsByType[type] += 1;

      if (existingEntry) {
        existingEntry.count += 1;
      } else {
        componentCountMap.set(item.componentId, {
          componentId: item.componentId,
          label: item.componentId,
          type,
          count: 1,
        });
      }
    });

    const componentCounts = Array.from(componentCountMap.values()).filter(
      (entry) => entry.count > 0
    );

    return {
      totalCount: activeLayout.placedItems.length,
      countsByType,
      componentCounts,
    };
  }, [activeLayout, activeTrackSystem]);

  const { totalCount: usageTotalCount, countsByType, componentCounts } = trackUsageSummary;

  const selectedItems = useMemo(
    () => activeLayout?.placedItems.filter((item) => selectedItemIds.has(item.id)) ?? [],
    [activeLayout, selectedItemIds]
  );
  const selectedItemsConnected = useMemo(() => {
    if (selectedItemIds.size === 0 || !activeLayout) return false;
    return Boolean(
      activeLayout.connections?.some((connection) =>
        connection.endpoints.some((endpoint) => selectedItemIds.has(endpoint.itemId))
      )
    );
  }, [activeLayout, selectedItemIds]);
  const isSelectionGrounded = selectedItems.some((item) => item.isGrounded);

  const handleRenameProject = (id: string) => {
    const project = projectsState.projects.find((candidate) => candidate.id === id);
    const currentName = project?.name ?? '';
    const newName = window.prompt('New project name', currentName)?.trim();
    if (newName) {
      renameProject(id, newName);
    }
  };

  const handleDeleteProject = (id: string) => {
    if (window.confirm('Delete this project?')) {
      deleteProject(id);
    }
  };

  const handleResetLayout = () => {
    if (!activeProject) {
      return;
    }

    updateActiveProjectLayout((layout) => ({
      ...layout,
      placedItems: [],
      connections: [],
      shapes: [],
      scenery: [],
      wiring: undefined,
    }));
  };

  const buildFileName = (name: string, extension: string) => {
    const safeBase = name
      .trim()
      .replace(/[^a-z0-9-_]+/gi, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');
    const fallback = safeBase.length > 0 ? safeBase : 'project';
    return `${fallback}.${extension}`;
  };

  const downloadBlob = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCableList = () => {
    if (!activeProject?.layout.wiring) return;
    // The byte order mark makes spreadsheets read the file as UTF-8.
    const csv = `\uFEFF${buildCableListCsv(activeProject.layout.wiring)}`;
    downloadBlob(
      new Blob([csv], { type: 'text/csv' }),
      buildFileName(`${activeProject.name} cables`, 'csv')
    );
  };

  const exportIllustrated = async (format: 'svg' | 'png') => {
    if (!activeProject || !activeLayout || !activeTrackSystem) return;
    try {
      const { buildIllustratedSvg, rasterizeSvg } = await import('./export/exportIllustrated');
      const plan = buildIllustratedSvg(activeLayout, activeTrackSystem, {
        wiring: sidebarTab === 'wiring',
      });
      if (!plan) {
        window.alert('The plan is empty. Nothing to export yet.');
        return;
      }
      const blob =
        format === 'svg'
          ? new Blob([plan.svg], { type: 'image/svg+xml' })
          : await rasterizeSvg(plan.svg, plan.width, plan.height);
      downloadBlob(blob, buildFileName(activeProject.name, format));
    } catch (error) {
      console.error('Failed to export the illustrated plan', error);
      window.alert('Export failed. Please check the console for details.');
    }
  };

  const handleExportSvg = () => {
    if (illustrated) {
      void exportIllustrated('svg');
      return;
    }
    if (!activeProject || !activeLayout || !activeTrackSystem) {
      console.warn('Nothing to export yet');
      return;
    }

    // Prepare track usage data for SVG export
    const trackUsageData = componentCounts.map((entry) => ({
      componentId: entry.componentId,
      label: entry.label,
      count: entry.count,
    }));

    const svg = buildLayoutSvgString(activeLayout, activeTrackSystem, {
      trackUsage: trackUsageData,
    });

    // Wrap SVG in HTML document for proper sizing
    const htmlWrapper = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${activeProject.name ?? 'Layout'} - Track Plan</title>
  <style>
    body {
      margin: 0;
      padding: 20px;
      background: white;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      min-height: 100vh;
    }
    svg {
      display: block;
      max-width: 100%;
      height: auto;
    }
  </style>
</head>
<body>
  ${svg}
</body>
</html>`;

    const blob = new Blob([htmlWrapper], { type: 'text/html' });
    const url = URL.createObjectURL(blob);

    // Open SVG in new window instead of downloading
    const newWindow = window.open(url, '_blank');

    // Clean up blob URL after a delay to ensure window has loaded
    if (newWindow) {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else {
      // Fallback to download if popup was blocked
      console.warn('Popup blocked - falling back to download');
      const a = document.createElement('a');
      a.href = url;
      a.download = buildFileName(activeProject.name ?? 'layout', 'html');
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleExportProjectJson = () => {
    if (!activeProject) {
      window.alert('No project selected to export.');
      return;
    }

    const exportString = buildProjectExport(activeProject);
    const blob = new Blob([exportString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildFileName(activeProject.name ?? 'project', 'json');
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportRequest = () => {
    importInputRef.current?.click();
  };

  const handleImportFile: ChangeEventHandler<HTMLInputElement> = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const content = await file.text();
      const parsed = parseProjectImport(content);
      if (!parsed.ok) {
        window.alert(`Import failed: ${parsed.error}`);
        return;
      }

      addImportedProject(parsed.project);
    } catch (error) {
      console.error('Failed to import project', error);
      window.alert('Failed to import project. Please check the console for details.');
    } finally {
      event.target.value = '';
    }
  };

  const addComponentToLayout = useCallback(
    (component: TrackComponentDefinition, position?: { x: number; y: number }) => {
      if (!activeTrackSystem) return;

      updateActiveProjectLayout((previous) => ({
        ...previous,
        placedItems: [
          ...previous.placedItems,
          {
            id: generateId(),
            trackSystemId: activeTrackSystem.id,
            componentId: component.id,
            x: position?.x ?? 0,
            y: position?.y ?? 0,
            rotationDeg: 0,
          },
        ],
      }));
    },
    [activeTrackSystem, updateActiveProjectLayout]
  );

  const handleComponentClick = (component: TrackComponentDefinition) => {
    addComponentToLayout(component);
  };

  const handleRotateSelected = (deltaDeg: number) => {
    canvasRef.current?.rotateSelected(deltaDeg);
  };

  const handleConnectEndpoints = () => {
    canvasRef.current?.connectSelectedEndpoints();
  };

  const handleDisconnectEndpoints = () => {
    canvasRef.current?.disconnectSelectedEndpoints();
  };

  const handleDeleteSelected = () => {
    canvasRef.current?.deleteSelectedItem();
  };

  const handleDimensionAction = (type: 'center' | 'inner' | 'outer' = 'center') => {
    const created = canvasRef.current?.addDimensionBetweenSelectedTracks(type) ?? false;
    if (created) {
      setDrawingTool(null);
    }
    return created;
  };

  const handleToggleGrounded = () => {
    if (selectedItemIds.size === 0) return;
    updateActiveProjectLayout((layout) => ({
      ...layout,
      placedItems: layout.placedItems.map((item) =>
        selectedItemIds.has(item.id) ? { ...item, isGrounded: !item.isGrounded } : item
      ),
    }));
  };

  const handleUpdateElevation = useCallback(
    (itemId: string, connectorElevationsMm: Record<string, number>) => {
      if (!activeLayout) return;

      const updated = propagateConnectorElevations(activeLayout, itemId, connectorElevationsMm);

      updateActiveProjectLayout((layout) => ({
        ...layout,
        placedItems: updated,
      }));
    },
    [activeLayout, updateActiveProjectLayout]
  );

  const handleCameraStateChange = useCallback(
    (state: Canvas3DCameraState) => {
      const projectId = activeProject?.id;
      if (!projectId) {
        return;
      }
      setCameraByProjectId((previous) => ({
        ...previous,
        [projectId]: state,
      }));
    },
    [activeProject?.id]
  );

  useEffect(() => {
    if (viewMode === '3d' && selectedEndpoints.length > 0) {
      setSelectedEndpoints([]);
    }
  }, [selectedEndpoints.length, viewMode]);

  const canRotateSelection =
    selectedItemIds.size > 0 && !selectedItemsConnected && !isSelectionGrounded;
  // Note: Shape deletion is handled internally by Canvas, so we only check for item selection here
  const canDeleteSelection = selectedItemIds.size > 0;
  const canConnectEndpoints = viewMode === '2d' && selectedEndpoints.length === 2;
  const canDisconnectEndpoints = useMemo(() => {
    if (viewMode !== '2d') return false;
    if (!activeLayout) return false;
    if (selectedEndpoints.length !== 2) return false;
    return Boolean(
      activeLayout.connections?.some((connection) =>
        connectionMatchesEndpoints(connection, selectedEndpoints)
      )
    );
  }, [activeLayout, selectedEndpoints, viewMode]);
  const canToggleGroundSelection = selectedItemIds.size > 0;

  return (
    <div className="app-root flex h-screen flex-col bg-slate-950 text-slate-100">
      <TopToolbar
        activeProject={activeProject}
        onNewProject={createProject}
        onReload={reloadFromLocalStorage}
        onResetLayout={handleResetLayout}
        onExportSvg={handleExportSvg}
        onExportPng={() => void exportIllustrated('png')}
        illustrated={illustrated}
        onToggleIllustrated={handleToggleIllustrated}
        onExportJson={handleExportProjectJson}
        onImport={handleImportRequest}
        onConnectEndpoints={handleConnectEndpoints}
        onDisconnectEndpoints={handleDisconnectEndpoints}
        onRotateSelectedLeft={() => handleRotateSelected(-ROTATION_STEP_DEG)}
        onRotateSelectedRight={() => handleRotateSelected(ROTATION_STEP_DEG)}
        onDeleteSelected={handleDeleteSelected}
        onToggleGrounded={handleToggleGrounded}
        onUndo={undo}
        onRedo={redo}
        onToggleDebug={() => setDebugMode((prev) => !prev)}
        showColors={showColors}
        onToggleColors={() => setShowColors((prev) => !prev)}
        canConnectEndpoints={canConnectEndpoints}
        canDisconnectEndpoints={canDisconnectEndpoints}
        canRotateSelection={canRotateSelection}
        canDeleteSelection={canDeleteSelection}
        canUndo={canUndo}
        canRedo={canRedo}
        canToggleGroundSelection={canToggleGroundSelection}
        isSelectionGrounded={isSelectionGrounded}
        canExportProject={Boolean(activeProject)}
        debugMode={debugMode}
        drawingTool={drawingTool}
        onDrawingToolChange={handleDrawingToolChange}
        onDimensionAction={handleDimensionAction}
        viewMode={viewMode}
        onToggleViewMode={() => setViewMode((m) => (m === '2d' ? '3d' : '2d'))}
      />

      <input
        ref={importInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={handleImportFile}
      />

      <div className="app-main-row flex flex-1 min-h-0 overflow-hidden">
        <ProjectsSidebar
          projects={projectsState.projects}
          activeProjectId={projectsState.activeProjectId}
          onSelectProject={setActiveProjectId}
          onCreateProject={createProject}
          onCreateExample={handleCreateExample}
          onRenameProject={handleRenameProject}
          onDeleteProject={handleDeleteProject}
        />

        <div className="flex min-w-0 flex-1 overflow-hidden">
          {viewMode === '2d' ? (
            <Canvas
              ref={canvasRef}
              layout={activeLayout}
              trackSystem={activeTrackSystem}
              onUpdateLayout={updateActiveProjectLayout}
              onSelectionChange={handleSelectionChange}
              onSelectedEndpointsChange={setSelectedEndpoints}
              debugMode={debugMode}
              showColors={showColors}
              drawingTool={drawingTool}
              illustrated={illustrated}
              sceneryMode={sidebarTab === 'scenery'}
              sceneryTool={sceneryTool}
              onSceneryToolDone={handleSceneryToolDone}
              wiringMode={sidebarTab === 'wiring'}
              wiringTool={wiringTool}
              wiringSelection={wiringSelection}
              onWiringSelect={setWiringSelection}
              onWiringToolDone={handleWiringToolDone}
            />
          ) : (
            <Suspense
              fallback={
                <div className="flex flex-1 items-center justify-center text-slate-400">
                  Loading 3D view...
                </div>
              }
            >
              <Canvas3D
                layout={activeLayout}
                trackSystem={activeTrackSystem}
                projectId={activeProject?.id}
                selectedItemIds={selectedItemIds}
                onSelectionChange={handleSelectionChange}
                onUpdateElevation={handleUpdateElevation}
                cameraState={activeProject ? (cameraByProjectId[activeProject.id] ?? null) : null}
                onCameraStateChange={handleCameraStateChange}
                wiringActive={sidebarTab === 'wiring'}
              />
            </Suspense>
          )}
        </div>

        <ComponentsSidebar
          tab={sidebarTab}
          onTabChange={handleSidebarTabChange}
          sceneryTool={sceneryTool}
          onSceneryToolChange={handleSceneryToolChange}
          wiringPanel={
            activeLayout && (
              <WiringPanel
                layout={activeLayout}
                tool={wiringTool}
                onToolChange={handleWiringToolChange}
                onSelect={setWiringSelection}
                onUpdateLayout={updateActiveProjectLayout}
                onExportCableList={handleExportCableList}
              />
            )
          }
          trackSystem={activeTrackSystem}
          onComponentClick={handleComponentClick}
        />
      </div>
      <TrackUsageCounter
        totalCount={usageTotalCount}
        typeCounts={countsByType}
        componentCounts={componentCounts}
      />
    </div>
  );
}

export default App;
