import type { Person } from '../../../shared/planner.ts';
import { personName } from './personName.ts';

/** Warns that the other person may be typing in the same details. */
export function AlsoOpenNote({ person }: { person: Person | null }) {
  if (!person) return null;
  return (
    <p className="also-open" data-person={person} role="status">
      {personName(person)} has this open too.
    </p>
  );
}
