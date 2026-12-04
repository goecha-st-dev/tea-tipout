import { useEffect, useId, useRef } from 'react';
import { AlertCircle } from 'lucide-react';
import { Button } from './button';
import './confirmation-toast.css';

interface Props {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  intent?: 'destructive' | 'normal';
  onCancel: () => void;
}

/** Persistent, toast-shaped confirmation. The safe action receives focus first. */
export function ConfirmationToast({ title, message, confirmLabel, onConfirm, onCancel, intent = 'destructive' }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const messageId = useId();
  const cancel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previous = document.activeElement;
    element.showModal();
    cancel.current?.querySelector('button')?.focus();
    return () => {
      if (element.open) element.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog ref={dialog} className="confirmation-toast no-print" role="alertdialog"
      aria-labelledby={titleId} aria-describedby={messageId}
      onCancel={event => { event.preventDefault(); onCancel(); }}>
      <div className="confirmation-toast-copy">
        <AlertCircle size={20} aria-hidden="true" />
        <div><strong id={titleId}>{title}</strong><p id={messageId}>{message}</p></div>
      </div>
      <div className="confirmation-toast-actions">
        <div ref={cancel}><Button size="sm" variant="outline" onClick={onCancel}>Cancel</Button></div>
        <Button size="sm" variant={intent === 'destructive' ? 'danger' : 'default'} onClick={() => { dialog.current?.close(); onConfirm(); }}>{confirmLabel}</Button>
      </div>
    </dialog>
  );
}
