import { useId, useState } from 'react';
import { IconButton } from '../ui/IconButton.tsx';
import { describeLink, parseLink } from './fieldText.ts';

interface LinksFieldProps {
  links: string[];
  onChange(links: string[]): void;
}

export function LinksField({ links, onChange }: LinksFieldProps) {
  const id = useId();
  const [text, setText] = useState('');
  const [hasProblem, setHasProblem] = useState(false);

  const add = () => {
    if (!text.trim()) return;
    const link = parseLink(text);
    setHasProblem(link === null);
    if (link === null) return;
    if (!links.includes(link)) onChange([...links, link]);
    setText('');
  };

  return (
    <div className="field">
      <label htmlFor={id}>Links</label>
      {links.length > 0 && (
        <ul className="links">
          {links.map((link) => (
            <li key={link}>
              <a href={link} target="_blank" rel="noreferrer" title={link}>
                {describeLink(link)}
              </a>
              <IconButton
                icon="close"
                label={`Remove link ${describeLink(link)}`}
                onClick={() => onChange(links.filter((other) => other !== link))}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="button-row">
        <input
          id={id}
          type="url"
          value={text}
          placeholder="Paste a web address"
          onChange={(event) => {
            setText(event.target.value);
            setHasProblem(false);
          }}
          onKeyDown={(event) => event.key === 'Enter' && add()}
          onBlur={add}
        />
        <button type="button" className="button" onClick={add}>
          Add link
        </button>
      </div>
      {hasProblem && (
        <p className="problem" role="alert">
          That doesn’t look like a web address. Not saved yet.
        </p>
      )}
    </div>
  );
}
