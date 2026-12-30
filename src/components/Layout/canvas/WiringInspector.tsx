import { useMemo } from 'react';
import type { LayoutWiring, Wire, WiringDevice, WiringSelection } from '../../../types/wiring';
import { CABLE_KINDS, WIRING_DEVICES } from '../../../constants/wiring';
import {
  analyzeWiring,
  cableKind,
  capacityOf,
  consumptionOf,
  crossSectionMm2,
  wireLengthMm,
} from '../../../utils/wiringAnalysis';
import type { WiringTarget } from '../../../utils/wiringTargets';
import { buttonStyles, NumberField, panelStyles } from './inspectorFields';

interface WiringInspectorProps {
  wiring: LayoutWiring;
  selection: WiringSelection;
  targets: WiringTarget[];
  onChangeDevice: (device: WiringDevice) => void;
  onSelect: (selection: WiringSelection) => void;
  onDelete: () => void;
}

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  return (
    <button type="button" className={`${buttonStyles} text-red-300`} onClick={onDelete}>
      Delete
    </button>
  );
}

function LabelField({ device, onChange }: { device: WiringDevice; onChange: (l: string) => void }) {
  return (
    <label className="flex items-center gap-1">
      <span className="text-slate-400">Name</span>
      <input
        key={device.label}
        type="text"
        defaultValue={device.label}
        onBlur={(event) => {
          const label = event.currentTarget.value.trim();
          if (label && label !== device.label) onChange(label);
          else event.currentTarget.value = device.label;
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        className="w-24 rounded border border-slate-700 bg-slate-800 px-1 py-0.5"
      />
    </label>
  );
}

function DeviceInspector({
  device,
  wiring,
  targets,
  onChangeDevice,
  onSelect,
  onDelete,
}: Omit<WiringInspectorProps, 'selection'> & { device: WiringDevice }) {
  const { currentMa, powered } = useMemo(() => analyzeWiring(wiring), [wiring]);
  const definition = WIRING_DEVICES[device.deviceType];
  const capacity = capacityOf(device);
  const outputs = wiring.wires.filter((wire) => wire.fromId === device.id);
  const input = wiring.wires.find((wire) => wire.toId === device.id);
  const nameOf = (id: string) => wiring.devices.find((other) => other.id === id)?.label ?? '?';
  const target = targets.find((candidate) => candidate.id === device.targetId);
  const total = currentMa.get(device.id) ?? 0;

  return (
    <div className={panelStyles}>
      <span className="font-semibold">{definition.label}</span>
      <LabelField device={device} onChange={(label) => onChangeDevice({ ...device, label })} />
      {definition.target && (
        <span className={target ? 'text-slate-300' : 'text-orange-300'}>
          {target ? `on ${target.label}` : 'not attached, drag it onto its object'}
        </span>
      )}
      <NumberField
        label={definition.role === 'load' ? 'Uses mA' : 'Own mA'}
        min={0}
        step={5}
        value={consumptionOf(device)}
        onCommit={(value) => onChangeDevice({ ...device, currentMa: value })}
      />
      {capacity !== undefined && (
        <>
          <NumberField
            label="Max mA"
            min={0}
            step={100}
            value={capacity}
            onCommit={(value) => onChangeDevice({ ...device, capacityMa: value })}
          />
          <span className={total > capacity ? 'font-semibold text-red-300' : 'text-slate-300'}>
            Load {total} mA
          </span>
        </>
      )}
      <span className={powered.has(device.id) ? 'text-green-300' : 'text-orange-300'}>
        {definition.role !== 'source' &&
          (input ? `fed by ${nameOf(input.fromId)} · ` : 'no feed · ')}
        {powered.has(device.id) ? 'powered' : 'no power'}
      </span>
      {definition.outputs > 0 && (
        <span className="flex flex-wrap items-center gap-1">
          <span className="text-slate-400">
            Outputs {outputs.length}/{definition.outputs}
          </span>
          {[...outputs]
            .sort((a, b) => a.output - b.output)
            .map((wire) => (
              <button
                key={wire.id}
                type="button"
                className={buttonStyles}
                title="Select this cable"
                onClick={() => onSelect({ kind: 'wire', id: wire.id })}
              >
                {wire.output + 1}: {nameOf(wire.toId)}
              </button>
            ))}
        </span>
      )}
      <DeleteButton onDelete={onDelete} />
    </div>
  );
}

function WireInspector({
  wire,
  wiring,
  onDelete,
}: {
  wire: Wire;
  wiring: LayoutWiring;
  onDelete: () => void;
}) {
  const byId = new Map(wiring.devices.map((device) => [device.id, device]));
  const kind = CABLE_KINDS[cableKind(wire, wiring)];
  const current = analyzeWiring(wiring).currentMa.get(wire.toId) ?? 0;
  return (
    <div className={panelStyles}>
      <span className="font-semibold">
        <span className="mr-1.5 inline-block h-2 w-4 rounded" style={{ background: kind.color }} />
        {kind.label} cable
      </span>
      <span>
        {byId.get(wire.fromId)?.label} output {wire.output + 1} to {byId.get(wire.toId)?.label}
      </span>
      <span>{(wireLengthMm(wire, byId) / 1000).toFixed(2)} m</span>
      <span>
        {current} mA · {crossSectionMm2(current)} mm²
      </span>
      <DeleteButton onDelete={onDelete} />
      <span className="text-slate-400">
        Drag small dots to bend the cable · Alt+click removes a bend
      </span>
    </div>
  );
}

export function WiringInspector(props: WiringInspectorProps) {
  const { wiring, selection, onDelete } = props;
  if (selection.kind === 'wire') {
    const wire = wiring.wires.find((candidate) => candidate.id === selection.id);
    return wire ? <WireInspector wire={wire} wiring={wiring} onDelete={onDelete} /> : null;
  }
  const device = wiring.devices.find((candidate) => candidate.id === selection.id);
  return device ? <DeviceInspector {...props} device={device} /> : null;
}
