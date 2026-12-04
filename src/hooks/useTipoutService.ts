import { toast } from 'sonner';
import { confirmAction } from '@/lib/confirmation';
import { refreshEmployeePresets } from '@/lib/employee-presets';
import { carryEmployeeDirectory, restoreEmployeeDirectory } from '@/lib/employee-directory';
import { useCallback, useEffect, useMemo, useReducer, useState, type Dispatch, type SetStateAction } from 'react';
import { createDraftUndo, draftUndoReducer } from '@/lib/draft-undo';
import { newServiceState, useExactSupportRounding } from '@/lib/defaults';
import { carryOutlets, restoreOutletBackup } from '@/lib/outlets';
import { MAX_BACKUP_BYTES, parseBackup, importPreview, replaceBackupStorage } from '@/lib/backup-security';
import { calculateSettlement } from '@/lib/settlement';
import {
  downloadText, normalizeState, readPersisted, readSavedDraft,
  saveState, storageKeys, writePersisted,
} from '@/lib/storage';

const normalizeSavedSettlement = (item: unknown): SavedSettlement | null => {
  if (!item || typeof item !== 'object') return null;
  const entry = item as Record<string, unknown>;
  const state = normalizeState(entry.state);
  return typeof entry.id === 'string' && typeof entry.at === 'string' && state
    ? { id: entry.id, at: entry.at, state }
    : null;
};

const normalizeHistory = (value: unknown): SavedSettlement[] | null => {
  if (!Array.isArray(value)) return null;
  const entries = value.map(normalizeSavedSettlement);
  return entries.every((item): item is SavedSettlement => item !== null)
    ? entries.slice(0, 50) : null;
};

const readHistory = () => readPersisted(storageKeys().history, normalizeHistory);

