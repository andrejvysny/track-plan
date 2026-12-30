import { memo, useMemo } from 'react';
import type { SceneryPath } from '../../../types/scenery';
import { flattenOutline, outlineD } from '../../../geometry/outline';
import { canopyD, pointsAlong, seededRandom } from '../../../geometry/scatter';

type StripProps = { path: SceneryPath; d: string };

const line = { fill: 'none', strokeLinejoin: 'round' } as const;

function Road({ path, d }: StripProps) {
  const w = path.widthMm;
  return (
    <>
      <path d={d} {...line} stroke="#a3a3a3" strokeWidth={w} strokeLinecap="round" />
      <path
        d={d}
        {...line}
        stroke="#f4f4f2"
        strokeWidth={Math.max(1.5, w * 0.03)}
        strokeDasharray={`${w * 0.28} ${w * 0.28}`}
      />
    </>
  );
}

function River({ path, d }: StripProps) {
  const ripples = useMemo(() => {
    const random = seededRandom(path.id);
    const points = pointsAlong(flattenOutline(path.points, path.smooth, false), 70, false);
    return points
      .map(({ x, y, angle }) => {
        const side = (random() - 0.5) * path.widthMm * 0.6;
        const px = x - Math.sin(angle) * side;
        const py = y + Math.cos(angle) * side;
        const dx = Math.cos(angle) * 13;
        const dy = Math.sin(angle) * 13;
        return `M ${(px - dx).toFixed(1)} ${(py - dy).toFixed(1)} L ${(px + dx).toFixed(1)} ${(py + dy).toFixed(1)}`;
      })
      .join(' ');
  }, [path]);
  return (
    <>
      <path d={d} {...line} stroke="#7fb0bf" strokeWidth={path.widthMm + 5} />
      <path d={d} {...line} stroke="#9fcbd8" strokeWidth={path.widthMm} />
      <path d={ripples} fill="none" stroke="#eaf7fa" strokeWidth={2.5} strokeLinecap="round" />
    </>
  );
}

function Hedge({ path }: StripProps) {
  const foliage = useMemo(() => {
    const random = seededRandom(path.id);
    return pointsAlong(flattenOutline(path.points, path.smooth, false), path.widthMm * 0.6, false)
      .map((p) => canopyD(p, path.widthMm * 0.6, random))
      .join(' ');
  }, [path]);
  return <path d={foliage} fill="#4d7238" stroke="#2f4a22" strokeWidth={1} />;
}

function Bridge({ path, d }: StripProps) {
  const w = path.widthMm;
  return (
    <>
      <path d={d} {...line} stroke="#000000" strokeOpacity={0.25} strokeWidth={w + 16} />
      <path d={d} {...line} stroke="#5d5b56" strokeWidth={w + 4} />
      <path d={d} {...line} stroke="#8f8c85" strokeWidth={w - 6} />
    </>
  );
}

function Fence({ path, d }: StripProps) {
  const w = path.widthMm;
  return (
    <>
      <path d={d} {...line} stroke="#5b4a36" strokeWidth={w * 0.5} />
      <path d={d} {...line} stroke="#5b4a36" strokeWidth={w * 1.6} strokeDasharray={`${w} 22`} />
    </>
  );
}

function Window({ path, d }: StripProps) {
  const w = path.widthMm;
  return (
    <>
      <path d={d} {...line} stroke="#8b9298" strokeWidth={w} />
      <path d={d} {...line} stroke="#e5e9ec" strokeWidth={w - 8} />
      <path d={d} {...line} stroke="#8b9298" strokeWidth={w * 0.3} />
      <path d={d} {...line} stroke="#f8fbfd" strokeWidth={w * 0.3 - 6} />
    </>
  );
}

function Plain({ path, d }: StripProps) {
  if (path.material === 'platform') {
    return (
      <>
        <path d={d} {...line} stroke="#7d7d7d" strokeWidth={path.widthMm} />
        <path d={d} {...line} stroke="#f0f0ee" strokeWidth={path.widthMm - 2} />
        <path d={d} {...line} stroke="#b9b9b9" strokeWidth={path.widthMm - 6} />
      </>
    );
  }
  if (path.material === 'wall') {
    return <path d={d} fill="none" stroke="#3a3a3a" strokeWidth={path.widthMm} />;
  }
  return <path d={d} {...line} stroke="#b9ad93" strokeWidth={path.widthMm} strokeLinecap="round" />;
}

const RENDERERS = {
  road: Road,
  river: River,
  hedge: Hedge,
  bridge: Bridge,
  fence: Fence,
  window: Window,
  footpath: Plain,
  platform: Plain,
  wall: Plain,
};

export const SceneryPathSvg = memo(function SceneryPathSvg({ path }: { path: SceneryPath }) {
  const d = useMemo(() => outlineD(path.points, path.smooth, false), [path]);
  const Renderer = RENDERERS[path.material];
  return <Renderer path={path} d={d} />;
});
