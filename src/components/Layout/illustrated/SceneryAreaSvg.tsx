import { memo, useMemo } from 'react';
import type { SceneryArea } from '../../../types/scenery';
import type { Vec2 } from '../../../types/trackSystem';
import { flattenOutline, outlineD, polylineD } from '../../../geometry/outline';
import {
  batchPaths,
  canopyD,
  pointsAlong,
  scatterInside,
  seededRandom,
  stoneD,
} from '../../../geometry/scatter';
import { pointsToBounds } from '../../../geometry/geometryUtils';

const FOREST_TONES = ['#36552a', '#3f6130', '#476b36'];
const STONE_TONES = ['#b3b5b3', '#c9cbc8', '#dcdddb'];
const FOREST_SPACING_MM = 40;
const STONE_SPACING_MM = 30;
const FIELD_ROW_MM = 15;
const PLANK_WIDTH_MM = 140;

type DetailProps = { id: string; outline: Vec2[]; d: string };

function Forest({ id, outline, d }: DetailProps) {
  const { batches, accents, shadow } = useMemo(() => {
    const random = seededRandom(id);
    const rim = pointsAlong(outline, 34, true);
    const inside = scatterInside(outline, FOREST_SPACING_MM, random);
    const highlighted = inside.filter(() => random() < 0.07);
    return {
      shadow: rim.map((p) => canopyD({ x: p.x + 5, y: p.y + 7 }, 25, random)).join(' '),
      batches: batchPaths([...rim, ...inside], FOREST_TONES.length, random, (p) =>
        canopyD(p, 21 + random() * 9, random)
      ),
      accents: highlighted.map((p) => ({
        shadow: canopyD({ x: p.x + 5, y: p.y + 7 }, 35, random),
        crown: canopyD(p, 33, random),
        top: canopyD({ x: p.x - 5, y: p.y - 6 }, 17, random),
      })),
    };
  }, [id, outline]);

  return (
    <>
      <path d={shadow} fill="#000000" fillOpacity={0.22} />
      <path d={d} fill={FOREST_TONES[0]} />
      {batches.map((batch, i) => (
        <path
          key={i}
          d={batch}
          fill={FOREST_TONES[i]}
          stroke="#27401d"
          strokeWidth={2}
          strokeOpacity={0.6}
        />
      ))}
      <path d={accents.map((a) => a.shadow).join(' ')} fill="#000000" fillOpacity={0.28} />
      <path
        d={accents.map((a) => a.crown).join(' ')}
        fill="#456f36"
        stroke="#223a19"
        strokeWidth={2}
      />
      <path d={accents.map((a) => a.top).join(' ')} fill="#5f8a4b" fillOpacity={0.75} />
    </>
  );
}

function Rocks({ id, outline, d }: DetailProps) {
  const batches = useMemo(() => {
    const random = seededRandom(id);
    const points = [
      ...scatterInside(outline, STONE_SPACING_MM, random),
      ...pointsAlong(outline, 30, true),
    ];
    return batchPaths(points, STONE_TONES.length, random, (p) =>
      stoneD(p, 15 + random() * 13, random)
    );
  }, [id, outline]);
  return (
    <>
      <path d={d} fill="#bfc1be" />
      {batches.map((batch, i) => (
        <path
          key={i}
          d={batch}
          fill={STONE_TONES[i]}
          stroke="#8f9290"
          strokeWidth={1.2}
          strokeOpacity={0.7}
          strokeLinejoin="round"
        />
      ))}
    </>
  );
}

function Grass({ id, outline, d }: DetailProps) {
  const tufts = useMemo(() => {
    const random = seededRandom(id);
    return scatterInside(outline, 55, random)
      .map((p) => `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} l 3 -7 m 1 7 l 4 -5`)
      .join(' ');
  }, [id, outline]);
  return (
    <>
      <path d={d} fill="#a7be85" />
      <path d={tufts} fill="none" stroke="#7f9a5c" strokeWidth={1.4} />
    </>
  );
}

function Water({ id, outline, d }: DetailProps) {
  const ripples = useMemo(() => {
    const random = seededRandom(id);
    return scatterInside(outline, 90, random)
      .map((p) => `M ${(p.x - 14).toFixed(1)} ${p.y.toFixed(1)} q 7 -5 14 0 t 14 0`)
      .join(' ');
  }, [id, outline]);
  return (
    <>
      <path d={d} fill="#9fcbd8" stroke="#7fb0bf" strokeWidth={5} strokeLinejoin="round" />
      <path d={ripples} fill="none" stroke="#e6f5f9" strokeWidth={2} strokeOpacity={0.8} />
    </>
  );
}

