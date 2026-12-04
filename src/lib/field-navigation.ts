/** DOM-order navigation across visible enabled shared form controls. */
export const navigationIndex = (current: number, count: number, direction: -1 | 1): number => {
  const next = current + direction;
  return current >= 0 && next >= 0 && next < count ? next : -1;
};
export type EntryControl = HTMLInputElement | HTMLSelectElement;
export const isEntryControl = (node: unknown): node is EntryControl =>
  node instanceof HTMLElement && node.matches('[data-entry-field]') && (node instanceof HTMLInputElement || node instanceof HTMLSelectElement);
export function entryControls(root: ParentNode): EntryControl[] {
  return [...root.querySelectorAll<EntryControl>('[data-entry-field]')].filter(node =>
    !node.disabled && !node.matches(':disabled') && !(node instanceof HTMLInputElement && node.readOnly) &&
    node.tabIndex >= 0 && node.getClientRects().length > 0 &&
    !node.closest('[inert], [aria-hidden="true"]') &&
    getComputedStyle(node).visibility === 'visible');
}
export function adjacentField(root: ParentNode, current: EntryControl, direction: -1 | 1): EntryControl | undefined {
  const fields = entryControls(root);
  return fields[navigationIndex(fields.indexOf(current), fields.length, direction)];
}
