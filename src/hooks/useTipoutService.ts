import { defaultEmployeeDirectory } from '@/lib/employee-presets';
import { carryEmployeeDirectory, restoreEmployeeDirectory } from '@/lib/employee-directory';
import { useCallback, useEffect, useMemo, useReducer, useState, type Dispatch, type SetStateAction } from 'react';
import { createDraftUndo, draftUndoReducer } from '@/lib/draft-undo';
import { newServiceState } from '@/lib/defaults';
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
  const [draft, dispatchDraft] = useReducer(draftUndoReducer, draftRead.value, value => createDraftUndo(value ? { ...value, employeeDirectory: value.employeeDirectory ?? defaultEmployeeDirectory() } : newServiceState()));
  const state = draft.present;
  const setState: Dispatch<SetStateAction<ServiceState>> = useCallback(update => dispatchDraft({ type: 'edit', update }), []);
  const resetDraft: Dispatch<SetStateAction<ServiceState>> = useCallback(update => dispatchDraft({ type: 'replace', update }), []);
  const undo = () => {
    if (!draftLocked) dispatchDraft({ type: 'undo' });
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
    if (raw !== null) downloadText(`tea-tipout-unreadable-${kind}.txt`, raw, 'text/plain');
  };

  const discardDamaged = (kind: 'draft' | 'history') => {
    if (!window.confirm(`Replace the unreadable saved ${kind}? Download its raw data first if recovery may be needed.`)) return;
    if (kind === 'draft') {
      const empty = newServiceState();
      if (!saveState(empty)) {
        setStorageFailed(true);
        window.alert('Could not replace the saved draft. The original data has not been overwritten.');
        return;
      }
      resetDraft(empty);
      setDraftLocked(false);
    } else {
      if (!writePersisted(storageKeys().history, [])) {
        setStorageFailed(true);
        window.alert('Could not replace saved history. The original data has not been overwritten.');
        return;
      }
      setHistory([]);
      setHistoryLocked(false);
    }
  };

  const replace = (next: ServiceState): boolean => {
    if (!window.confirm('Replace the current draft? Export a backup first if needed.')) return false;
    resetDraft(current => carryEmployeeDirectory(current, carryOutlets(current, next)));
    return true;
  };

  const deleteHistory = (id: string) => {
    if (window.confirm('Delete this saved settlement?')) {
      setHistory(items => items.filter(item => item.id !== id));
    }
  };

  const finalize = (): boolean => {
    if (result.errors.length || draftLocked) return false;
    // Directory edits are device preferences, not a new financial service.
    const serviceKey = (value: ServiceState) => JSON.stringify({ ...value, employeeDirectory: undefined });
    if (history.some(item => serviceKey(item.state) === serviceKey(state))) {
      window.alert('This service has already been saved.');
      return false;
    }
    if (!window.confirm(`Save the finalized ${state.date} settlement to this browser?`)) return false;
    if (historyLocked) {
      window.alert('Saved history is unreadable. Download or resolve it before finalizing.');
      return false;
    }
    const nextHistory = [
      { id: crypto.randomUUID(), at: new Date().toISOString(), state: structuredClone(state) },
      ...history,
    ].slice(0, 50);
    if (!writePersisted(storageKeys().history, nextHistory)) {
      setStorageFailed(true);
      window.alert('The settlement was NOT saved. Export a backup before leaving this page.');
      return false;
    }
    setHistory(nextHistory);
    dispatchDraft({ type: 'clear' });
    return true;
  };


  const importBackup = async (file?: File): Promise<boolean> => {
    if (!file) return false;
    try {
      if (!/\.json$/i.test(file.name)) throw new Error('Select a JSON backup file.');
      if (file.size > MAX_BACKUP_BYTES) throw new Error('Backup is larger than 5 MB.');
      const backup = parseBackup(await file.text());
      if (!window.confirm(importPreview(backup, history.length))) return false;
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
      return true;
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not import backup.');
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
