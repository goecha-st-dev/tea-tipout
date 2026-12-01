import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUp, Download } from 'lucide-react';
import { Layout, MetricOverview, WorkflowHeader, WorkflowTabs } from '@/components';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { HistoryPanel, Reports, Results, Staff } from '@/features';
import { initialState } from '@/lib/defaults';
import { calculateSettlement } from '@/lib/settlement';
import { downloadText, loadState, normalizeState, saveState } from '@/lib/storage';

const HISTORY_KEY = 'tea-tipout-mira-history-v1';

const normalizeSavedSettlement = (item: unknown): SavedSettlement | null => {
  if (!item || typeof item !== 'object') return null;
  const entry = item as Record<string, unknown>;
  const state = normalizeState(entry.state);
  return typeof entry.id === 'string' && typeof entry.at === 'string' && state
    ? { id: entry.id, at: entry.at, state }
    : null;
};

const loadHistory = (): SavedSettlement[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return saved
      .map(normalizeSavedSettlement)
      .filter((item): item is SavedSettlement => item !== null)
      .slice(0, 50);
  } catch {
    return [];
  }
};

const App = () => {
  const [state, setState] = useState<ServiceState>(loadState);
  const [history, setHistory] = useState<SavedSettlement[]>(loadHistory);
  const [tab, setTab] = useState<WorkflowTab>('reports');
  const [storageFailed, setStorageFailed] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const result = useMemo(() => calculateSettlement(state), [state]);

  useEffect(() => {
    setStorageFailed(!saveState(state));
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      setStorageFailed(true);
    }
  }, [history]);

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

    setHistory((items) => [
      { id: crypto.randomUUID(), at: new Date().toISOString(), state: structuredClone(state) },
      ...items,
    ].slice(0, 50));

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

      if (window.confirm('Replace your current draft and saved history with this backup?')) {
        setState(importedState);
        setHistory(importedHistory as SavedSettlement[]);
        setTab('reports');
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
          onNewService={() => replace(initialState())}
        />
      }
    >
      <MetricOverview result={result} />

      {storageFailed && (
        <div className="notice" role="alert">
          Browser storage is unavailable. Export a backup before closing this page.
        </div>
      )}
      {result.errors.length > 0 && (
        <div className="notice no-print" role="status">
          {result.errors.length} input issue{result.errors.length === 1 ? '' : 's'} to resolve before settlement.
          <Button variant="ghost" size="sm" className="text-button" onClick={() => setTab('settlement')}>
            View details
          </Button>
        </div>
      )}

      <Form className="toolbar no-print" aria-label="Service date and backups">
        <Field
          label="Service date"
          className="date-field"
          type="date"
          value={state.date}
          onChange={(event) => setState((current) => ({ ...current, date: event.target.value }))}
        />
        <div className="toolbar-right">
          <Button variant="ghost" size="sm" onClick={exportBackup}>
            <Download size={15} aria-hidden="true" /> Backup
          </Button>
          <Button variant="ghost" size="sm" onClick={() => importRef.current?.click()}>
            Import
          </Button>
          <input
            ref={importRef}
            type="file"
            className="sr-only"
            aria-label="Import JSON backup"
            accept="application/json,.json"
            onChange={(event) => { void importBackup(event.target.files?.[0]); }}
          />
        </div>
      </Form>

      <WorkflowTabs selected={tab} onSelect={setTab} />

      <section className="app-content" aria-label="Workflow content">
        {tab === 'reports' && (
          <>
            <Reports state={state} onChange={setState} />
            <div className="next-row">
              <Button onClick={() => advanceTo('staff')}>
                Next: Support & split <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </div>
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
      </section>
    </Layout>
  );
};

export default App;
