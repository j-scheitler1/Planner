import { useEffect, useState, type KeyboardEvent } from 'react';
import type { Sticker } from '../../../shared/planner.ts';
import { toTranslate, useFreeDrag } from '../canvas/useFreeDrag.ts';
import type { Point, Viewport } from '../canvas/viewport.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { Doodle } from './Doodle.tsx';

const MAX_TILT_DEGREES = 14;
const KEY_STEP = 20;
const ARROW_STEPS: Record<string, Point> = {
  ArrowLeft: { x: -KEY_STEP, y: 0 },
  ArrowRight: { x: KEY_STEP, y: 0 },
  ArrowUp: { x: 0, y: -KEY_STEP },
  ArrowDown: { x: 0, y: KEY_STEP },
};

interface StickerLayerProps {
  /** Those of the page on screen. */
  stickers: Sticker[];
  viewport: Viewport;
  onMove(id: string, place: Point): void;
  onRemove(id: string): void;
}

/** Stickers lie on top of the board. Pressing one shows the button that removes it. */
export function StickerLayer({ stickers, viewport, onMove, onRemove }: StickerLayerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedId) return;
    const deselect = ({ target }: PointerEvent) => {
      if (!(target as Element).closest('[data-sticker]')) setSelectedId(null);
    };
    window.addEventListener('pointerdown', deselect);
    return () => window.removeEventListener('pointerdown', deselect);
  }, [selectedId]);

  return stickers.map((sticker) => (
    <PlacedSticker
      key={sticker.id}
      sticker={sticker}
      viewport={viewport}
      isSelected={sticker.id === selectedId}
      onSelect={() => setSelectedId(sticker.id === selectedId ? null : sticker.id)}
      onMove={(place) => onMove(sticker.id, place)}
      onRemove={() => onRemove(sticker.id)}
    />
  ));
}

interface PlacedStickerProps {
  sticker: Sticker;
  viewport: Viewport;
  isSelected: boolean;
  onSelect(): void;
  onMove(place: Point): void;
  onRemove(): void;
}

function PlacedSticker(props: PlacedStickerProps) {
  const { sticker, viewport, isSelected, onSelect, onMove, onRemove } = props;
  const startDrag = useFreeDrag(viewport, sticker, onMove);

  const handleKey = (event: KeyboardEvent) => {
    const step = ARROW_STEPS[event.key];
    if (step) onMove({ x: sticker.x + step.x, y: sticker.y + step.y });
    else if (event.key === 'Delete' || event.key === 'Backspace') onRemove();
    else return;
    event.preventDefault();
  };

  return (
    <div
      className="sticker"
      data-sticker={sticker.id}
      style={{ translate: toTranslate(sticker) }}
      onPointerDown={startDrag}
    >
      <button
        type="button"
        className="sticker-doodle"
        aria-label={`${sticker.name} sticker`}
        aria-expanded={isSelected}
        style={{ rotate: `${tiltOf(sticker.id)}deg` }}
        onClick={onSelect}
        onKeyDown={handleKey}
      >
        <Doodle name={sticker.name} />
      </button>
      {isSelected && (
        <IconButton
          icon="close"
          label={`Remove the ${sticker.name} sticker`}
          className="sticker-remove"
          onClick={onRemove}
        />
      )}
    </div>
  );
}

/** Tilts each sticker a little, always the same way, as if stuck on by hand. */
function tiltOf(id: string): number {
  const share = Number.parseInt(id.slice(0, 2), 16) / 255;
  return (share * 2 - 1) * MAX_TILT_DEGREES;
}
