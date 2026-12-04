import { UNDO_LIMIT, type DraftUpdate } from './draft-undo.ts';

/** One chronological undo stack for financial data and saved history.
 * Immutable snapshots share unchanged data; navigation is not a mutation.
 * The stack is session-local and bounded, not another persisted backup.
 */
export interface ServiceSnapshot {
  state: ServiceState;
  history: SavedSettlement[];
}
export interface ServiceUndo {
  present: ServiceSnapshot;
  past: readonly ServiceSnapshot[];
}
export const createServiceUndo = (present: ServiceSnapshot): ServiceUndo => ({present,past:[]});
export function recordServiceChange(current: ServiceUndo, next: ServiceSnapshot): ServiceUndo {
  if (next.state === current.present.state && next.history === current.present.history) return current;
  return {present:next,past:[...current.past,current.present].slice(-UNDO_LIMIT)};
}
export function editService(current: ServiceUndo, update: DraftUpdate): ServiceUndo {
  const state = typeof update === 'function' ? update(current.present.state) : update;
  return recordServiceChange(current,{...current.present,state});
}
export function undoServiceChange(current: ServiceUndo): ServiceUndo {
  const previous=current.past.at(-1);
  return previous ? {present:previous,past:current.past.slice(0,-1)} : current;
}
