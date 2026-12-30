import type { ReactElement } from 'react';
import type { ArtProps } from './buildingArt';

const DARK = '#20242a';
const GLASS = '#27323b';

type BodyProps = { w: number; h: number; fill: string; rx?: number; x?: number };

function Body({ w, h, fill, rx = 4, x = 0 }: BodyProps) {
  return (
    <>
      <rect x={x - w / 2 + 3} y={-h / 2 + 4} width={w} height={h} rx={rx} fillOpacity={0.3} />
      <rect
        x={x - w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={rx}
        fill={fill}
        stroke={DARK}
        strokeWidth={1}
      />
    </>
  );
}

// Road vehicles face +X.
function Car({ w, h, color }: ArtProps) {
  return (
    <>
      <Body w={w} h={h} fill={color} rx={6} />
      <rect x={-w * 0.3} y={-h * 0.38} width={w * 0.52} height={h * 0.76} rx={4} fill={GLASS} />
      <rect x={-w * 0.2} y={-h * 0.36} width={w * 0.28} height={h * 0.72} rx={2} fill={color} />
    </>
  );
}

function Van({ w, h, color }: ArtProps) {
  return (
    <>
      <Body w={w} h={h} fill={color} rx={4} />
      <rect x={w * 0.2} y={-h * 0.4} width={w * 0.12} height={h * 0.8} rx={2} fill={GLASS} />
    </>
  );
}

function Truck({ w, h, color }: ArtProps) {
  return (
    <>
      <Body w={w * 0.74} h={h} x={-w * 0.13} fill="#e3e3df" rx={1} />
      <Body w={w * 0.22} h={h * 0.92} x={w * 0.38} fill={color} rx={3} />
      <rect x={w * 0.42} y={-h * 0.38} width={w * 0.04} height={h * 0.76} fill={GLASS} />
    </>
  );
}

function Bus({ w, h, color }: ArtProps) {
  return (
    <>
      <Body w={w} h={h} fill={color} rx={4} />
      <rect x={w * 0.44} y={-h * 0.4} width={w * 0.04} height={h * 0.8} fill={GLASS} />
      {[-0.25, 0.15].map((at) => (
        <rect
          key={at}
          x={w * at}
          y={-h * 0.22}
          width={w * 0.12}
          height={h * 0.44}
          rx={2}
          fill="#ffffff"
          fillOpacity={0.6}
        />
      ))}
    </>
  );
}

function Buffers({ w, h }: { w: number; h: number }) {
  const d = [-1, 1]
    .flatMap((end) => [-1, 1].map((side) => `M ${(end * w) / 2} ${side * h * 0.28} h ${-end * 7} `))
    .join('');
  return <path d={d} stroke={DARK} strokeWidth={4} />;
}

function SteamLoco({ w, h }: ArtProps) {
  return (
    <>
      <Buffers w={w} h={h} />
      <Body w={w * 0.3} h={h * 0.9} x={-w * 0.32} fill="#23262a" rx={2} />
      <rect x={-w * 0.43} y={-h * 0.32} width={w * 0.2} height={h * 0.64} fill="#0d0e10" />
      <Body w={w * 0.58} h={h * 0.72} x={w * 0.18} fill="#2c3035" rx={3} />
      <rect x={-w * 0.06} y={-h * 0.28} width={w * 0.5} height={h * 0.56} rx={9} fill="#454b52" />
      <Body w={w * 0.16} h={h} x={-w * 0.08} fill="#32373d" rx={2} />
      <circle cx={w * 0.36} r={h * 0.15} fill="#0d0e10" stroke="#6b7279" strokeWidth={2} />
      <circle cx={w * 0.2} r={h * 0.13} fill="#5b626a" />
      <circle cx={w * 0.1} r={h * 0.1} fill="#a98a3c" />
    </>
  );
}

function DieselLoco({ w, h, color }: ArtProps) {
  return (
    <>
      <Buffers w={w} h={h} />
      <Body w={w - 12} h={h} fill={color} rx={5} />
      <rect x={-w * 0.32} y={-h * 0.36} width={w * 0.64} height={h * 0.72} fill="#8b9095" />
      {[-0.2, 0, 0.2].map((at) => (
        <circle key={at} cx={w * at} r={h * 0.23} fill="#5d6369" stroke="#3b4045" />
      ))}
      <path
        d={`M ${w * 0.42} ${-h * 0.4} V ${h * 0.4} M ${-w * 0.42} ${-h * 0.4} V ${h * 0.4}`}
        stroke={GLASS}
        strokeWidth={5}
      />
    </>
  );
}

function Coach({ w, h, color }: ArtProps) {
  return (
    <>
      <Buffers w={w} h={h} />
      <Body w={w - 12} h={h} fill={color} rx={3} />
      <rect
        x={-w / 2 + 8}
        y={-h * 0.26}
        width={w - 16}
        height={h * 0.52}
        fill="#ffffff"
        fillOpacity={0.22}
      />
      {[-0.36, -0.18, 0, 0.18, 0.36].map((at) => (
        <rect key={at} x={w * at - 6} y={-3} width={12} height={6} fill={DARK} fillOpacity={0.55} />
      ))}
    </>
  );
}

function OpenWagon({ w, h }: ArtProps) {
  const heaps = [-0.27, 0, 0.27];
  return (
    <>
      <Buffers w={w} h={h} />
      <Body w={w - 12} h={h} fill="#6b3a26" rx={1} />
      <rect x={-w / 2 + 10} y={-h / 2 + 4} width={w - 20} height={h - 8} fill="#141414" />
      {heaps.map((at) => (
        <ellipse key={at} cx={w * at} rx={w * 0.12} ry={h * 0.28} fill="#303030" />
      ))}
    </>
  );
}

function TankWagon({ w, h, color }: ArtProps) {
  return (
    <>
      <Buffers w={w} h={h} />
      <Body w={w - 12} h={h * 0.6} fill="#3b3f44" rx={1} />
      <Body w={w - 22} h={h * 0.86} fill={color} rx={11} />
      <rect
        x={-w / 2 + 16}
        y={-h * 0.26}
        width={w - 32}
        height={h * 0.2}
        rx={3}
        fill="#ffffff"
        fillOpacity={0.55}
      />
      <circle r={h * 0.15} fill="#777d83" stroke={DARK} />
    </>
  );
}

export const VEHICLE_ART = {
  car: Car,
  van: Van,
  truck: Truck,
  bus: Bus,
  steamLoco: SteamLoco,
  dieselLoco: DieselLoco,
  coach: Coach,
  openWagon: OpenWagon,
  tankWagon: TankWagon,
} satisfies Record<string, (props: ArtProps) => ReactElement>;
