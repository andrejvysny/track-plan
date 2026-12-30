import { memo } from 'react';
import type { BasePlaneBoard } from '../../../types/layout';
import { boardPathD } from '../../../utils/shapeGeometry';

type BoardsProps = { boards: BasePlaneBoard[]; clipPathId: string };

export const IllustratedBoards = memo(function IllustratedBoards({
  boards,
  clipPathId,
}: BoardsProps) {
  return (
    <g pointerEvents="none">
      <clipPath id={clipPathId}>
        {boards.map((board) => (
          <path key={board.id} d={boardPathD(board)} />
        ))}
      </clipPath>
      {boards.map((board) => (
        <path
          key={board.id}
          d={boardPathD(board)}
          transform="translate(14 18)"
          fill="#000000"
          fillOpacity={0.3}
        />
      ))}
      {boards.map((board) => (
        <path key={board.id} d={boardPathD(board)} fill="#9db67c" />
      ))}
    </g>
  );
});

export const BoardOutlines = memo(function BoardOutlines({ boards }: { boards: BasePlaneBoard[] }) {
  return (
    <g pointerEvents="none">
      {boards.map((board) => (
        <path
          key={board.id}
          d={boardPathD(board)}
          fill="none"
          stroke="#1c2414"
          strokeWidth={5}
          strokeLinejoin="round"
        />
      ))}
    </g>
  );
});
