import { useEffect, useMemo, useState } from 'react';
import { initialState } from '@/lib/defaults';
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
  const [state, setState] = useState<ServiceState>(() => draftRead.value ?? initialState());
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
      const empty = initialState();
      if (!saveState(empty)) {
        setStorageFailed(true);
        window.alert('Could not replace the saved draft. The original data has not been overwritten.');
        return;
      }
      setState(empty);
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
    setState(next);
    return true;
  };

  const deleteHistory = (id: string) => {
    if (window.confirm('Delete this saved settlement?')) {
      setHistory(items => items.filter(item => item.id !== id));
    }
  };

  const finalize = () => {
    if (result.errors.length) return;
    if (!window.confirm(`Save the finalized ${state.date} settlement to this browser?`)) return;
    if (historyLocked) {
      window.alert('Saved history is unreadable. Download or resolve it before finalizing.');
      return;
    }
    const nextHistory = [
      { id: crypto.randomUUID(), at: new Date().toISOString(), state: structuredClone(state) },
      ...history,
    ].slice(0, 50);
    if (!writePersisted(storageKeys().history, nextHistory)) {
      setStorageFailed(true);
      window.alert('The settlement was NOT saved. Export a backup before leaving this page.');
      return;
    }
    setHistory(nextHistory);
    window.alert('Settlement saved to browser history. Export a backup if you need a portable copy.');
  };

  const exportBackup = () => {
    const backup = { format: 'tea-tipout-mira', version: 6, state, history };
    downloadText(
      `tea-tipout-backup-${state.date}.json`,
      JSON.stringify(backup, null, 2),
      'application/json'
    );
  };

  const importBackup = async (file?: File): Promise<boolean> => {
    if (!file) return false;
    try {
      if (file.size > 5_000_000) throw new Error('Backup is larger than 5 MB.');
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object') throw new Error('Unsupported backup file.');
      const data = parsed as {
        format?: unknown;
        version?: unknown;
        state?: unknown;
        history?: unknown;
      };
      const importedState = normalizeState(data.state);
      const importedHistory = Array.isArray(data.history)
        ? data.history.map(normalizeSavedSettlement)
        : null;
      if (
        data.format !== 'tea-tipout-mira' ||
        (data.version !== 1 && data.version !== 2 && data.version !== 3 &&
          data.version !== 4 && data.version !== 5 && data.version !== 6) ||
        !importedState || !importedHistory ||
        importedHistory.length > 50 ||
        importedHistory.some(item => item === null)
      ) {
        throw new Error('Unsupported backup file.');
      }
      if (!window.confirm('Replace your current draft and saved history with this backup? Download unreadable data first if needed.')) {
        return false;
      }
      if (!saveState(importedState) || !writePersisted(storageKeys().history, importedHistory)) {
        setStorageFailed(true);
        throw new Error('Could not fully save imported data. Keep the original backup file.');
      }
      setState(importedState);
      setHistory(importedHistory as SavedSettlement[]);
      setDraftLocked(false);
      setHistoryLocked(false);
      return true;
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not import backup.');
      return false;
    }
  };

  return {
    state, setState, result, history,
    draftLocked, historyLocked, storageFailed,
    downloadDamaged, discardDamaged,
    replace, deleteHistory, finalize, exportBackup, importBackup,
  };
};
