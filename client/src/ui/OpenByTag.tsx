import type { Person } from '../../../shared/planner.ts';
import { personName } from './personName.ts';

/** Marks a tile or goal that the other person is looking at. */
export function OpenByTag({ person }: { person: Person | null }) {
  if (!person) return null;
  return (
    <span className="open-by-tag" data-person={person}>
      {personName(person)} is here
    </span>
  );
}
