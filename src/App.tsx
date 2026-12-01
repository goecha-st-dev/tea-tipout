import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Download, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { MetricOverview, WorkflowHeader, WorkflowTabs } from '@/components';
import { HistoryPanel, Reports, Results, Staff } from '@/features';
import { demoState, initialState } from '@/lib/defaults';
import { calculateSettlement } from '@/lib/settlement';
import { downloadText, loadState, saveState, validState } from '@/lib/storage';

const HISTORY_KEY = 'tea-tipout-mira-history-v1';
function loadHistory(): SavedSettlement[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((x): x is SavedSettlement => !!x && typeof x.id === 'string' && typeof x.at === 'string' && validState(x.state)).slice(0, 50) : [];
  } catch { return []; }
}
function App() {
  const [state, setState] = useState<ServiceState>(loadState);
  const [history, setHistory] = useState<SavedSettlement[]>(loadHistory);
  const [tab, setTab] = useState<WorkflowTab>('reports');
  const [storageFailed, setStorageFailed] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const result = useMemo(() => calculateSettlement(state), [state]);
  useEffect(() => { setStorageFailed(!saveState(state)); }, [state]);
  useEffect(() => { try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch { setStorageFailed(true); } }, [history]);
  const replace = (next: ServiceState) => { if (window.confirm('Replace the current draft? Export a backup first if needed.')) { setState(next); setTab('reports'); } };
  const finalize = () => {
    if (result.errors.length) return;
    if (!window.confirm(`Save the finalized ${state.date} settlement to this browser?`)) return;
    setHistory(old => [{ id: crypto.randomUUID(), at: new Date().toISOString(), state: structuredClone(state) }, ...old].slice(0, 50));
    window.alert('Settlement saved to browser history. Export a backup if you need a portable copy.');
  };
  const exportBackup = () => downloadText(`tea-tipout-backup-${state.date}.json`, JSON.stringify({ format: 'tea-tipout-mira', version: 1, state, history }, null, 2), 'application/json');
  const importBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw new Error('Backup is larger than 5 MB.');
      const obj: unknown = JSON.parse(await file.text());
      const data = obj as { format?: string; version?: number; state?: unknown; history?: unknown };
      if (data.format !== 'tea-tipout-mira' || data.version !== 1 || !validState(data.state) || !Array.isArray(data.history) || data.history.length > 50 || !data.history.every(x => !!x && typeof x.id === 'string' && typeof x.at === 'string' && validState(x.state))) throw new Error('Unsupported backup file.');
      if (window.confirm('Replace your current draft and saved history with this backup?')) {
        setState(data.state); setHistory(data.history as SavedSettlement[]); setTab('reports');
      }
    } catch (e) { window.alert((e as Error).message || 'Could not import backup.'); }
    finally { if (importRef.current) importRef.current.value = ''; }
  };
  return <div className="app-shell">
    <WorkflowHeader onLoadExample={() => replace(demoState())} onNewService={() => replace(initialState())} />
    <main>
      <MetricOverview result={result} />
      {storageFailed && <div className="notice" role="alert">Browser storage is unavailable. Export a backup before closing this page.</div>}
      {result.errors.length > 0 && <div className="notice no-print" role="status">{result.errors.length} input issue{result.errors.length === 1 ? '' : 's'} to resolve before settlement. <button className="text-button" onClick={() => setTab('settlement')}>View details</button></div>}
      <div className="toolbar no-print"><Field label="Service date" className="date-field" type="date" value={state.date} onChange={e => setState(s => ({ ...s, date: e.target.value }))}/><div className="toolbar-right"><Button variant="ghost" size="sm" onClick={exportBackup}><Download size={15}/> Backup</Button><Button variant="ghost" size="sm" onClick={() => importRef.current?.click()}>Import</Button><input className="sr-only" type="file" accept="application/json,.json" ref={importRef} onChange={e => { void importBackup(e.target.files?.[0]); }}/></div></div>
      <WorkflowTabs selected={tab} onSelect={setTab} />
      <div className="app-content">
        {tab === 'reports' && <><Reports state={state} onChange={setState}/><div className="next-row"><Button onClick={() => setTab('staff')}>Next: Support & split <ArrowRight size={16}/></Button></div></>}
        {tab === 'staff' && <><Staff state={state} onChange={setState} result={result}/><div className="next-row"><Button onClick={() => setTab('settlement')}>View settlement <ArrowRight size={16}/></Button></div></>}
        {tab === 'settlement' && <Results state={state} result={result} onFinalize={finalize}/>}
        {tab === 'history' && (
          <HistoryPanel
            items={history}
            onOpen={(selected) => replace(structuredClone(selected))}
            onDelete={(id) => {
              if (window.confirm('Delete this saved settlement?')) {
                setHistory(items => items.filter(item => item.id !== id));
              }
            }}
          />
        )}
      </div>
    </main>
    <footer className="app-footer no-print"><ShieldCheck size={15}/> Local-first MVP. No login, payment processing, or server connection. Verify calculations with one real POS report before using at work.</footer>
  </div>;
}
export default App;
