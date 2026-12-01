import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Download, History, RotateCcw, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Reports } from '@/features/Reports';
import { Staff } from '@/features/Staff';
import { Results } from '@/features/Results';
import { demoState, initialState } from '@/lib/defaults';
import { calculateSettlement } from '@/lib/settlement';
import { downloadText, loadState, saveState, validState } from '@/lib/storage';
import { usd } from '@/lib/money';

type Tab = 'reports' | 'staff' | 'settlement' | 'history';
type Saved = { id: string; at: string; state: ServiceState };
const HISTORY_KEY = 'tea-tipout-mira-history-v1';
function loadHistory(): Saved[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((x): x is Saved => !!x && typeof x.id === 'string' && typeof x.at === 'string' && validState(x.state)).slice(0, 50) : [];
  } catch { return []; }
}
function App() {
  const [state, setState] = useState<ServiceState>(loadState);
  const [history, setHistory] = useState<Saved[]>(loadHistory);
  const [tab, setTab] = useState<Tab>('reports');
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
        setState(data.state); setHistory(data.history as Saved[]); setTab('reports');
      }
    } catch (e) { window.alert((e as Error).message || 'Could not import backup.'); }
    finally { if (importRef.current) importRef.current.value = ''; }
  };
  return <div className="app-shell">
    <header className="site-header no-print">
      <div className="brand"><div className="brand-mark"><Sparkles size={20}/></div><div><span className="eyebrow">Tea Service · MVP</span><h1>Tipout Studio</h1></div></div>
      <div className="header-actions">
        <Button variant="outline" size="sm" onClick={() => replace(demoState())}>Load example</Button>
        <Button variant="ghost" size="sm" onClick={() => replace(initialState())}><RotateCcw size={15}/> New service</Button>
      </div>
    </header>
    <main>
      <div className="hero no-print"><div><span className="hero-kicker">NIGHTLY SETTLEMENT</span><h2>Fair payouts, zero guesswork.</h2><p>Calculate support tipouts, keep payouts whole, and reconcile every server's final take-home.</p></div><div className="hero-icon"><Wallet size={30}/></div></div>
      <section className="metric-grid no-print" aria-label="Settlement totals">
        <div className="metric"><span>Reported tips</span><strong>{usd(result.totals.tipsCents)}</strong></div>
        <div className="metric"><span>Actual support tipout</span><strong>{usd(result.totals.supportCents)}</strong></div>
        <div className="metric featured"><span>Server take-home pool</span><strong>{usd(Math.max(0, result.totals.serverPoolCents))}</strong></div>
      </section>
      {storageFailed && <div className="notice" role="alert">Browser storage is unavailable. Export a backup before closing this page.</div>}
      {result.errors.length > 0 && <div className="notice no-print" role="status">{result.errors.length} input issue{result.errors.length === 1 ? '' : 's'} to resolve before settlement. <button className="text-button" onClick={() => setTab('settlement')}>View details</button></div>}
      <div className="toolbar no-print"><Field label="Service date" className="date-field" type="date" value={state.date} onChange={e => setState(s => ({ ...s, date: e.target.value }))}/><div className="toolbar-right"><Button variant="ghost" size="sm" onClick={exportBackup}><Download size={15}/> Backup</Button><Button variant="ghost" size="sm" onClick={() => importRef.current?.click()}>Import</Button><input className="sr-only" type="file" accept="application/json,.json" ref={importRef} onChange={e => { void importBackup(e.target.files?.[0]); }}/></div></div>
      <nav className="tabs no-print" aria-label="Workflow">
        {([['reports', '1. Reports'], ['staff', '2. Support & split'], ['settlement', '3. Settle'], ['history', 'History']] as Array<[Tab,string]>).map(([key, text]) => <button key={key} className={tab === key ? 'selected' : ''} onClick={() => setTab(key)} aria-current={tab === key ? 'step' : undefined}>{key === 'history' && <History size={14}/>} {text}</button>)}
      </nav>
      <div className="app-content">
        {tab === 'reports' && <><Reports state={state} onChange={setState}/><div className="next-row"><Button onClick={() => setTab('staff')}>Next: Support & split <ArrowRight size={16}/></Button></div></>}
        {tab === 'staff' && <><Staff state={state} onChange={setState} result={result}/><div className="next-row"><Button onClick={() => setTab('settlement')}>View settlement <ArrowRight size={16}/></Button></div></>}
        {tab === 'settlement' && <Results state={state} result={result} onFinalize={finalize}/>}
        {tab === 'history' && <Card><CardHeader><CardTitle>Saved settlement history</CardTitle><p>Local to this browser. This is not cloud backup.</p></CardHeader><CardContent>{history.length ? history.map(item => <div key={item.id} className="history-row"><div><strong>{item.state.date}</strong><small>{item.state.servers.length} servers · Saved {new Date(item.at).toLocaleString()}</small></div><div className="action-row"><Button size="sm" variant="outline" onClick={() => replace(structuredClone(item.state))}>Open</Button><Button size="sm" variant="ghost" onClick={() => { if (window.confirm('Delete this saved settlement?')) setHistory(h => h.filter(x => x.id !== item.id)); }}>Delete</Button></div></div>) : <p>No saved settlements yet.</p>}</CardContent></Card>}
      </div>
    </main>
    <footer className="app-footer no-print"><ShieldCheck size={15}/> Local-first MVP. No login, payment processing, or server connection. Verify calculations with one real POS report before using at work.</footer>
  </div>;
}
export default App;
