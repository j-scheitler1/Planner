import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { listenForGestures } from './gestures.ts';
import type { Viewport } from './viewport.ts';

interface CanvasProps {
  viewport: Viewport;
  children: ReactNode;
}

/** An open surface to pan and zoom. Give it a new key when switching to another viewport. */
export function Canvas({ viewport, children }: CanvasProps) {
  const canvasRef = useRef<HTMLElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => viewport.attach(boardRef.current!), [viewport]);
  useEffect(() => listenForGestures(canvasRef.current!, viewport), [viewport]);

  return (
    <main
      ref={canvasRef}
      className="canvas"
      onFocus={({ target }) => {
        // Only for keyboard focus: a click shouldn't make the board jump.
        if (target.matches(':focus-visible')) viewport.reveal(target);
      }}
    >
      <div ref={boardRef} className="canvas-board">
        {children}
      </div>
    </main>
  );
}
