import type { ReactElement } from 'react';
import type { ArtProps } from './buildingArt';
import { canopyD, seededRandom, stoneD } from '../../../geometry/scatter';

const DARK = '#23272b';

function crown(seed: string, radius: number, x = 0, y = 0) {
  return canopyD({ x, y }, radius, seededRandom(seed));
}

function Tree({ w, color }: ArtProps) {
  const r = w / 2;
  return (
    <>
      <path d={crown('tree', r, 6, 9)} fill="#000000" fillOpacity={0.28} />
      <path d={crown('tree', r)} fill={color} stroke="#223a19" strokeWidth={2} />
      <path d={crown('top', r * 0.62, -4, -5)} fill="#ffffff" fillOpacity={0.12} />
      <path d={crown('tip', r * 0.32, -7, -8)} fill="#ffffff" fillOpacity={0.14} />
    </>
  );
}

function star(points: number, outer: number, inner: number) {
  return `M ${Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = (i * Math.PI) / points;
    return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
  }).join(' L ')} Z`;
}

function Conifer({ w, color }: ArtProps) {
  const r = w / 2;
  return (
    <>
      <path d={star(11, r, r * 0.7)} transform="translate(5 8)" fillOpacity={0.28} />
      <path d={star(11, r, r * 0.7)} fill={color} stroke="#1c3219" strokeWidth={1.5} />
      <path d={star(9, r * 0.68, r * 0.44)} fill="#ffffff" fillOpacity={0.12} />
      <path d={star(7, r * 0.34, r * 0.2)} fill="#ffffff" fillOpacity={0.18} />
    </>
  );
}

function Bush({ w, h, color }: ArtProps) {
  return (
    <>
      <path d={crown('a', h / 2, w * 0.18 + 3, 5)} fill="#000000" fillOpacity={0.22} />
      <path
        d={`${crown('a', h / 2, w * 0.16, 1)} ${crown('b', h / 2, -w * 0.16, -1)}`}
        fill={color}
        stroke="#3b5722"
        strokeWidth={1.2}
      />
    </>
  );
}

function Boulder({ w, h }: ArtProps) {
  const random = seededRandom('boulder');
  const main = stoneD({ x: -w * 0.08, y: 0 }, h * 0.55, random);
  const small = stoneD({ x: w * 0.3, y: h * 0.2 }, h * 0.28, random);
  return (
    <>
      <path d={main} transform="translate(5 6)" fillOpacity={0.25} />
      <path d={`${main} ${small}`} fill="#bfc2bf" stroke="#7f8380" strokeWidth={1.5} />
      <path d={stoneD({ x: -w * 0.13, y: -4 }, h * 0.3, random)} fill="#dcdedc" />
    </>
  );
}

function TunnelPortal({ w, h }: ArtProps) {
  return (
    <>
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        fill="#8d8f8c"
        stroke="#4d504d"
        strokeWidth={2}
      />
      <path
        d={Array.from(
          { length: 8 },
          (_, i) => `M ${-w / 2} ${-h / 2 + ((i + 1) * h) / 9} h ${w} `
        ).join('')}
        stroke="#4d504d"
        strokeWidth={1}
      />
      <rect x={w / 2 - 6} y={-h * 0.32} width={6} height={h * 0.64} fill="#111111" />
    </>
  );
}

function BufferStop({ w, h }: ArtProps) {
  return (
    <>
      <path d={`M ${-w} ${-8} H 0 M ${-w} 8 H 0`} stroke="#3c3c3c" strokeWidth={3} />
      <rect x={-w / 4} y={-h / 2} width={w / 2} height={h} fill="#b3202a" stroke={DARK} />
      <rect x={-w / 4} y={-h / 6} width={w / 2} height={h / 3} fill="#f3f3f3" />
    </>
  );
}

function Signal({ w, h }: ArtProps) {
  return (
    <>
      <path d={`M ${-w / 2} 0 H ${w * 0.1}`} stroke={DARK} strokeWidth={2.5} />
      <rect x={w * 0.05} y={-h / 2} width={w * 0.45} height={h} rx={3} fill={DARK} />
      <circle cx={w * 0.17} r={2.5} fill="#d6322f" />
      <circle cx={w * 0.38} r={2.5} fill="#3fb950" />
    </>
  );
}

