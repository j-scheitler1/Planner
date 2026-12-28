import { useEffect, useRef, useState } from 'react';
import type { Goal, Tile } from '../../../shared/planner.ts';
import { monthName, statusName } from '../board/boards.ts';
import type { BoardItem } from '../boardItem.ts';
import { Dialog } from '../ui/Dialog.tsx';
import { findItems, type FoundItem } from './findItems.ts';

const MAX_RESULTS = 30;

interface SearchDialogProps {
  /** Those of every year. */
  tiles: Tile[];
  goals: Goal[];
  onShow(item: BoardItem): void;
  onClose(): void;
}

export function SearchDialog({ tiles, goals, onShow, onClose }: SearchDialogProps) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  // An opening dialog focuses its first button, so this comes after it.
  useEffect(() => inputRef.current?.focus(), []);

  const found = findItems(text, tiles, goals);
  const show = ({ collection, item }: FoundItem) =>
    onShow({ collection, id: item.id, year: item.year });

  return (
    <Dialog label="Search" onClose={onClose}>
      <form
        className="search-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (found[0]) show(found[0]);
        }}
      >
        <input
          ref={inputRef}
          type="search"
          aria-label="Search every year"
          placeholder="Search every year"
          value={text}
          onChange={({ target }) => setText(target.value)}
        />
      </form>
      {text.trim() && <p role="status">{describeCount(found.length)}</p>}
      <ul className="search-results">
        {found.slice(0, MAX_RESULTS).map((result) => (
          <li key={result.item.id}>
            <button type="button" onClick={() => show(result)}>
              <span className="tile-title">{result.item.title}</span>
              <span className="tile-summary">{describePlace(result)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

function describeCount(count: number): string {
  if (count === 0) return 'Nothing found.';
  if (count > MAX_RESULTS) return `${count} found. Showing the first ${MAX_RESULTS}.`;
  return `${count} found.`;
}

function describePlace({ item }: FoundItem): string {
  const parts = 'month' in item ? [monthName(item.month), statusName(item.status)] : ['Goal'];
  return [item.year, ...parts].join(' · ');
}
