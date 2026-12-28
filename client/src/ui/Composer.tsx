import { useState } from 'react';
import { Icon } from './icons.tsx';

interface ComposerProps {
  /** What the button says, such as "Add a tile". */
  label: string;
  /** The visible words, when "Add" alone would be unclear. */
  caption?: string;
  placeholder: string;
  maxLength: number;
  onAdd(text: string): void;
}

/** A button that becomes a text box. Enter adds an item and leaves the box ready for another. */
export function Composer({ label, caption = 'Add', placeholder, maxLength, onAdd }: ComposerProps) {
  const [text, setText] = useState<string | null>(null);

  if (text === null) {
    return (
      <button
        type="button"
        className="composer-button"
        aria-label={label}
        onClick={() => setText('')}
      >
        <Icon name="plus" /> {caption}
      </button>
    );
  }

  const add = () => {
    if (text.trim()) onAdd(text.trim());
  };

  return (
    <input
      className="composer-input"
      aria-label={label}
      placeholder={placeholder}
      maxLength={maxLength}
      value={text}
      autoFocus
      onChange={(event) => setText(event.target.value)}
      onKeyDown={(event) => {
        // Enter also confirms a word while composing, for example, Japanese text.
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
          add();
          setText('');
        }
        if (event.key === 'Escape') setText(null);
      }}
      onBlur={() => {
        add();
        setText(null);
      }}
    />
  );
}