/** Operator seen from above, facing +Y. */
function Person({ w, h, color }: ArtProps) {
  const arm = (side: 1 | -1) =>
    `M ${side * w * 0.36} 0 Q ${side * w * 0.5} ${h * 0.22} ${side * w * 0.27} ${h * 0.36}`;
  return (
    <>
      <ellipse cx={16} cy={22} rx={w * 0.45} ry={h * 0.26} fill="#000000" fillOpacity={0.28} />
      {[-1, 1].map((side) => (
        <ellipse
          key={side}
          cx={side * w * 0.12}
          cy={h * 0.24}
          rx={w * 0.075}
          ry={h * 0.17}
          fill="#4a2f22"
        />
      ))}
      <path
        d={`${arm(1)} ${arm(-1)}`}
        fill="none"
        stroke={DARK}
        strokeOpacity={0.5}
        strokeWidth={80}
        strokeLinecap="round"
      />
      <path
        d={`${arm(1)} ${arm(-1)}`}
        fill="none"
        stroke={color}
        strokeWidth={74}
        strokeLinecap="round"
      />
      {[-1, 1].map((side) => (
        <circle
          key={side}
          cx={side * w * 0.24}
          cy={h * 0.43}
          r={29}
          fill="#e8b794"
          stroke="#b98564"
          strokeWidth={3}
        />
      ))}
      <ellipse
        rx={w * 0.43}
        ry={h * 0.25}
        fill={color}
        stroke={DARK}
        strokeOpacity={0.5}
        strokeWidth={3}
      />
      <ellipse cy={-h * 0.05} rx={w * 0.3} ry={h * 0.13} fill="#ffffff" fillOpacity={0.12} />
      <ellipse cy={h * 0.14} rx={62} ry={74} fill="#e8b794" stroke="#b98564" strokeWidth={3} />
      <path d={`M -14 ${h * 0.31} L 0 ${h * 0.36} L 14 ${h * 0.31} Z`} fill="#e0a883" />
      <path
        d={`M -70 ${h * 0.12} C -84 ${-h * 0.16} 84 ${-h * 0.16} 70 ${h * 0.12} C 58 ${h * 0.26} -58 ${h * 0.26} -70 ${h * 0.12} Z`}
        fill="#4b3a30"
      />
      <path
        d={`M -40 ${-h * 0.02} Q 0 ${h * 0.05} 44 ${-h * 0.03} M -48 ${h * 0.08} Q 0 ${h * 0.15} 50 ${h * 0.07}`}
        fill="none"
        stroke="#6d574a"
        strokeWidth={5}
      />
    </>
  );
}

function OfficeChair({ w, h }: ArtProps) {
  return (
    <>
      <circle cx={14} cy={20} r={w * 0.4} fill="#000000" fillOpacity={0.25} />
      <path
        d={star(5, w * 0.48, w * 0.1)}
        fill="#3b3f44"
        stroke="#3b3f44"
        strokeWidth={18}
        strokeLinejoin="round"
      />
      <rect x={-w * 0.32} y={-h * 0.26} width={w * 0.64} height={h * 0.6} rx={70} fill="#25282c" />
      <rect x={-w * 0.24} y={-h * 0.16} width={w * 0.48} height={h * 0.42} rx={50} fill="#383d43" />
      {[-1, 1].map((side) => (
        <rect
          key={side}
          x={side * w * 0.38 - 30}
          y={-h * 0.16}
          width={60}
          height={h * 0.4}
          rx={28}
          fill="#17191c"
        />
      ))}
      <rect x={-w * 0.32} y={-h * 0.42} width={w * 0.64} height={h * 0.2} rx={50} fill="#17191c" />
    </>
  );
}

/** Desk with a laptop and a digital controller; the operator sits on the +Y side. */
function ControlDesk({ w, h }: ArtProps) {
  const keys = Array.from(
    { length: 5 },
    (_, i) => `M ${w * 0.1} ${-h * 0.06 + i * 26} h ${w * 0.34} `
  );
  return (
    <>
      <rect x={-w / 2 + 12} y={-h / 2 + 16} width={w} height={h} fillOpacity={0.25} />
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        fill="#e6d5ba"
        stroke="#8a7657"
        strokeWidth={4}
      />
      <rect x={-w * 0.46} y={-h * 0.3} width={w * 0.46} height={h * 0.62} rx={14} fill="#33383e" />
      <rect
        x={-w * 0.36}
        y={-h * 0.2}
        width={w * 0.26}
        height={h * 0.42}
        fill="#6d9cc4"
        stroke={DARK}
        strokeWidth={6}
      />
      {[-0.41, -0.05].map((x) => (
        <circle key={x} cx={w * x} r={24} fill="#d3d7da" stroke={DARK} strokeWidth={5} />
      ))}
      <rect
        x={w * 0.05}
        y={-h * 0.14}
        width={w * 0.42}
        height={h * 0.56}
        rx={10}
        fill="#c9cdd1"
        stroke="#8b9095"
        strokeWidth={3}
      />
      <rect x={w * 0.05} y={-h * 0.38} width={w * 0.42} height={h * 0.22} rx={8} fill={DARK} />
      <rect x={w * 0.07} y={-h * 0.36} width={w * 0.38} height={h * 0.18} fill="#4c7fa6" />
      <path d={keys.join('')} stroke={DARK} strokeWidth={18} strokeDasharray="20 6" />
      <rect x={w * 0.2} y={h * 0.29} width={w * 0.13} height={h * 0.1} fill="#aeb3b8" />
    </>
  );
}

export const PROP_ART = {
  tree: Tree,
  conifer: Conifer,
  bush: Bush,
  boulder: Boulder,
  tunnelPortal: TunnelPortal,
  bufferStop: BufferStop,
  signal: Signal,
  person: Person,
  officeChair: OfficeChair,
  controlDesk: ControlDesk,
} satisfies Record<string, (props: ArtProps) => ReactElement>;
