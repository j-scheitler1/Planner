import {
  PEOPLE,
  type ActivityType,
  type Changes,
  type Person,
  type Tile,
} from '../../../shared/planner.ts';
import { findProblem } from '../../../shared/validation.ts';
import { buildColumns, placeTile, type BoardName, type Column } from '../board/boards.ts';
import { AlsoOpenNote } from '../ui/AlsoOpenNote.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { TextField } from '../ui/TextField.tsx';
import { formatCost, formatDuration, parseCostCents, parseDurationMinutes } from './fieldText.ts';
import { LinksField } from './LinksField.tsx';
import { PlaceInColumn } from './PlaceInColumn.tsx';
import { PhotoField } from './PhotoField.tsx';
import { SurpriseField } from './SurpriseField.tsx';

interface TileDetailsProps {
  tile: Tile;
  /** The other person, while they have the same tile open. */
  alsoOpenBy: Person | null;
  /** Who is signed in. */
  me: Person | null;
  board: BoardName;
  /** This year's tiles and activity types. */
  tiles: Tile[];
  types: ActivityType[];
  onChange(changes: Changes<'tiles'>, options?: { isTyping: boolean }): void;
  onDelete(): void;
  onClose(): void;
}

const PLACE_FIELDS: { board: BoardName; label: string }[] = [
  { board: 'months', label: 'Month' },
  { board: 'status', label: 'Status' },
  { board: 'activities', label: 'Activity type' },
];

const TYPING = { isTyping: true };
const NO_TYPE_COLUMN: Column = { key: 'no-type', title: 'No type yet', value: null, tiles: [] };

export function TileDetails(props: TileDetailsProps) {
  const { tile, alsoOpenBy, me, board, tiles, types, onChange, onDelete, onClose } = props;

  const listColumns = (name: BoardName) => {
    const columns = buildColumns(name, tiles, types);
    const lacksNoType = name === 'activities' && columns.every(({ value }) => value !== null);
    return lacksNoType ? [...columns, NO_TYPE_COLUMN] : columns;
  };
  const findColumn = (columns: Column[]) =>
    columns.find((column) => column.tiles.some(({ id }) => id === tile.id))!;

  const column = findColumn(listColumns(board));
  const index = column.tiles.findIndex(({ id }) => id === tile.id);
  const moveTo = (newIndex: number) => onChange(placeTile(board, tile, column, newIndex));

  const durationText = tile.durationMinutes === null ? '' : formatDuration(tile.durationMinutes);
  const costText = tile.costCents === null ? '' : formatCost(tile.costCents);

  return (
    <Dialog label={`Details of ${tile.title}`} onClose={onClose}>
      <AlsoOpenNote person={alsoOpenBy} />
      <TextField
        label="Title"
        className="title-field"
        value={tile.title}
        findProblem={(title) => findProblem('tiles', { title })}
        onSave={(title) => onChange({ title }, TYPING)}
      />

      <div className="field-row">
        {PLACE_FIELDS.map(({ board: fieldBoard, label }) => {
          const columns = listColumns(fieldBoard);
          return (
            <label key={fieldBoard} className="field">
              {label}
              <select
                value={findColumn(columns).key}
                onChange={(event) => {
                  const target = columns.find(({ key }) => key === event.target.value)!;
                  onChange(placeTile(fieldBoard, tile, target, target.tiles.length));
                }}
              >
                {columns.map(({ key, title }) => (
                  <option key={key} value={key}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>

      <PlaceInColumn
        index={index}
        count={column.tiles.length}
        columnTitle={column.title}
        onMove={moveTo}
      />

      <label className="field short-field" data-person={tile.person ?? undefined}>
        Who
        <select
          className="person-select"
          value={tile.person ?? ''}
          onChange={({ target }) =>
            onChange({ person: PEOPLE.find(({ id }) => id === target.value)?.id ?? null })
          }
        >
          <option value="">Not chosen</option>
          {PEOPLE.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>

      {me && <SurpriseField isSurprise={tile.surpriseBy !== null} me={me} onChange={onChange} />}

      <TextField
        label="Notes"
        multiline
        value={tile.notes}
        findProblem={(notes) => findProblem('tiles', { notes })}
        onSave={(notes) => onChange({ notes }, TYPING)}
      />
      <div className="field-row field-row-top">
        <TextField
          label="How long"
          placeholder="Such as 2 hours or 3 days"
          value={durationText}
          findProblem={(text) => {
            if (text.trim() === '') return null;
            const durationMinutes = parseDurationMinutes(text);
            return durationMinutes === null
              ? 'Enter a time such as 45 min, 2 hours or 3 days.'
              : findProblem('tiles', { durationMinutes });
          }}
          onSave={(text) => onChange({ durationMinutes: parseDurationMinutes(text) }, TYPING)}
        />
        <TextField
          label="Rough cost (US dollars)"
          inputMode="decimal"
          placeholder="$0"
          value={costText}
          findProblem={(text) => {
            if (text.trim() === '') return null;
            const costCents = parseCostCents(text);
            return costCents === null
              ? 'Enter an amount such as 120 or 49.99.'
              : findProblem('tiles', { costCents });
          }}
          onSave={(text) => onChange({ costCents: parseCostCents(text) }, TYPING)}
        />
      </div>
      <LinksField links={tile.links} onChange={(links) => onChange({ links })} />
      <PhotoField photoId={tile.photoId} onChange={(photoId) => onChange({ photoId })} />

      <footer className="dialog-footer">
        <button type="button" className="button danger-button" onClick={onDelete}>
          Delete tile
        </button>
        <button type="button" className="button primary-button" onClick={onClose}>
          Done
        </button>
      </footer>
    </Dialog>
  );
}
