import type { DragEvent, ReactNode } from 'react'
import type { TrackComponentDefinition, TrackSystemDefinition } from '../../types/trackSystem'
import type { SceneryTool } from '../../types/scenery'
import { SceneryPalette } from './SceneryPalette'

export type SidebarTab = 'tracks' | 'scenery' | 'wiring'

const TAB_LABELS: Record<SidebarTab, string> = {
  tracks: 'Tracks',
  scenery: 'Scenery',
  wiring: 'Wiring',
}

interface ComponentsSidebarProps {
  tab: SidebarTab
  onTabChange: (tab: SidebarTab) => void
  sceneryTool: SceneryTool | null
  onSceneryToolChange: (tool: SceneryTool | null) => void
  /** Content of the Wiring tab */
  wiringPanel: ReactNode
  trackSystem: TrackSystemDefinition | null
  onComponentClick?: (component: TrackComponentDefinition) => void
}

function formatComponentSubtitle(component: TrackComponentDefinition): string {
  if (component.type === 'straight' && component.lengthMm) {
    return `${component.lengthMm} mm`
  }
  if (component.type === 'curve') {
    if (component.radiusMm && component.angleDeg) {
      return `r=${component.radiusMm} mm, ${component.angleDeg}°`
    }
    if (component.radiusMm) {
      return `r=${component.radiusMm} mm`
    }
    if (component.angleDeg) {
      return `${component.angleDeg}°`
    }
  }
  if (component.type === 'switch') {
    if (component.lengthMm) {
      return `${component.lengthMm} mm`
    }
    return 'Switch'
  }
  return ''
}

export function ComponentsSidebar({
  tab,
  onTabChange,
  sceneryTool,
  onSceneryToolChange,
  wiringPanel,
  trackSystem,
  onComponentClick,
}: ComponentsSidebarProps) {
  const handleDragStart = (event: DragEvent<HTMLButtonElement>, component: TrackComponentDefinition) => {
    if (!trackSystem) return
    const payload = {
      type: 'track-component',
      trackSystemId: trackSystem.id,
      componentId: component.id,
    }
    event.dataTransfer.effectAllowed = 'copy'
    event.dataTransfer.setData('application/json', JSON.stringify(payload))
  }

  return (
    <aside className="sidebar-right w-64 border-l border-slate-800 bg-slate-950 flex flex-col text-slate-100">
      <header className="flex flex-col gap-1 border-b border-slate-800 px-4 py-3">
        <div className="flex gap-1" role="tablist">
          {(Object.keys(TAB_LABELS) as SidebarTab[]).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => onTabChange(key)}
              className={`flex-1 rounded border px-2 py-1 text-xs font-semibold transition ${
                tab === key
                  ? 'border-blue-500/60 bg-blue-500/20 text-blue-100'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-600'
              }`}
            >
              {TAB_LABELS[key]}
            </button>
          ))}
        </div>
        {tab === 'tracks' && (
          <p className="text-sm font-medium text-slate-100">
            {trackSystem ? `Components – ${trackSystem.name}` : 'No active track system'}
          </p>
        )}
      </header>

      {/* Bottom padding keeps the last entries clear of the floating track counter */}
      <div className="flex-1 overflow-y-auto px-4 pb-20 pt-3">
        {tab === 'scenery' && trackSystem ? (
          <SceneryPalette tool={sceneryTool} onToolChange={onSceneryToolChange} />
        ) : tab === 'wiring' && trackSystem ? (
          wiringPanel
        ) : trackSystem ? (
          <ul className="space-y-2">
            {trackSystem.components.map((component) => {
              const subtitle = formatComponentSubtitle(component)
              return (
                <li key={component.id}>
                  <button
                    type="button"
                    draggable
                    onDragStart={(event) => handleDragStart(event, component)}
                    onClick={() => onComponentClick?.(component)}
                    className="flex w-full flex-col rounded border border-slate-800/80 bg-slate-900/70 px-3 py-2 text-left transition hover:border-slate-600 hover:bg-slate-900/90"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-100">{component.id}</span>
                      <span className="text-xs text-slate-500 capitalize">{component.type}</span>
                    </div>
                    {subtitle && (
                      <span className="mt-0.5 text-xs text-slate-400">{subtitle}</span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Activate a project to browse components.</p>
        )}
      </div>
    </aside>
  )
}
