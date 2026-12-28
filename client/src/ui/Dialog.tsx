import { useEffect, useRef, type ReactNode } from 'react';
import { IconButton } from './IconButton.tsx';

interface DialogProps {
  label: string;
  onClose(): void;
  children: ReactNode;
}

/** A window over the board. The browser handles Escape and keeps the keyboard inside it. */
export function Dialog({ label, onClose, children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current!;
    const previouslyFocused = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-label={label}
      onCancel={(event) => {
        // A file picker inside the dialog also sends "cancel" when it is dismissed.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => {
        // The content fills the dialog, so only the backdrop reports the dialog itself.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-content">
        <IconButton icon="close" label="Close" className="dialog-close" onClick={onClose} />
        {children}
      </div>
    </dialog>
  );
}
