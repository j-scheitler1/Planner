/** Draws the hand-drawn outlines: two slightly different passes of a pencil round a box. */

const PASSES = 2;

/** A small seeded generator, so that an outline looks the same every time it is drawn. */
function createRandom(seed: number): () => number {
  let state = seed + 1;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

export function sketchBoxPath(width: number, height: number, wobble: number, seed: number): string {
  const random = createRandom(seed * 7_919);
  const shift = () => (random() - 0.5) * 2 * wobble;
  const corners = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ] as const;

  const drawSide = (_: unknown, side: number) => {
    const [startX, startY] = corners[side % 4]!;
    const [endX, endY] = corners[(side + 1) % 4]!;
    const points = [
      [startX + shift(), startY + shift()],
      [(startX + endX) / 2 + shift(), (startY + endY) / 2 + shift()],
      [endX + shift(), endY + shift()],
    ].map((point) => point.map((value) => value.toFixed(1)).join(' '));
    return `M${points[0]}Q${points[1]} ${points[2]}`;
  };
  return Array.from({ length: PASSES * 4 }, drawSide).join('');
}
