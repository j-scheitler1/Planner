import type { ComponentProps } from 'react';
import { Icon, type IconName } from './icons.tsx';

interface IconButtonProps extends ComponentProps<'button'> {
  icon: IconName;
  /** Says what the button does, for the tooltip and screen readers. */
  label: string;
}

export function IconButton({ icon, label, className = '', ...buttonProps }: IconButtonProps) {
  return (
    <button
      type="button"
      className={`icon-button ${className}`}
      aria-label={label}
      title={label}
      {...buttonProps}
    >
      <Icon name={icon} />
    </button>
  );
}
