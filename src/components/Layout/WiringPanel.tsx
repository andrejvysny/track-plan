import { useMemo, type DragEvent } from 'react';
import type { LayoutState } from '../../types/layout';
import type { WiringDeviceType, WiringSelection, WiringTool } from '../../types/wiring';
import { CABLE_KINDS, WIRING_DEVICES } from '../../constants/wiring';
import { analyzeWiring, EMPTY_WIRING } from '../../utils/wiringAnalysis';
import { addMissingLoads, autoConnect } from '../../utils/wiringEditing';
import { wiringTargets } from '../../utils/wiringTargets';
import { WiringIcon } from './canvas/WiringLayer';
import { headingStyles, tileStyles } from './paletteStyles';

interface WiringPanelProps {
  layout: LayoutState;
  tool: WiringTool | null;
  onToolChange: (tool: WiringTool | null) => void;
  onSelect: (selection: WiringSelection) => void;
  onUpdateLayout: (updater: (layout: LayoutState) => LayoutState) => void;
  onExportCableList: () => void;
}

const TYPES = Object.keys(WIRING_DEVICES) as WiringDeviceType[];
const SECTIONS = [
  {
    label: 'Supply and control boards',
    types: TYPES.filter((t) => WIRING_DEVICES[t].role !== 'load'),
  },
  {
    label: 'Lights, motors and feeds',
    types: TYPES.filter((t) => WIRING_DEVICES[t].role === 'load'),
  },
];
const BULK_ACTIONS: { deviceType: WiringDeviceType; label: string }[] = [
  { deviceType: 'buildingLight', label: 'Light all buildings' },
  { deviceType: 'streetLight', label: 'Light all street lamps' },
  { deviceType: 'signalLight', label: 'Equip all signals' },
  { deviceType: 'switchMotor', label: 'Motorise all turnouts' },
];

const actionStyles =
  'flex w-full items-center justify-between rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-left text-[11px] text-slate-100 transition enabled:hover:border-slate-500 disabled:opacity-40';

/** How many matching objects still have no device of this type. */
function useMissingCounts(layout: LayoutState) {
  return useMemo(() => {
    const targets = wiringTargets(layout);
    const devices = layout.wiring?.devices ?? [];
    return new Map(
      BULK_ACTIONS.map(({ deviceType }) => {
        const kind = WIRING_DEVICES[deviceType].target;
        const equipped = new Set(
          devices.filter((d) => d.deviceType === deviceType).map((d) => d.targetId)
        );
        const missing = targets.filter(
          (t) => kind && t.kinds.includes(kind) && !equipped.has(t.id)
        );
        return [deviceType, missing.length];
      })
    );
  }, [layout]);
}

function DevicePalette({ tool, onToolChange }: Pick<WiringPanelProps, 'tool' | 'onToolChange'>) {
  const handleDragStart = (event: DragEvent<HTMLButtonElement>, deviceType: WiringDeviceType) => {
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData(
      'application/json',
      JSON.stringify({ type: 'wiring-device', deviceType })
    );
  };
  return SECTIONS.map(({ label, types }) => (
    <section key={label}>
      <h3 className={headingStyles}>{label}</h3>
      <div className="grid grid-cols-2 gap-1">
        {types.map((deviceType) => {
          const isActive = tool?.kind === 'device' && tool.deviceType === deviceType;
          return (
            <button
              key={deviceType}
              type="button"
              draggable
              title={WIRING_DEVICES[deviceType].hint}
              aria-pressed={isActive}
              onDragStart={(event) => handleDragStart(event, deviceType)}
              onClick={() => onToolChange(isActive ? null : { kind: 'device', deviceType })}
              className={tileStyles(isActive)}
            >
              <WiringIcon deviceType={deviceType} />
              {WIRING_DEVICES[deviceType].label}
            </button>
          );
        })}
      </div>
    </section>
  ));
}

function WiringSummary({
  layout,
  onSelect,
  onExportCableList,
}: Pick<WiringPanelProps, 'layout' | 'onSelect' | 'onExportCableList'>) {
  const wiring = layout.wiring ?? EMPTY_WIRING;
  const { issues, cables } = useMemo(() => analyzeWiring(wiring), [wiring]);
  if (wiring.devices.length === 0) return null;
  return (
    <section>
      <h3 className={headingStyles}>Check</h3>
      {issues.length === 0 ? (
        <p className="text-[11px] text-green-300">Everything is connected and within its limits.</p>
      ) : (
        <ul className="space-y-1">
          {issues.map((issue, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => onSelect({ kind: 'device', id: issue.deviceId })}
                className={`w-full rounded border px-2 py-1 text-left text-[11px] ${
                  issue.severity === 'error'
                    ? 'border-red-500/50 bg-red-500/10 text-red-200'
                    : 'border-orange-500/40 bg-orange-500/10 text-orange-200'
                }`}
              >
                {issue.text}
              </button>
            </li>
          ))}
        </ul>
      )}

      <h3 className={headingStyles}>Cables</h3>
      {cables.map(({ kind, count, lengthMm }) => (
        <div key={kind} className="flex items-center gap-2 py-0.5 text-[11px] text-slate-200">
          <span className="h-1.5 w-4 rounded" style={{ background: CABLE_KINDS[kind].color }} />
          <span className="flex-1">
            {CABLE_KINDS[kind].label} ({count})
          </span>
          <span>{(lengthMm / 1000).toFixed(1)} m</span>
        </div>
      ))}
      <button
        type="button"
        disabled={wiring.wires.length === 0}
        onClick={onExportCableList}
        className={`${actionStyles} mt-1`}
      >
        Download cable list (CSV)
      </button>
    </section>
  );
}

export function WiringPanel(props: WiringPanelProps) {
  const { layout, tool, onToolChange, onUpdateLayout } = props;
  const missing = useMissingCounts(layout);
  const isWiring = tool?.kind === 'wire';
  return (
    <div>
      <p className="text-[11px] text-slate-400">
        Place boards and loads, then connect them. Loads attach to buildings, signals and tracks.
      </p>
      <button
        type="button"
        aria-pressed={isWiring}
        onClick={() => onToolChange(isWiring ? null : { kind: 'wire' })}
        className={`${tileStyles(isWiring)} mt-2 w-full justify-center font-semibold`}
      >
        Connect with a cable
      </button>

      <DevicePalette tool={tool} onToolChange={onToolChange} />

      <h3 className={headingStyles}>Quick planning</h3>
      <div className="space-y-1">
        {BULK_ACTIONS.map(({ deviceType, label }) => (
          <button
            key={deviceType}
            type="button"
            disabled={!missing.get(deviceType)}
            onClick={() => onUpdateLayout((previous) => addMissingLoads(previous, deviceType))}
            className={actionStyles}
          >
            {label}
            <span className="text-slate-400">+{missing.get(deviceType) ?? 0}</span>
          </button>
        ))}
        <button
          type="button"
          disabled={!layout.wiring?.devices.length}
          title="Connects every device without a feed to the nearest suitable board"
          onClick={() => onUpdateLayout(autoConnect)}
          className={actionStyles}
        >
          Connect automatically
        </button>
      </div>

      <WiringSummary {...props} />
    </div>
  );
}
