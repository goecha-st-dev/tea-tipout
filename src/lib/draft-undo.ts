/** A bounded, in-memory undo stack for the active service only.
 * Service updates are immutable; unchanged branches can safely be shared. */
export const UNDO_LIMIT = 50;
export interface DraftUndo {
  present: ServiceState;
  past: readonly ServiceState[];
}
export type DraftUpdate = ServiceState | ((current: ServiceState) => ServiceState);
export type DraftAction =
  | { type: 'edit' | 'replace'; update: DraftUpdate }
  | { type: 'undo' | 'clear' };

export const createDraftUndo = (state: ServiceState): DraftUndo => ({ present: state, past: [] });

export function draftUndoReducer(current: DraftUndo, action: DraftAction): DraftUndo {
  if (action.type === 'undo') {
    const previous = current.past.at(-1);
    return previous ? { present: previous, past: current.past.slice(0, -1) } : current;
  }
  if (action.type === 'clear') return current.past.length ? createDraftUndo(current.present) : current;
  if (!('update' in action)) return current;
  const next = typeof action.update === 'function' ? action.update(current.present) : action.update;
  if (action.type === 'replace') return createDraftUndo(next);
  if (next === current.present) return current;
  return { present: next, past: [...current.past, current.present].slice(-UNDO_LIMIT) };
}
