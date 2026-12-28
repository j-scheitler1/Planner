import {
  HEART_FIELDS,
  PEOPLE,
  type Changes,
  type Person,
  type Tile,
} from '../../../shared/planner.ts';
import { Icon } from '../ui/icons.tsx';

interface HeartButtonProps {
  tile: Tile;
  me: Person | null;
  onChange(changes: Changes<'tiles'>): void;
}

/** Shows a heart for each person who wants to do this, and adds or removes one's own. */
export function HeartButton({ tile, me, onChange }: HeartButtonProps) {
  if (!me) return null;
  const isHearted = tile[HEART_FIELDS[me]];
  const fans = PEOPLE.filter(({ id }) => tile[HEART_FIELDS[id]]);

  return (
    <button
      type="button"
      className="tile-hearts"
      aria-label={`Heart ${tile.title}`}
      aria-pressed={isHearted}
      title={isHearted ? 'Remove your heart' : 'I want to do this'}
      onClick={() => onChange({ [HEART_FIELDS[me]]: !isHearted })}
    >
      {fans.map(({ id }) => (
        <span key={id} data-person={id}>
          <Icon name="heart" />
        </span>
      ))}
      {!isHearted && <Icon name="heart" />}
    </button>
  );
}