/** Owns service, persistence, backups and history. View components receive props only. */
export const useTipoutService = () => {
  const [draftRead] = useState(readSavedDraft);
  const [historyRead] = useState(readHistory);
  const [draft, dispatchDraft] = useReducer(draftUndoReducer, draftRead.value, value => createDraftUndo(value ? useExactSupportRounding(refreshEmployeePresets(value)) : newServiceState()));
  const state = draft.present;
  const setState: Dispatch<SetStateAction<ServiceState>> = useCallback(update => dispatchDraft({ type: 'edit', update }), []);
  const resetDraft: Dispatch<SetStateAction<ServiceState>> = useCallback(update => dispatchDraft({ type: 'replace', update }), []);
  const undo = () => {
    if (!draftLocked && draft.past.length) {
      dispatchDraft({ type: 'undo' });
      toast.info('Last change undone', { id: 'undo' });
    }
  };
  const [history, setHistory] = useState<SavedSettlement[]>(() => historyRead.value ?? []);
  const [draftLocked, setDraftLocked] = useState(draftRead.status === 'invalid');
  const [historyLocked, setHistoryLocked] = useState(historyRead.status === 'invalid');
  const [storageFailed, setStorageFailed] = useState(
    draftRead.status === 'unavailable' || historyRead.status === 'unavailable'
  );
  const result = useMemo(() => calculateSettlement(state), [state]);

  useEffect(() => {
    if (!draftLocked && !saveState(state)) setStorageFailed(true);
  }, [state, draftLocked]);

  useEffect(() => {
    if (!historyLocked && !writePersisted(storageKeys().history, history)) {
      setStorageFailed(true);
    }
  }, [history, historyLocked]);

  const downloadDamaged = (kind: 'draft' | 'history') => {
    const raw = kind === 'draft' ? draftRead.raw : historyRead.raw;
    if (raw !== null) {
      downloadText(`tea-tipout-unreadable-${kind}.txt`, raw, 'text/plain');
      toast.info('Recovery file prepared', { description: 'Check your browser downloads.' });
    }
  };

  const discardDamaged = async (kind: 'draft' | 'history') => {
    if (!await confirmAction(`Replace the unreadable saved ${kind}? Download its raw data first if recovery may be needed.`, { title: 'Replace unreadable data?', confirmLabel: 'Replace' })) return;
    if (kind === 'draft') {
      const empty = newServiceState();
      if (!saveState(empty)) {
        setStorageFailed(true);
        toast.error('Could not replace the saved draft. The original data has not been overwritten.');
        return;
      }
      resetDraft(empty);
      setDraftLocked(false);
      toast.success('New draft started');
    } else {
      if (!writePersisted(storageKeys().history, [])) {
        setStorageFailed(true);
        toast.error('Could not replace saved history. The original data has not been overwritten.');
        return;
      }
      setHistory([]);
      setHistoryLocked(false);
      toast.success('Saved history reset');
    }
  };

  const replace = async (next: ServiceState): Promise<boolean> => {
    if (!await confirmAction('Replace the current draft? Export a backup first if needed.', { title: 'Replace current draft?', confirmLabel: 'Replace draft' })) return false;
    resetDraft(current => useExactSupportRounding(carryEmployeeDirectory(current, carryOutlets(current, next))));
    return true;
  };

  const deleteHistory = async (id: string) => {
    if (historyLocked || !await confirmAction('This removes the settlement from this browser’s saved history.', { title: 'Delete saved settlement?', confirmLabel: 'Delete settlement' })) return;
    const nextHistory = history.filter(item => item.id !== id);
    if (!writePersisted(storageKeys().history, nextHistory)) {
      setStorageFailed(true);
      toast.error('Settlement was not deleted', { description: 'Saved history was retained.' });
      return;
    }
    setHistory(nextHistory);
    toast.success('Saved settlement deleted');
  };

  const finalize = async (): Promise<boolean> => {
    if (result.errors.length || draftLocked) return false;
    // Directory edits are device preferences, not a new financial service.
    const serviceKey = (value: ServiceState) => JSON.stringify({ ...value, employeeDirectory: undefined });
    if (history.some(item => serviceKey(item.state) === serviceKey(state))) {
      toast.info('This service has already been saved.', { id: 'already-saved' });
      return false;
    }
    if (!await confirmAction(`Save the finalized ${state.date} settlement to this browser?`, { title: 'Save settlement?', confirmLabel: 'Save settlement', intent: 'normal' })) return false;
    if (historyLocked) {
      toast.error('Saved history is unreadable. Download or resolve it before finalizing.');
      return false;
    }
    const nextHistory = [
      { id: crypto.randomUUID(), at: new Date().toISOString(), state: structuredClone(state) },
      ...history,
    ].slice(0, 50);
    if (!writePersisted(storageKeys().history, nextHistory)) {
      setStorageFailed(true);
      toast.error('The settlement was NOT saved. Export a backup before leaving this page.');
      return false;
    }
    setHistory(nextHistory);
    dispatchDraft({ type: 'clear' });
    toast.success('Settlement saved!', { description: 'Saved to this device. Export a backup for a portable copy.', id: 'settlement-saved' });
    return true;
  };


  const importBackup = async (file?: File): Promise<boolean> => {
    if (!file) return false;
    try {
      if (!/\.json$/i.test(file.name)) throw new Error('Select a JSON backup file.');
      if (file.size > MAX_BACKUP_BYTES) throw new Error('Backup is larger than 5 MB.');
      const parsed = parseBackup(await file.text());
      const active = useExactSupportRounding(parsed.state);
      const backup = { ...parsed, state: active, result: calculateSettlement(active) };
      if (!await confirmAction(importPreview(backup, history.length), { title: 'Import JSON backup?', confirmLabel: 'Import backup' })) return false;
      const nextState = restoreEmployeeDirectory(state, restoreOutletBackup(state, backup.state));
      const outcome = replaceBackupStorage(localStorage, storageKeys(), nextState, backup.history);
      if (outcome !== 'saved') {
        setStorageFailed(true);
        if (outcome === 'rollback-failed') {
          setDraftLocked(true);
          setHistoryLocked(true);
          throw new Error('Backup storage rollback failed. Autosave paused. Keep both backup files and reload to inspect saved data.');
        }
        throw new Error('Could not save the imported backup. Previous data was retained.');
      }
      resetDraft(nextState);
      setHistory(backup.history);
      setDraftLocked(false);
      setHistoryLocked(false);
      toast.success('Backup imported', { description: 'The service and saved history were restored.' });
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not import backup.');
      return false;
    }
  };

  return {
    state, setState, resetDraft, undo, canUndo: !draftLocked && draft.past.length > 0, result, history,
    hasSavedDraft: draftRead.status === 'loaded',
    draftLocked, historyLocked, storageFailed,
    downloadDamaged, discardDamaged,
    replace, deleteHistory, finalize, importBackup,
  };
};
