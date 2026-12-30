import type { CanvasShape } from '../../../types/layout';
import { getDimensionGeometry } from '../../../utils/shapeGeometry';

const MIN_FONT_MM = 9;
const MAX_FONT_MM = 60;

const formatCentimeters = (mm: number) => `${Math.round(mm) / 10} cm`;

/** Room-scale annotation: dimensions in cm with text sized to the measured span. */
export function PlanAnnotation({ shape, ink }: { shape: CanvasShape; ink: string }) {
  if (shape.type === 'line') {
    const { x1, y1, x2, y2 } = shape;
    return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={ink} strokeWidth={3} />;
  }

  if (shape.type === 'dimension') {
    const { offsetStart: a, offsetEnd: b, normal } = getDimensionGeometry(shape);
    const font = Math.min(MAX_FONT_MM, Math.max(MIN_FONT_MM, shape.length * 0.02));
    const tick = font * 0.5;
    const flipped = shape.rotationDeg > 90 || shape.rotationDeg <= -90;
    const ticks = [a, b]
      .map((p) => {
        const dx = normal.x * tick;
        const dy = normal.y * tick;
        return `M ${p.x - dx} ${p.y - dy} L ${p.x + dx} ${p.y + dy}`;
      })
      .join(' ');
    return (
      <>
        <path
          d={`M ${a.x} ${a.y} L ${b.x} ${b.y} ${ticks}`}
          stroke={ink}
          strokeWidth={Math.max(1, font * 0.08)}
          fill="none"
        />
        <text
          transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${shape.rotationDeg + (flipped ? 180 : 0)})`}
          y={-font * 0.35}
          textAnchor="middle"
          fontFamily="Inter, Segoe UI, sans-serif"
          fontSize={font}
          fill={ink}
        >
          {shape.label ?? formatCentimeters(shape.length)}
        </text>
      </>
    );
  }

  const transform = `translate(${shape.x} ${shape.y}) rotate(${shape.rotationDeg})`;
  if (shape.type === 'text') {
    return (
      <text
        transform={transform}
        textAnchor="middle"
        dominantBaseline="middle"
        fontFamily="Inter, Segoe UI, sans-serif"
        fontSize={shape.fontSize}
        fill={ink}
      >
        {shape.text}
      </text>
    );
  }

  if (shape.type === 'circle') {
    return (
      <circle transform={transform} r={shape.width / 2} fill="none" stroke={ink} strokeWidth={3} />
    );
  }

  const height = shape.height ?? shape.width;
  return (
    <rect
      transform={transform}
      x={-shape.width / 2}
      y={-height / 2}
      width={shape.width}
      height={height}
      fill="none"
      stroke={ink}
      strokeWidth={3}
    />
  );
}
