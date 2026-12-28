import { IconButton } from '../ui/IconButton.tsx';

interface PlaceInColumnProps {
  index: number;
  count: number;
  columnTitle: string;
  onMove(newIndex: number): void;
}

/** Reorders without dragging, so that it also works from the keyboard. */
export function PlaceInColumn({ index, count, columnTitle, onMove }: PlaceInColumnProps) {
  return (
    <div className="place-in-column">
      <span>
        {index + 1} of {count} in {columnTitle}
      </span>
      <IconButton
        icon="up"
        label="Move up"
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
      />
      <IconButton
        icon="down"
        label="Move down"
        disabled={index === count - 1}
        onClick={() => onMove(index + 1)}
      />
    </div>
  );
}
