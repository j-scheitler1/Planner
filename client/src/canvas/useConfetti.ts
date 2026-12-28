import { useEffect, useRef } from 'react';
import type { Tile } from '../../../shared/planner.ts';
import { throwConfetti } from './confetti.ts';

/** Celebrates whenever either person completes a tile or reveals a surprise. */
export function useConfetti(tiles: Tile[]): void {
  const previousRef = useRef<ReadonlyMap<string, Tile>>(new Map());

  useEffect(() => {
    const previous = previousRef.current;
    const isWorthCelebrating = ({ id, status, surpriseBy }: Tile) => {
      const before = previous.get(id);
      if (!before) return false;
      const isNewlyCompleted = status === 'completed' && before.status !== 'completed';
      const isNewlyRevealed = surpriseBy === null && before.surpriseBy !== null;
      return isNewlyCompleted || isNewlyRevealed;
    };
    if (tiles.some(isWorthCelebrating)) throwConfetti();
    previousRef.current = new Map(tiles.map((tile) => [tile.id, tile]));
  }, [tiles]);
}
