import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

export function Dialog({ title, children, onClose, critical = false }: {
  title: string;
  children: ReactNode;
  onClose?: () => void;
  critical?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    element?.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="workspace-dialog"
      role={critical ? 'alertdialog' : undefined}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
    >
      <div className="dialog-heading">
        <h2 id={titleId}>{title}</h2>
        {onClose && <button type="button" className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>}
      </div>
      {children}
    </dialog>
  );
}
