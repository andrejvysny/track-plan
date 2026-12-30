export const panelStyles =
  'absolute left-3 top-3 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-3 gap-y-2 rounded border border-blue-500/60 bg-slate-900/95 px-3 py-2 text-xs text-slate-100';
export const buttonStyles =
  'rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-slate-100 hover:border-slate-500';

type NumberFieldProps = {
  label: string;
  value: number;
  min?: number;
  step?: number;
  onCommit: (value: number) => void;
};

export function NumberField({ label, value, min, step = 1, onCommit }: NumberFieldProps) {
  const commit = (input: HTMLInputElement) => {
    const next = parseFloat(input.value);
    if (!Number.isFinite(next) || (min !== undefined && next < min)) {
      input.value = String(value);
    } else if (next !== value) {
      onCommit(next);
    }
  };
  return (
    <label className="flex items-center gap-1">
      <span className="text-slate-400">{label}</span>
      <input
        key={value}
        type="number"
        min={min}
        step={step}
        defaultValue={value}
        onBlur={(event) => commit(event.currentTarget)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        className="w-16 rounded border border-slate-700 bg-slate-800 px-1 py-0.5"
      />
    </label>
  );
}
