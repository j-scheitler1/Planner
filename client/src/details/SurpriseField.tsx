import { otherPerson, type Changes, type Person } from '../../../shared/planner.ts';
import { personName } from '../ui/personName.ts';

interface SurpriseFieldProps {
  isSurprise: boolean;
  me: Person;
  onChange(changes: Changes<'tiles'>): void;
}

/** Hides a tile from the other person, or shows it to them at last. */
export function SurpriseField({ isSurprise, me, onChange }: SurpriseFieldProps) {
  const partner = personName(otherPerson(me));
  return (
    <div className="surprise-field">
      <p>
        {isSurprise
          ? `🎁 ${partner} only sees “A surprise from ${personName(me)}” and the month.`
          : `Planning something for ${partner}?`}
      </p>
      <button
        type="button"
        className="button"
        onClick={() => onChange({ surpriseBy: isSurprise ? null : me })}
      >
        {isSurprise ? 'Reveal it' : 'Make it a surprise'}
      </button>
    </div>
  );
}
