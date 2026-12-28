import { useEffect, useRef } from 'react';
import type { Status, Tile } from '../../../shared/planner.ts';
import { throwConfetti } from './confetti.ts';

/** Celebrates whenever either person moves a tile to Completed. */
export function useConfetti(tiles: Tile[]): void {
  const previousRef = useRef<ReadonlyMap<string, Status>>(new Map());

  useEffect(() => {
    const previous = previousRef.current;
    const isNewlyCompleted = ({ id, status }: Tile) =>
      status === 'completed' && previous.has(id) && previous.get(id) !== 'completed';
    if (tiles.some(isNewlyCompleted)) throwConfetti();
    previousRef.current = new Map(tiles.map(({ id, status }) => [id, status]));
  }, [tiles]);
}
