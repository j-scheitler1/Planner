import { STICKER_NAMES, type StickerName } from '../../../shared/planner.ts';
import { Doodle } from './Doodle.tsx';

export const STICKER_TRAY_ID = 'sticker-tray';

/** The stickers to choose from. A popover, so the browser closes it on Escape or a tap outside. */
export function StickerTray({ onAdd }: { onAdd(name: StickerName): void }) {
  return (
    <div
      id={STICKER_TRAY_ID}
      className="sticker-tray"
      popover="auto"
      role="group"
      aria-label="Stickers"
    >
      {STICKER_NAMES.map((name) => (
        <button
          key={name}
          type="button"
          aria-label={`Add a ${name} sticker`}
          popoverTarget={STICKER_TRAY_ID}
          popoverTargetAction="hide"
          onClick={() => onAdd(name)}
        >
          <Doodle name={name} />
        </button>
      ))}
    </div>
  );
}
