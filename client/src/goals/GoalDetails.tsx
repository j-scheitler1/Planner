import type { Changes, Goal, GoalColumn, Person } from '../../../shared/planner.ts';
import { findProblem } from '../../../shared/validation.ts';
import { parseWholeNumber } from '../details/fieldText.ts';
import { PlaceInColumn } from '../details/PlaceInColumn.tsx';
import { AlsoOpenNote } from '../ui/AlsoOpenNote.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { TextField } from '../ui/TextField.tsx';
import { buildGoalColumns, placeGoal } from './goalColumns.ts';

interface GoalDetailsProps {
  goal: Goal;
  /** The other person, while they have the same goal open. */
  alsoOpenBy: Person | null;
  /** This year's goals and their columns. */
  goals: Goal[];
  goalColumns: GoalColumn[];
  onChange(changes: Changes<'goals'>, options?: { isTyping: boolean }): void;
  onDelete(): void;
  onClose(): void;
}

const TYPING = { isTyping: true };

export function GoalDetails(props: GoalDetailsProps) {
  const { goal, alsoOpenBy, goals, goalColumns, onChange, onDelete, onClose } = props;
  const columns = buildGoalColumns(goals, goalColumns, { alwaysShowNoColumn: true });
  const column = columns.find((option) => option.goals.includes(goal))!;

  return (
    <Dialog label={`Details of ${goal.title}`} onClose={onClose}>
      <AlsoOpenNote person={alsoOpenBy} />
      <TextField
        label="Title"
        className="title-field"
        value={goal.title}
        findProblem={(title) => findProblem('goals', { title })}
        onSave={(title) => onChange({ title }, TYPING)}
      />
      <label className="field short-field">
        Column
        <select
          value={column.key}
          onChange={({ target }) => {
            const chosen = columns.find(({ key }) => key === target.value)!;
            onChange(placeGoal(goal, chosen, chosen.goals.length));
          }}
        >
          {columns.map(({ key, title }) => (
            <option key={key} value={key}>
              {title}
            </option>
          ))}
        </select>
      </label>
      <PlaceInColumn
        index={column.goals.indexOf(goal)}
        count={column.goals.length}
        columnTitle={column.title}
        onMove={(index) => onChange(placeGoal(goal, column, index))}
      />
      <TextField
        label="Notes"
        multiline
        value={goal.notes}
        findProblem={(notes) => findProblem('goals', { notes })}
        onSave={(notes) => onChange({ notes }, TYPING)}
      />
      <div className="field-row">
        <TextField
          label="Target count (optional)"
          inputMode="numeric"
          placeholder="Such as 5"
          value={goal.target === null ? '' : String(goal.target)}
          findProblem={(text) =>
            text.trim() === ''
              ? null
              : findProblem('goals', { target: parseWholeNumber(text) ?? text })
          }
          onSave={(text) => onChange({ target: parseWholeNumber(text) }, TYPING)}
        />
        {goal.target === null ? (
          <label className="goal-done">
            <input
              type="checkbox"
              checked={goal.done}
              onChange={(event) => onChange({ done: event.target.checked })}
            />
            Done
          </label>
        ) : (
          <TextField
            label="Count so far"
            inputMode="numeric"
            value={String(goal.progress)}
            findProblem={(text) =>
              findProblem('goals', { progress: parseWholeNumber(text) ?? text })
            }
            onSave={(text) => onChange({ progress: parseWholeNumber(text)! }, TYPING)}
          />
        )}
      </div>
      <footer className="dialog-footer">
        <button type="button" className="button danger-button" onClick={onDelete}>
          Delete goal
        </button>
        <button type="button" className="button primary-button" onClick={onClose}>
          Done
        </button>
      </footer>
    </Dialog>
  );
}
