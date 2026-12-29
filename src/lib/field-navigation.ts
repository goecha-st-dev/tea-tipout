/** DOM-order navigation across visible enabled shared form controls. */
export const navigationIndex = (current: number, count: number, direction: -1 | 1): number => {
  const next = current + direction;
  return current >= 0 && next >= 0 && next < count ? next : -1;
};
export type EntryControl = HTMLInputElement | HTMLSelectElement;
export const isEntryControl = (node: unknown): node is EntryControl =>
  node instanceof HTMLElement && node.matches('[data-entry-field="true"]') && (node instanceof HTMLInputElement || node instanceof HTMLSelectElement);
export function entryControls(root: ParentNode): EntryControl[] {
  return [...root.querySelectorAll<EntryControl>('[data-entry-field="true"]')].filter(node =>
    !node.disabled && !node.matches(':disabled') && !(node instanceof HTMLInputElement && node.readOnly) &&
    node.tabIndex >= 0 && node.getClientRects().length > 0 &&
    !node.closest('[inert], [hidden], [aria-hidden="true"]') &&
    getComputedStyle(node).visibility === 'visible');
}
export function adjacentField(root: ParentNode, current: EntryControl, direction: -1 | 1): EntryControl | undefined {
  const scope = current.closest('[data-entry-scope]');
  const fields = entryControls(scope && root instanceof Node && root.contains(scope) ? scope : root);
  return fields[navigationIndex(fields.indexOf(current), fields.length, direction)];
}
