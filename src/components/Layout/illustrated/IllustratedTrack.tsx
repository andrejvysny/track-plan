import { memo } from 'react';
import { buildRailsPathD } from '../../../geometry/trackPath2D';

const railsCache = new Map<string, string>();

const railsFor = (pathD: string) => {
  const cached = railsCache.get(pathD);
  if (cached !== undefined) return cached;
  const rails = buildRailsPathD(pathD);
  railsCache.set(pathD, rails);
  return rails;
};

/** Drawn for every piece before any sleepers, so ballast never covers a neighbour. */
export const TrackBallast = memo(function TrackBallast({ pathD }: { pathD: string }) {
  return (
    <>
      <path d={pathD} fill="none" stroke="#8a8173" strokeWidth={46} />
      <path d={pathD} fill="none" stroke="#a0978a" strokeWidth={41} />
    </>
  );
});

export const TrackRails = memo(function TrackRails({ pathD }: { pathD: string }) {
  const rails = railsFor(pathD);
  return (
    <>
      <path d={pathD} fill="none" stroke="#5a4a3c" strokeWidth={30} strokeDasharray="3.6 4.4" />
      <path d={rails} fill="none" stroke="#3f3a36" strokeWidth={3} />
      <path d={rails} fill="none" stroke="#c3bdb5" strokeWidth={1.3} />
    </>
  );
});
