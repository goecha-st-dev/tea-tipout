import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUp } from 'lucide-react';
import { Layout, ServiceTotalsOverview, WorkflowHeader, WorkflowTabs } from '@/components';
import { Button } from '@/components/ui/button';
import { HistoryPanel, Reports, Results, Settings, Staff } from '@/features';
import { initialState } from '@/lib/defaults';
import { calculateSettlement } from '@/lib/settlement';
import { downloadText, normalizeState, readPersisted, readSavedDraft, saveState, storageKeys, writePersisted } from '@/lib/storage';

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

const App = () => {
  const [draftRead] = useState(readSavedDraft);
  const [historyRead] = useState(readHistory);
  const [state, setState] = useState<ServiceState>(() => draftRead.value ?? initialState());
  const [history, setHistory] = useState<SavedSettlement[]>(() => historyRead.value ?? []);
  const [draftLocked, setDraftLocked] = useState(draftRead.status === 'invalid');
  const [historyLocked, setHistoryLocked] = useState(historyRead.status === 'invalid');
  const [tab, setTab] = useState<WorkflowTab>('reports');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storageFailed, setStorageFailed] = useState(
    draftRead.status === 'unavailable' || historyRead.status === 'unavailable'
  );
  const importRef = useRef<HTMLInputElement>(null);
  const result = useMemo(() => calculateSettlement(state), [state]);

  useEffect(() => {
    if (!draftLocked) {
      const saved = saveState(state);
      if (!saved) setStorageFailed(true);
    }
  }, [state, draftLocked]);

  useEffect(() => {
    if (!historyLocked) {
      const saved = writePersisted(storageKeys().history, history);
      if (!saved) setStorageFailed(true);
    }
  }, [history, historyLocked]);

  const downloadDamaged = (kind: 'draft' | 'history') => {
    const raw = kind === 'draft' ? draftRead.raw : historyRead.raw;
    if (raw === null) return;
    downloadText(`tea-tipout-unreadable-${kind}.txt`, raw, 'text/plain');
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

  const scrollToTop = () => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
  };

  const advanceTo = (next: WorkflowTab) => {
    setTab(next);
    window.requestAnimationFrame(scrollToTop);
  };

  const replace = (next: ServiceState) => {
    if (!window.confirm('Replace the current draft? Export a backup first if needed.')) return;
    setState(next);
    setTab('reports');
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

  const importBackup = async (file?: File) => {
    if (!file) return;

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
        (data.version !== 1 && data.version !== 2 && data.version !== 3 && data.version !== 4 && data.version !== 5 && data.version !== 6) ||
        !importedState ||
        !importedHistory ||
        importedHistory.length > 50 ||
        importedHistory.some((item) => item === null)
      ) {
        throw new Error('Unsupported backup file.');
      }

      if (window.confirm('Replace your current draft and saved history with this backup? Download unreadable data first if needed.')) {
        // Explicit import is a user-approved replacement. Do not claim success if saving fails.
        if (!saveState(importedState) || !writePersisted(storageKeys().history, importedHistory)) {
          setStorageFailed(true);
          throw new Error('Could not fully save imported data. Keep the original backup file.');
        }
        setState(importedState);
        setHistory(importedHistory as SavedSettlement[]);
        setDraftLocked(false);
        setHistoryLocked(false);
        setTab('reports');
        setSettingsOpen(false);
      }
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not import backup.');
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  };

  return (
    <Layout
      footer={
        <div className="flex justify-center py-4">
          <Button type="button" variant="ghost" onClick={scrollToTop}>
            <ArrowUp size={16} aria-hidden="true" /> Back to top
          </Button>
        </div>
      }
      header={
        <WorkflowHeader
          serviceDate={state.date}
          onDateChange={date => setState(current => ({ ...current, date }))}
          onNewService={() => replace(initialState())}
          onBackup={exportBackup}
          onImport={() => importRef.current?.click()}
          onSettings={() => {
            setSettingsOpen(true);
            window.requestAnimationFrame(scrollToTop);
          }}
        />
      }
    >
      <ServiceTotalsOverview totals={result.totals} />

      {draftLocked && (
        <div className="notice" role="alert">
          <p>Saved draft could not be read. Its original data is preserved and autosave is paused.</p>
          <Button variant="outline" size="sm" onClick={() => downloadDamaged('draft')}>Download unreadable draft</Button>
          <Button variant="ghost" size="sm" onClick={() => discardDamaged('draft')}>Start a new draft</Button>
        </div>
      )}
      {historyLocked && (
        <div className="notice" role="alert">
          <p>Saved settlement history could not be read. It has not been overwritten.</p>
          <Button variant="outline" size="sm" onClick={() => downloadDamaged('history')}>Download unreadable history</Button>
          <Button variant="ghost" size="sm" onClick={() => discardDamaged('history')}>Reset saved history</Button>
        </div>
      )}
      {storageFailed && (
        <div className="notice" role="alert">
          Browser storage failed or is unavailable. Export a backup before closing this page.
        </div>
      )}
      {result.errors.length > 0 && state.servers.length > 0 && (
        <div className="notice no-print" role="status">
          {result.errors.length} input issue{result.errors.length === 1 ? '' : 's'} to resolve before settlement.
          <Button variant="ghost" size="sm" className="text-button" onClick={() => setTab('settlement')}>
            View details
          </Button>
        </div>
      )}

      <input
        ref={importRef}
        type="file"
        className="sr-only"
        aria-label="Import JSON backup"
        accept="application/json,.json"
        onChange={(event) => { void importBackup(event.target.files?.[0]); }}
      />

      <WorkflowTabs
        selected={settingsOpen ? undefined : tab}
        onSelect={next => { setSettingsOpen(false); setTab(next); }}
      />

      <section className="app-content" aria-label={settingsOpen ? 'Settings' : 'Workflow content'}>
        {settingsOpen ? (
          <Settings
            state={state}
            onChange={setState}
            onClose={() => setSettingsOpen(false)}
          />
        ) : (
          <>
        {tab === 'reports' && (
          <>
            <Reports state={state} onChange={setState} />
            {state.servers.length > 0 && (
              <div className="next-row">
                <Button onClick={() => advanceTo('staff')}>
                  Next: Support & split <ArrowRight size={16} aria-hidden="true" />
                </Button>
              </div>
            )}
          </>
        )}
        {tab === 'staff' && (
          <>
            <Staff state={state} onChange={setState} result={result} />
            <div className="next-row">
              <Button onClick={() => advanceTo('settlement')}>
                View settlement <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </div>
          </>
        )}
        {tab === 'settlement' && (
          <Results state={state} result={result} onChange={setState} onFinalize={finalize} />
        )}
        {tab === 'history' && (
          <HistoryPanel
            items={history}
            onOpen={(selected) => replace(structuredClone(selected))}
            onDelete={(id) => {
              if (window.confirm('Delete this saved settlement?')) {
                setHistory((items) => items.filter((item) => item.id !== id));
              }
            }}
          />
        )}
          </>
        )}
      </section>
    </Layout>
  );
};

export default App;
