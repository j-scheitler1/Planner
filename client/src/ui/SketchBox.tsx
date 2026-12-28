import { sketchBoxPath } from './sketch.ts';

const VARIANTS = 6;
const SHAPES = {
  tile: { width: 250, height: 90, wobble: 2 },
  column: { width: 280, height: 600, wobble: 2.5 },
};

type Shape = keyof typeof SHAPES;

function drawVariants(shape: Shape): string[] {
  const { width, height, wobble } = SHAPES[shape];
  return Array.from({ length: VARIANTS }, (_, seed) => sketchBoxPath(width, height, wobble, seed));
}

const PATHS: Record<Shape, string[]> = {
  tile: drawVariants('tile'),
  column: drawVariants('column'),
};

interface SketchBoxProps {
  shape: Shape;
  /** Decides which outline is used, so each item keeps its own. */
  seed: string;
}

/** A sketchy outline that stretches to fill its positioned parent. */
export function SketchBox({ shape, seed }: SketchBoxProps) {
  const { width, height } = SHAPES[shape];
  const variant = [...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0) % VARIANTS;
  return (
    <svg
      className="sketch-box"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={PATHS[shape][variant]} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
