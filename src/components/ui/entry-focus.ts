import { flushSync } from 'react-dom';
/** Commit and focus within the original tap to retain iOS keyboard activation. */
export function addAndFocus(update: () => void, id: string): void {
  flushSync(update);
  focusEntry(id);
}
export function focusEntry(id: string): void {
  const input = document.getElementById(id);
  if ((input instanceof HTMLInputElement || input instanceof HTMLSelectElement) && !input.disabled && input.getClientRects().length) input.focus();
}
export const entryId = (area: string, recordId: string) => `entry-${area}-${recordId}`;
