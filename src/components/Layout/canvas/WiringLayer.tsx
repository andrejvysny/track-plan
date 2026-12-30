import { memo, useMemo } from 'react';
import type { Vec2 } from '../../../types/trackSystem';
import type {
  LayoutWiring,
  Wire,
  WiringDevice,
  WiringDeviceType,
  WiringSelection,
} from '../../../types/wiring';
import { CABLE_KINDS, WIRING_DEVICES } from '../../../constants/wiring';
import { polylineD } from '../../../geometry/outline';
import { analyzeWiring, cableKind, wireRoute } from '../../../utils/wiringAnalysis';
import type { WiringTarget } from '../../../utils/wiringTargets';
import type { WireDraft } from './useWiringEditor';

const ACCENT = '#0ea5e9';
const WARNING = '#f97316';
const ERROR = '#dc2626';

/** Symbols keep their real size when zoomed in and a readable minimum when zoomed out. */
const symbolScale = (mmPerPx: number) => Math.max(1, mmPerPx * 0.62);

const LOAD_GLYPHS: Partial<Record<WiringDeviceType, string>> = {
  // Bulb, lamp, signal lenses, motor "M" and lightning bolt, drawn in a 24 mm box
  buildingLight: 'M -5 -2 A 5 5 0 1 1 5 -2 Q 4 2 2.5 4 H -2.5 Q -4 2 -5 -2 Z M -2.5 7 H 2.5',
  streetLight: 'M -4 9 V -6 Q -4 -8 -1 -8 H 5 M 2 -8 V -5 H 7 V -8 Z',
  signalLight: 'M -3.5 -8 H 3.5 V 4 H -3.5 Z M 0 4 V 9 M -1.5 -5 H 1.5 M -1.5 0.5 H 1.5',
  switchMotor: 'M -5 6 V -6 L 0 1 L 5 -6 V 6',
  trackFeed: 'M 2 -8 L -4 1 H 0 L -2 8 L 4 -1 H 0 Z',
};

function DeviceSymbol({ deviceType, label }: { deviceType: WiringDeviceType; label?: string }) {
  const { role, color } = WIRING_DEVICES[deviceType];
  if (role === 'load') {
    return (
      <>
        <circle r={14} fill="#ffffff" stroke={color} strokeWidth={3} />
        <path
          d={LOAD_GLYPHS[deviceType]}
          fill="none"
          stroke="#1e293b"
          strokeWidth={1.8}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </>
    );
  }
  return (
    <>
      <rect
        x={-34}
        y={-21}
        width={68}
        height={42}
        rx={5}
        fill={color}
        stroke="#ffffff"
        strokeWidth={2.5}
      />
      <path
        d="M -27 -14 H 27 M -27 14 H 27"
        stroke="#ffffff"
        strokeWidth={4}
        strokeDasharray="4 3.5"
        opacity={0.7}
      />
      <text textAnchor="middle" y={6} fontSize={17} fontWeight="bold" fill="#ffffff">
        {label ?? WIRING_DEVICES[deviceType].prefix}
      </text>
    </>
  );
}

export function WiringIcon({ deviceType }: { deviceType: WiringDeviceType }) {
  const isLoad = WIRING_DEVICES[deviceType].role === 'load';
  return (
    <svg
      viewBox={isLoad ? '-18 -18 36 36' : '-38 -38 76 76'}
      className="h-7 w-7 shrink-0"
      aria-hidden
    >
      <DeviceSymbol deviceType={deviceType} />
    </svg>
  );
}

interface WireLineProps {
  id: string;
  d: string;
  color: string;
  mmPerPx: number;
  selected: boolean;
  dimmed: boolean;
}

const WireLine = memo(function WireLine({
  id,
  d,
  color,
  mmPerPx,
  selected,
  dimmed,
}: WireLineProps) {
  const width = Math.max(3, 2 * mmPerPx);
  return (
    <g data-wire={id} style={{ cursor: 'pointer' }} fill="none" strokeLinejoin="round">
      <path d={d} stroke="transparent" strokeWidth={Math.max(16, 12 * mmPerPx)} />
      <path
        d={d}
        stroke={selected ? ACCENT : '#ffffff'}
        strokeWidth={width * (selected ? 2.8 : 2)}
      />
      <path
        d={d}
        stroke={color}
        strokeWidth={width}
        strokeDasharray={dimmed ? `${width * 3} ${width * 2}` : undefined}
      />
    </g>
  );
});

