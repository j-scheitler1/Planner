import { useState } from 'react';
import { MAX_COLUMN_NAME_LENGTH } from '../../../shared/validation.ts';
import { IconButton } from '../ui/IconButton.tsx';

interface EditableHeadingProps {
  name: string;
  onRename(name: string): void;
  onRemove(): void;
}

/** The heading of a column that can be renamed or removed. */
export function EditableHeading({ name, onRename, onRemove }: EditableHeadingProps) {
  const [draft, setDraft] = useState<string | null>(null);

  if (draft === null) {
    return (
      <>
        <h2>{name}</h2>
        <IconButton icon="pencil" label={`Rename ${name}`} onClick={() => setDraft(name)} />
        <IconButton icon="trash" label={`Remove ${name}`} onClick={onRemove} />
      </>
    );
  }

  const finish = () => {
    const newName = draft.trim();
    if (newName && newName !== name) onRename(newName);
    setDraft(null);
  };

  return (
    <input
      className="column-name-input"
      aria-label={`New name for ${name}`}
      value={draft}
      maxLength={MAX_COLUMN_NAME_LENGTH}
      autoFocus
      onFocus={(event) => event.target.select()}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) finish();
        if (event.key === 'Escape') setDraft(null);
      }}
      onBlur={finish}
    />
  );
}
