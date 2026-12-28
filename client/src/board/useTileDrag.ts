import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ignoreNextClick } from '../canvas/ignoreNextClick.ts';
import type { Point, Viewport } from '../canvas/viewport.ts';
import { waitForDrag } from '../canvas/waitForDrag.ts';

/** Holding a tile this close to the edge of the screen pans the board. */
const MAX_EDGE_SIZE = 70;
const EDGE_SHARE = 0.12;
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

/** Drags tiles and goals with a mouse, or with a finger after holding it still. Calls onDrop when one is released over the board. */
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

      function pickUp() {
        viewport.isHeld = true;
        ghost = createGhost(element, viewport.getZoom());
        frame = requestAnimationFrame(panNearEdges);
        update();
      }

      function stop() {
        listeners.abort();
        viewport.isHeld = false;
        cancelAnimationFrame(frame);
        ghost?.remove();
        stopRef.current = undefined;
        setDrag(null);
      }

      function move(moveEvent: PointerEvent) {
        if (moveEvent.pointerId !== event.pointerId) return;
        pointer = { x: moveEvent.clientX, y: moveEvent.clientY };
        if (ghost) update();
      }

      function release(upEvent: PointerEvent) {
        if (upEvent.pointerId !== event.pointerId) return;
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

      waitForDrag(event.nativeEvent, signal, { onStart: pickUp, onGiveUp: stop });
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
  const edge = Math.min(MAX_EDGE_SIZE, size * EDGE_SHARE);
  const fromEnd = size - position;
  if (position < edge) return EDGE_PAN_SPEED * Math.min(1, 1 - position / edge);
  if (fromEnd < edge) return -EDGE_PAN_SPEED * Math.min(1, 1 - fromEnd / edge);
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
