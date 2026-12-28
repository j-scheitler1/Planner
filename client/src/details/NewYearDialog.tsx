import { useState } from 'react';
import { isUnfinished, type ActivityType, type Tile } from '../../../shared/planner.ts';
import { monthName, statusName, typeName } from '../board/boards.ts';
import { api } from '../data/api.ts';
import { Dialog } from '../ui/Dialog.tsx';

interface NewYearDialogProps {
  previousYear: number;
  /** The previous year's tiles and activity types. */
  tiles: Tile[];
  types: ActivityType[];
  onStarted(year: number): void;
  onClose(): void;
}

export function NewYearDialog(props: NewYearDialogProps) {
  const { previousYear, tiles, types, onStarted, onClose } = props;
  const [chosenIds, setChosenIds] = useState<ReadonlySet<string>>(new Set());
  const [isStarting, setIsStarting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const newYear = previousYear + 1;
  const unfinishedTiles = tiles.filter(isUnfinished);
  const carriedTileIds = unfinishedTiles.map(({ id }) => id).filter((id) => chosenIds.has(id));

  const toggle = (id: string) => {
    const next = new Set(chosenIds);
    if (!next.delete(id)) next.add(id);
    setChosenIds(next);
  };

  const start = async () => {
    setIsStarting(true);
    setProblem(null);
    try {
      const { year } = await api.startYear(newYear, carriedTileIds);
      onStarted(year);
    } catch (error) {
      setProblem((error as Error).message);
      setIsStarting(false);
    }
  };

  return (
    <Dialog label={`Start ${newYear}`} onClose={onClose}>
      <h2>Start {newYear}</h2>
      <p>
        {unfinishedTiles.length > 0
          ? `Choose any unfinished tiles to copy into ${newYear}. Everything also stays in ${previousYear}.`
          : `There are no unfinished tiles in ${previousYear}, so ${newYear} starts empty.`}
      </p>
      <div className="carry-over">
        {unfinishedTiles.map((tile) => (
          <label key={tile.id}>
            <input
              type="checkbox"
              checked={chosenIds.has(tile.id)}
              onChange={() => toggle(tile.id)}
            />
            <span className="tile-title">{tile.title}</span>
            <span className="tile-summary">
              {[monthName(tile.month), statusName(tile.status), typeName(tile, types)].join(' · ')}
            </span>
          </label>
        ))}
      </div>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      <footer className="dialog-footer">
        <button type="button" className="button" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="button primary-button"
          disabled={isStarting}
          onClick={() => void start()}
        >
          {carriedTileIds.length > 0
            ? `Start ${newYear} with ${carriedTileIds.length} carried over`
            : `Start ${newYear}`}
        </button>
      </footer>
    </Dialog>
  );
}