function BendHandles({ wire, route, mmPerPx }: { wire: Wire; route: Vec2[]; mmPerPx: number }) {
  return (
    <g stroke={ACCENT} strokeWidth={1.5 * mmPerPx} style={{ cursor: 'grab' }}>
      {route.slice(1).map((p, i) => (
        <circle
          key={`mid-${i}`}
          data-wire-handle={`mid:${i}`}
          cx={(p.x + route[i].x) / 2}
          cy={(p.y + route[i].y) / 2}
          r={4 * mmPerPx}
          fill="#bae6fd"
        />
      ))}
      {wire.points.map((p, i) => (
        <circle
          key={`bend-${i}`}
          data-wire-handle={`bend:${i}`}
          cx={p.x}
          cy={p.y}
          r={6 * mmPerPx}
          fill="#ffffff"
        />
      ))}
    </g>
  );
}

interface WiringLayerProps {
  wiring: LayoutWiring;
  selection: WiringSelection | null;
  mmPerPx: number;
}

/** All cables and devices; also used for the exported wiring plan. */
export function WiringLayer({ wiring, selection, mmPerPx }: WiringLayerProps) {
  const { powered, issues } = useMemo(() => analyzeWiring(wiring), [wiring]);
  const byId = useMemo(
    () => new Map(wiring.devices.map((device) => [device.id, device])),
    [wiring.devices]
  );
  const scale = symbolScale(mmPerPx);
  const severity = new Map([...issues].reverse().map((issue) => [issue.deviceId, issue.severity]));
  const selectedWire = wiring.wires.find((wire) => wire.id === selection?.id);

  const renderDevice = (device: WiringDevice) => {
    const isLoad = WIRING_DEVICES[device.deviceType].role === 'load';
    const issue = severity.get(device.id);
    const reach = isLoad ? { x: 19, y: 19 } : { x: 40, y: 27 };
    return (
      <g
        key={device.id}
        data-wiring-device={device.id}
        transform={`translate(${device.x} ${device.y}) scale(${scale})`}
        style={{ cursor: 'pointer' }}
      >
        {(issue || selection?.id === device.id) && (
          <rect
            x={-reach.x}
            y={-reach.y}
            width={reach.x * 2}
            height={reach.y * 2}
            rx={isLoad ? 19 : 8}
            fill={issue === 'error' ? '#fecaca' : 'none'}
            stroke={selection?.id === device.id ? ACCENT : issue === 'error' ? ERROR : WARNING}
            strokeWidth={4}
          />
        )}
        <DeviceSymbol deviceType={device.deviceType} label={device.label} />
        {isLoad && (
          <text
            y={27}
            textAnchor="middle"
            fontSize={11}
            fontWeight="bold"
            fill="#0f172a"
            stroke="#ffffff"
            strokeWidth={3}
            paintOrder="stroke"
          >
            {device.label}
          </text>
        )}
      </g>
    );
  };

  return (
    <g fontFamily="Inter, Segoe UI, sans-serif" style={{ userSelect: 'none' }}>
      {wiring.wires.map((wire) => (
        <WireLine
          key={wire.id}
          id={wire.id}
          d={polylineD(wireRoute(wire, byId), false)}
          color={CABLE_KINDS[cableKind(wire, wiring)].color}
          mmPerPx={mmPerPx}
          selected={selection?.id === wire.id}
          dimmed={!powered.has(wire.toId)}
        />
      ))}
      {wiring.devices.map(renderDevice)}
      {selectedWire && (
        <BendHandles wire={selectedWire} route={wireRoute(selectedWire, byId)} mmPerPx={mmPerPx} />
      )}
    </g>
  );
}

interface WiringDraftProps {
  wiring: LayoutWiring;
  draft: WireDraft | null;
  cursor: Vec2 | null;
  ghost: ({ deviceType: WiringDeviceType; target: WiringTarget | null } & Vec2) | null;
  mmPerPx: number;
}

export function WiringDraft({ wiring, draft, cursor, ghost, mmPerPx }: WiringDraftProps) {
  const start = wiring.devices.find((device) => device.id === draft?.fromId);
  return (
    <g pointerEvents="none">
      {start && draft && (
        <path
          d={polylineD([start, ...draft.points, ...(cursor ? [cursor] : [])], false)}
          fill="none"
          stroke={ACCENT}
          strokeWidth={2.5 * mmPerPx}
          strokeDasharray={`${6 * mmPerPx} ${4 * mmPerPx}`}
        />
      )}
      {ghost?.target && (
        <circle
          cx={ghost.target.x}
          cy={ghost.target.y}
          r={ghost.target.reach}
          fill={ACCENT}
          fillOpacity={0.15}
          stroke={ACCENT}
          strokeWidth={2 * mmPerPx}
        />
      )}
      {ghost && (
        <g
          opacity={0.7}
          transform={`translate(${ghost.x} ${ghost.y}) scale(${symbolScale(mmPerPx)})`}
        >
          <DeviceSymbol deviceType={ghost.deviceType} />
        </g>
      )}
    </g>
  );
}
