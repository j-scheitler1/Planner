import { useId, useState } from 'react';

interface TextFieldProps {
  label: string;
  /** The saved text. */
  value: string;
  /** Returns what is wrong with the text, or null. Only valid text is saved. */
  findProblem(text: string): string | null;
  onSave(text: string): void;
  multiline?: boolean;
  placeholder?: string;
  className?: string;
  inputMode?: 'text' | 'decimal' | 'numeric';
}

/**
 * Saves while typing. The typed text stays in place while the field has focus, so an update
 * from the other person can't move it mid-word, and invalid text stays until it is fixed.
 */
export function TextField(props: TextFieldProps) {
  const { label, value, findProblem, onSave, multiline, placeholder, inputMode } = props;
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const problem = draft === null ? null : findProblem(draft);

  const inputProps = {
    id,
    value: draft ?? value,
    placeholder,
    'aria-invalid': problem !== null,
    'aria-describedby': problem ? `${id}-problem` : undefined,
    onChange: ({ target }: { target: { value: string } }) => {
      setDraft(target.value);
      if (findProblem(target.value) === null) onSave(target.value);
    },
    onBlur: () => {
      if (problem === null) setDraft(null);
    },
  };

  return (
    <div className={`field ${props.className ?? ''}`}>
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea rows={5} {...inputProps} />
      ) : (
        <input type="text" autoComplete="off" inputMode={inputMode} {...inputProps} />
      )}
      {problem && (
        <p id={`${id}-problem`} className="problem" role="alert">
          {problem} Not saved yet.
        </p>
      )}
    </div>
  );
}
