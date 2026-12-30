import type { ReactElement } from 'react';

export type ArtProps = { w: number; h: number; color: string };

const DARK = '#1f1f1f';

const lines = (from: number, to: number, step: number, build: (at: number) => string) => {
  let d = '';
  for (let at = from + step; at < to; at += step) d += build(at);
  return d;
};

function Shadow({ w, h, x = 0, y = 0 }: { w: number; h: number; x?: number; y?: number }) {
  return (
    <rect x={x - w / 2 + 6} y={y - h / 2 + 8} width={w} height={h} fill={DARK} fillOpacity={0.28} />
  );
}

type RoofProps = ArtProps & { x?: number; y?: number };

/** Gable roof with the ridge along X: lit upper slope, shaded lower slope. */
function GableRoof({ w, h, color, x = 0, y = 0 }: RoofProps) {
  const tiles =
    lines(-h / 2, h / 2, 8, (at) => `M ${-w / 2} ${at} H ${w / 2} `) +
    lines(-w / 2, w / 2, 14, (at) => `M ${at} ${-h / 2} V ${h / 2} `);
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={color} />
      <rect x={-w / 2} y={0} width={w} height={h / 2} fill="#000000" fillOpacity={0.2} />
      <path d={tiles} stroke="#000000" strokeOpacity={0.16} strokeWidth={0.8} />
      <path d={`M ${-w / 2} 0 H ${w / 2}`} stroke="#ffffff" strokeOpacity={0.45} strokeWidth={2} />
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        fill="none"
        stroke={DARK}
        strokeOpacity={0.6}
        strokeWidth={1.5}
      />
    </g>
  );
}

/** Hip roof: four slopes meeting on a short ridge. */
function HipRoof({ w, h, color, x = 0, y = 0 }: RoofProps) {
  const a = w / 2;
  const b = h / 2;
  const ridge = Math.max(a - b, 0);
  const slopes: [string, number][] = [
    [`M ${-a} ${-b} L ${a} ${-b} L ${ridge} 0 L ${-ridge} 0 Z`, 0],
    [`M ${a} ${-b} L ${a} ${b} L ${ridge} 0 Z`, 0.14],
    [`M ${-a} ${b} L ${a} ${b} L ${ridge} 0 L ${-ridge} 0 Z`, 0.26],
    [`M ${-a} ${-b} L ${-a} ${b} L ${-ridge} 0 Z`, 0.07],
  ];
  return (
    <g transform={`translate(${x} ${y})`} strokeLinejoin="round">
      <rect x={-a} y={-b} width={w} height={h} fill={color} />
      {slopes.map(([d, shade]) => (
        <path
          key={d}
          d={d}
          fill="#000000"
          fillOpacity={shade}
          stroke="#ffffff"
          strokeOpacity={0.35}
          strokeWidth={1.2}
        />
      ))}
      <rect x={-a} y={-b} width={w} height={h} fill="none" stroke={DARK} strokeWidth={1.5} />
    </g>
  );
}

function Chimney({ x, y }: { x: number; y: number }) {
  return (
    <>
      <rect x={x - 5} y={y - 5} width={10} height={10} fill="#7a4a3a" stroke={DARK} />
      <rect x={x - 2.5} y={y - 2.5} width={5} height={5} fill={DARK} />
    </>
  );
}

function House({ w, h, color }: ArtProps) {
  return (
    <>
      <Shadow w={w} h={h} />
      <GableRoof w={w} h={h} color={color} />
      <GableRoof w={w * 0.24} h={h * 0.3} x={-w * 0.12} y={h * 0.27} color={color} />
      <Chimney x={w * 0.26} y={-h * 0.18} />
    </>
  );
}

function Villa({ w, h, color }: ArtProps) {
  return (
    <>
      <Shadow w={w * 0.8} h={h * 0.8} />
      <HipRoof w={w * 0.44} h={h * 0.5} x={w * 0.26} y={h * 0.22} color={color} />
      <HipRoof w={w * 0.8} h={h * 0.62} x={-w * 0.05} y={-h * 0.12} color={color} />
      <rect
        x={-w * 0.4}
        y={h * 0.2}
        width={w * 0.38}
        height={h * 0.24}
        fill="#cdbfa8"
        stroke="#8c7f69"
      />
      <Chimney x={-w * 0.22} y={-h * 0.22} />
    </>
  );
}

function Farmhouse({ w, h, color }: ArtProps) {
  return (
    <>
      <Shadow w={w} h={h * 0.62} y={-h * 0.19} />
      <Shadow w={w * 0.36} h={h * 0.5} x={w * 0.32} y={h * 0.25} />
      <GableRoof w={w} h={h * 0.62} y={-h * 0.19} color={color} />
      <g transform={`translate(${w * 0.32} ${h * 0.25}) rotate(90)`}>
        <GableRoof w={h * 0.5} h={w * 0.36} color={color} />
      </g>
      <Chimney x={-w * 0.3} y={-h * 0.28} />
    </>
  );
}

