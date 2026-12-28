import { useEffect } from 'react';
import type { PageName } from '../../../shared/planner.ts';
import type { CursorSharing } from '../data/cursorSharing.ts';
import type { Point, Viewport } from './viewport.ts';

/** Tells the other person where this person is pointing on the current page. */
export function useShareCursor(
  cursors: CursorSharing,
  viewport: Viewport,
  year: number,
  page: PageName,
): void {
  useEffect(() => {
    let pointer: Point | null = null;
    const share = () => {
      if (pointer) cursors.share({ year, page, ...viewport.toBoard(pointer) });
    };
    const move = ({ clientX, clientY }: PointerEvent) => {
      pointer = { x: clientX, y: clientY };
      share();
    };
    const leave = () => {
      pointer = null;
      cursors.share(null);
    };

    window.addEventListener('pointermove', move);
    document.documentElement.addEventListener('pointerleave', leave);
    // Panning and zooming put a still pointer over a different part of the board.
    const stopWatchingView = viewport.subscribe(share);
    return () => {
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      stopWatchingView();
      leave();
    };
  }, [cursors, viewport, year, page]);
}