/** Even-odd scanline fill: horizontal chords of the outline, `step` mm apart. */
function scanlines(outline: Vec2[], step: number): [Vec2, Vec2][] {
  const { minY, maxY } = pointsToBounds(outline);
  const chords: [Vec2, Vec2][] = [];
  for (let y = minY + step / 2; y < maxY; y += step) {
    const xs: number[] = [];
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length];
      if (a.y > y !== b.y > y) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
    });
    xs.sort((l, r) => l - r);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      chords.push([
        { x: xs[i], y },
        { x: xs[i + 1], y },
      ]);
    }
  }
  return chords;
}

/** Crop rows run parallel to the first edge, so the drawing direction aligns the field. */
function Field({ outline, d }: DetailProps) {
  const rows = useMemo(() => {
    const [a, b] = outline;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const local = outline.map((p) => ({ x: p.x * c + p.y * s, y: -p.x * s + p.y * c }));
    return scanlines(local, FIELD_ROW_MM)
      .map((chord) =>
        polylineD(
          chord.map((p) => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c })),
          false
        )
      )
      .join(' ');
  }, [outline]);
  return (
    <>
      <path d={d} fill="#a8a17c" stroke="#8d8763" strokeWidth={3} strokeLinejoin="round" />
      <path d={rows} fill="none" stroke="#2f5a22" strokeWidth={7} strokeDasharray="9 2.5" />
      <path d={rows} fill="none" stroke="#5f8f42" strokeWidth={2.5} strokeDasharray="6 5.5" />
    </>
  );
}

function Gravel({ id, outline, d }: DetailProps) {
  const pebbles = useMemo(() => {
    const random = seededRandom(id);
    return scatterInside(outline, 22, random)
      .map((p) => stoneD(p, 2 + random() * 2.5, random))
      .join(' ');
  }, [id, outline]);
  return (
    <>
      <path d={d} fill="#a59c8e" stroke="#8f8678" strokeWidth={2} />
      <path d={pebbles} fill="#c4bcae" />
    </>
  );
}

function WoodFloor({ id, outline, d }: DetailProps) {
  const clipId = `floor-${id}`;
  const { planks, joints } = useMemo(() => {
    const random = seededRandom(id);
    const { minX, minY, maxX, maxY } = pointsToBounds(outline);
    const tones = ['', '', ''];
    let seams = '';
    for (let y = minY; y < maxY; y += PLANK_WIDTH_MM) {
      let x = minX - random() * 900;
      while (x < maxX) {
        const length = 900 + random() * 500;
        const tone = Math.floor(random() * tones.length);
        tones[tone] +=
          `M ${x.toFixed(0)} ${y.toFixed(0)} h ${length.toFixed(0)} v ${PLANK_WIDTH_MM} h ${(-length).toFixed(0)} Z `;
        x += length;
        seams += `M ${x.toFixed(0)} ${y.toFixed(0)} v ${PLANK_WIDTH_MM} `;
      }
      seams += `M ${minX.toFixed(0)} ${y.toFixed(0)} H ${maxX.toFixed(0)} `;
    }
    return { planks: tones, joints: seams };
  }, [id, outline]);
  return (
    <>
      <clipPath id={clipId}>
        <path d={d} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        {planks.map((plank, i) => (
          <path key={i} d={plank} fill={['#a8968a', '#b0a094', '#9f8d80'][i]} />
        ))}
        <path d={joints} fill="none" stroke="#7d6c60" strokeWidth={2.5} strokeOpacity={0.6} />
      </g>
    </>
  );
}

function Asphalt({ d }: DetailProps) {
  return <path d={d} fill="#a3a3a3" stroke="#8e8e8e" strokeWidth={2} strokeLinejoin="round" />;
}

const RENDERERS = {
  forest: Forest,
  rock: Rocks,
  grass: Grass,
  field: Field,
  water: Water,
  gravel: Gravel,
  asphalt: Asphalt,
  woodFloor: WoodFloor,
};

export const SceneryAreaSvg = memo(function SceneryAreaSvg({ area }: { area: SceneryArea }) {
  const outline = useMemo(() => flattenOutline(area.points, area.smooth, true), [area]);
  const d = useMemo(() => outlineD(area.points, area.smooth, true), [area]);
  const Renderer = RENDERERS[area.material];
  return <Renderer id={area.id} outline={outline} d={d} />;
});
