import type { PointerEvent } from 'react';
import { useFreeDrag } from '../canvas/useFreeDrag.ts';
import type { Point, Viewport } from '../canvas/viewport.ts';

/** Moves one column on its own, held by its heading or any empty part of it. */
export function useColumnDrag(viewport: Viewport, shift: Point, onMove: (shift: Point) => void) {
  const startDrag = useFreeDrag(viewport, shift, onMove);
  return (event: PointerEvent<HTMLElement>) => {
    const isOnContent = (event.target as Element).closest('button, input, [data-tile]');
    if (!isOnContent) startDrag(event);
  };
}