function Station({ w, h, color }: ArtProps) {
  return (
    <>
      <Shadow w={w} h={h * 0.7} />
      <GableRoof w={w} h={h * 0.62} y={-h * 0.06} color={color} />
      <HipRoof w={w * 0.28} h={h * 0.9} y={-h * 0.03} color={color} />
      <rect
        x={-w / 2}
        y={h * 0.27}
        width={w}
        height={h * 0.2}
        fill="#8f959a"
        stroke="#5f6468"
        strokeWidth={1.5}
      />
      <path
        d={lines(-w / 2, w / 2, 18, (at) => `M ${at} ${h * 0.27} v ${h * 0.2} `)}
        stroke="#5f6468"
        strokeWidth={1}
      />
      <Chimney x={-w * 0.32} y={-h * 0.18} />
      <Chimney x={w * 0.32} y={-h * 0.18} />
    </>
  );
}

function Warehouse({ w, h, color }: ArtProps) {
  const skylights = [-0.3, 0, 0.3];
  return (
    <>
      <Shadow w={w} h={h} />
      <GableRoof w={w} h={h} color={color} />
      {skylights.map((at) => (
        <rect
          key={at}
          x={w * at - w * 0.07}
          y={-h * 0.36}
          width={w * 0.14}
          height={h * 0.16}
          fill="#b9d3dc"
          stroke="#55646a"
          strokeWidth={1.5}
        />
      ))}
    </>
  );
}

/** Two-road shed, doors on the +X side. */
function EngineShed({ w, h, color }: ArtProps) {
  return (
    <>
      <Shadow w={w} h={h} />
      <rect x={w / 2 - 4} y={-h * 0.4} width={14} height={h * 0.32} fill="#3b3b3b" />
      <rect x={w / 2 - 4} y={h * 0.08} width={14} height={h * 0.32} fill="#3b3b3b" />
      <GableRoof w={w} h={h / 2} y={-h / 4} color={color} />
      <GableRoof w={w} h={h / 2} y={h / 4} color={color} />
      {[-0.3, 0, 0.3].flatMap((at) =>
        [-h / 4, h / 4].map((y) => (
          <rect
            key={`${at}:${y}`}
            x={w * at - 9}
            y={y - 5}
            width={18}
            height={10}
            fill="#4a4a4a"
            stroke={DARK}
          />
        ))
      )}
    </>
  );
}

function Silo({ w, h }: ArtProps) {
  const r = h * 0.42;
  return (
    <>
      <Shadow w={w * 0.9} h={h * 0.8} />
      <rect x={-w / 2} y={-h * 0.4} width={w * 0.4} height={h * 0.8} fill="#8b9095" stroke={DARK} />
      {[w * 0.02, w * 0.33].map((x) => (
        <g key={x} stroke="#666b70" strokeWidth={1.5}>
          <circle cx={x} cy={0} r={r} fill="#c5c9cc" />
          <circle cx={x - r * 0.15} cy={-r * 0.15} r={r * 0.55} fill="#dde0e2" />
          <circle cx={x} cy={0} r={r * 0.15} fill="#8b9095" />
        </g>
      ))}
    </>
  );
}

function Parasol({ w, color }: ArtProps) {
  const r = w / 2;
  const wedge = (i: number) => {
    const a = (i * Math.PI) / 4;
    const b = a + Math.PI / 4;
    return `M 0 0 L ${r * Math.cos(a)} ${r * Math.sin(a)} L ${r * Math.cos(b)} ${r * Math.sin(b)} Z `;
  };
  return (
    <>
      <circle cx={3} cy={4} r={r} fill={DARK} fillOpacity={0.25} />
      <circle r={r * 0.96} fill="#f5efe2" />
      <path d={[0, 2, 4, 6].map(wedge).join('')} fill={color} />
    </>
  );
}

/** Lamp head over +X, like the 3D model. */
function StreetLamp({ w, h }: ArtProps) {
  return (
    <>
      <circle cx={w * 0.4} r={h * 0.9} fill="#ffdf8a" fillOpacity={0.45} />
      <path d={`M 0 0 H ${w * 0.4}`} stroke="#3a4045" strokeWidth={2} />
      <circle r={3.2} fill="#3a4045" />
      <rect
        x={w * 0.26}
        y={-3.5}
        width={w * 0.3}
        height={7}
        rx={2}
        fill="#ffe7ae"
        stroke="#3a4045"
      />
    </>
  );
}

export const BUILDING_ART = {
  house: House,
  villa: Villa,
  farmhouse: Farmhouse,
  station: Station,
  warehouse: Warehouse,
  engineShed: EngineShed,
  silo: Silo,
  parasol: Parasol,
  streetLamp: StreetLamp,
} satisfies Record<string, (props: ArtProps) => ReactElement>;
