import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { Point, Viewport } from '../canvas/viewport.ts';

/** Moving less than this counts as a click. */
const DRAG_THRESHOLD = 5;
/** Holding a tile this close to the edge of the screen pans the board. */
const EDGE_SIZE = 70;
const EDGE_PAN_SPEED = 16;
const SNAP_MS = 160;

export interface DropTarget {
  columnKey: string;
  /** Where the tile would land, counted without the tile itself. */
  index: number;
}

export interface TileDrag extends DropTarget {
  tileId: string;
}

/** Drags tiles and goals with the mouse. Calls onDrop when one is released over the board. */
export function useTileDrag(
  viewport: Viewport,
  onDrop: (tileId: string, target: DropTarget) => void,
) {
  const [drag, setDrag] = useState<TileDrag | null>(null);
  const stopRef = useRef<() => void>(undefined);
  const onDropRef = useRef(onDrop);

  useEffect(() => {
    onDropRef.current = onDrop;
  });
  useEffect(() => () => stopRef.current?.(), []);

  // Stays the same function between renders, so unchanged tiles aren't drawn again.
  const startDrag = useCallback(
    (event: ReactPointerEvent<HTMLElement>, tileId: string) => {
      if (event.button !== 0) return;
      const element = event.currentTarget;
      const start = { x: event.clientX, y: event.clientY };
      let pointer = start;
      let ghost: HTMLElement | null = null;
      let target: DropTarget | null = null;
      let frame = 0;

      const listeners = new AbortController();
      const { signal } = listeners;

      function update() {
        ghost!.style.translate = `${pointer.x - start.x}px ${pointer.y - start.y}px`;
        const next = findDropTarget(pointer, tileId);
        if (next?.columnKey === target?.columnKey && next?.index === target?.index) return;
        target = next;
        setDrag(target && { tileId, ...target });
      }

      function panNearEdges() {
        const deltaX = edgePan(pointer.x, window.innerWidth);
        const deltaY = edgePan(pointer.y, window.innerHeight);
        if (deltaX !== 0 || deltaY !== 0) {
          viewport.panBy(deltaX, deltaY);
          update();
        }
        frame = requestAnimationFrame(panNearEdges);
      }

      function stop() {
        listeners.abort();
        cancelAnimationFrame(frame);
        ghost?.remove();
        stopRef.current = undefined;
        setDrag(null);
      }

      function move(moveEvent: PointerEvent) {
        pointer = { x: moveEvent.clientX, y: moveEvent.clientY };
        if (!ghost) {
          if (Math.hypot(pointer.x - start.x, pointer.y - start.y) < DRAG_THRESHOLD) return;
          ghost = createGhost(element, viewport.getZoom());
          frame = requestAnimationFrame(panNearEdges);
        }
        update();
      }

      function release() {
        const releasedFrom = ghost?.getBoundingClientRect();
        const landing = target;
        stop();
        if (!releasedFrom) return;
        ignoreNextClick();
        if (landing) onDropRef.current(tileId, landing);
        snapIntoPlace(tileId, releasedFrom, viewport.getZoom());
      }

      function cancelWithEscape(keyEvent: KeyboardEvent) {
        if (keyEvent.key === 'Escape') stop();
      }

      window.addEventListener('pointermove', move, { signal });
      window.addEventListener('pointerup', release, { signal });
      window.addEventListener('pointercancel', stop, { signal });
      window.addEventListener('blur', stop, { signal });
      window.addEventListener('keydown', cancelWithEscape, { signal });
      stopRef.current = stop;
    },
    [viewport],
  );

  return { drag, startDrag };
}

/** Finds the column under the pointer, or else the nearest one. */
function findDropTarget(pointer: Point, tileId: string): DropTarget | null {
  let nearest: { element: HTMLElement; distance: number } | null = null;
  for (const element of document.querySelectorAll<HTMLElement>('[data-column]')) {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    const distance = Math.hypot(
      Math.max(left - pointer.x, pointer.x - right, 0),
      Math.max(top - pointer.y, pointer.y - bottom, 0),
    );
    // Where columns overlap, the later one is drawn on top.
    if (!nearest || distance <= nearest.distance) nearest = { element, distance };
  }
  if (!nearest) return null;

  const others = [...nearest.element.querySelectorAll<HTMLElement>('[data-tile]')].filter(
    (tile) => tile.dataset.tile !== tileId,
  );
  const below = others.findIndex((tile) => {
    const { top, height } = tile.getBoundingClientRect();
    return pointer.y < top + height / 2;
  });
  return {
    columnKey: nearest.element.dataset.column!,
    index: below === -1 ? others.length : below,
  };
}

function edgePan(position: number, size: number): number {
  if (position < EDGE_SIZE) return EDGE_PAN_SPEED * Math.min(1, 1 - position / EDGE_SIZE);
  const fromEnd = size - position;
  if (fromEnd < EDGE_SIZE) return -EDGE_PAN_SPEED * Math.min(1, 1 - fromEnd / EDGE_SIZE);
  return 0;
}

/** A copy of the tile that follows the mouse above everything else. */
function createGhost(tile: HTMLElement, zoom: number): HTMLElement {
  const { left, top } = tile.getBoundingClientRect();
  const ghost = tile.cloneNode(true) as HTMLElement;
  ghost.classList.add('tile-ghost');
  ghost.setAttribute('aria-hidden', 'true');
  delete ghost.dataset.tile;
  Object.assign(ghost.style, {
    left: `${left}px`,
    top: `${top}px`,
    width: `${tile.offsetWidth}px`,
    scale: String(zoom),
  });
  document.body.append(ghost);
  return ghost;
}

/** Releasing the mouse also clicks the tile, which would open its details. */
function ignoreNextClick(): void {
  const ignore = (event: Event) => event.stopPropagation();
  window.addEventListener('click', ignore, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', ignore, { capture: true }));
}

function snapIntoPlace(tileId: string, from: DOMRect, zoom: number): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  requestAnimationFrame(() => {
    const tile = document.querySelector(`[data-tile="${tileId}"]`);
    if (!tile) return;
    const to = tile.getBoundingClientRect();
    const offset = `${(from.left - to.left) / zoom}px ${(from.top - to.top) / zoom}px`;
    tile.animate({ translate: [offset, '0 0'] }, { duration: SNAP_MS, easing: 'ease-out' });
  });
}
