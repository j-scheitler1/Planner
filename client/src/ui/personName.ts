import { PEOPLE, type Person } from '../../../shared/planner.ts';

export function personName(person: Person): string {
  return PEOPLE.find(({ id }) => id === person)!.name;
}
