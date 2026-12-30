export const tileStyles = (isActive: boolean) =>
  `flex min-w-0 items-center gap-1.5 rounded border px-1.5 py-1.5 text-left text-[11px] transition ${
    isActive
      ? 'border-green-400 bg-green-500/20 text-green-100'
      : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-slate-600'
  }`;

export const headingStyles =
  'mb-1 mt-3 text-[10px] font-semibold uppercase tracking-wide text-slate-400';
