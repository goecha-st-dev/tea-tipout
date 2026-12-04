export interface ConfirmationOptions {
  title?: string;
  confirmLabel?: string;
  intent?: 'destructive' | 'normal';
  /** Run synchronously on the confirm tap when browser activation is required. */
  onConfirm?: () => void;
}
export interface ConfirmationRequest extends ConfirmationOptions {
  message: string;
  resolve: (accepted: boolean) => void;
}
let pending: ConfirmationRequest | null = null;
const listeners = new Set<() => void>();
export const subscribeConfirmation = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const getConfirmation = () => pending;
const publish = () => { for (const listener of listeners) listener(); };

/** Single persistent confirmation; overlapping requests fail closed. */
export const confirmAction = (message: string, options: ConfirmationOptions = {}): Promise<boolean> => {
  if (pending) return Promise.resolve(false);
  return new Promise(resolve => {
    pending = { ...options, message, resolve };
    publish();
  });
};
export const settleConfirmation = (accepted: boolean) => {
  const request = pending;
  if (!request) return;
  pending = null;
  publish();
  try {
    if (accepted) request.onConfirm?.();
  } finally {
    request.resolve(accepted);
  }
};
