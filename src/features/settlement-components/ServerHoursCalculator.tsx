import { useMemo, useState } from 'react';
import { Calculator, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { EditableWorkspaceGrid, type EditableGridColumn } from '@/components/ui/workspace-grid';
import { WorkspaceDisclosure } from '@/components/ui/workspace-disclosure';
import { ValidationContext } from '@/components/ui/validation';
import { calculateSettlement } from '@/lib/settlement';
import { newId } from '@/lib/defaults';
import { usd } from '@/lib/money';
import { reportFieldId } from '@/lib/validation-targets';
import './server-hours-calculator.css';

interface Props {
  state: ServiceState;
  onChange: (state: ServiceState) => void;
}

type HourlyRow = SettlementOnlyServer & { settlementOnly?: boolean };

export function HourlyEditor({ state, onChange, onClose, fromTools = false }: Props & {
  onClose: () => void;
  fromTools?: boolean;
}) {
  const [mode, setMode] = useState<SplitMode>(state.serverSplit);
  const [hours, setHours] = useState<Record<string, string>>(() =>
    Object.fromEntries(state.servers.map(server => [server.id, server.hours])));
  const [extra, setExtra] = useState<SettlementOnlyServer[]>(() => state.settlementOnlyServers ?? []);
  const addServer = () => {
    setMode('hours');
    setExtra(current => [...current, { id: newId(), name: '', hours: '' }]);
  };
  const editExtra = (id: string, changes: Partial<Pick<SettlementOnlyServer, 'name' | 'hours'>>) =>
    setExtra(current => current.map(row => row.id === id ? { ...row, ...changes } : row));

  const candidate = useMemo<ServiceState>(() => ({
    ...state,
    version: extra.length ? 7 : 6,
    settlementOnlyServers: extra.length ? extra.map(row => ({ ...row, name: row.name.trim() })) : undefined,
    serverSplit: mode,
    servers: state.servers.map(server => ({ ...server, hours: hours[server.id] ?? server.hours })),
  }), [state, mode, hours, extra]);
  const rows: HourlyRow[] = [
    ...candidate.servers,
    ...extra.map(row => ({ ...row, settlementOnly: true })),
  ];
  const preview = useMemo(() => calculateSettlement(candidate), [candidate]);
  const missingHours = mode === 'hours' && rows.some(row => !row.hours.trim());
  const valid = preview.errors.length === 0 && !missingHours;
  const issues = preview.issues.map(issue => issue.location?.fieldId && candidate.servers.some(server => reportFieldId(server.id,'hours') === issue.location?.fieldId) ? { ...issue, location: { ...issue.location, fieldId: 'tool-' + issue.location.fieldId } } : issue);
  const targets = new Map(preview.servers.map(server => [server.id, server]));
  const columns: EditableGridColumn<HourlyRow>[] = [
    { key: 'name', label: 'Server', width: 'minmax(0,1fr)', render: (server, index) =>
      server.settlementOnly ? <div className="hourly-extra-server">
        <Field id={'tool-name-' + server.id} label={'Settlement-only server name ' + (index - candidate.servers.length + 1)}
          placeholder="Server name" maxLength={80} value={server.name}
          onChange={event => editExtra(server.id, { name: event.target.value })} />
        <Button size="sm" variant="ghost" aria-label={'Remove ' + (server.name.trim() || 'settlement-only server')}
          onClick={() => setExtra(current => current.filter(row => row.id !== server.id))}>
          <X size={16} aria-hidden="true" />
        </Button>
      </div> : <span className="hourly-server-name">{targets.get(server.id)?.name || server.name || 'Server ' + (index + 1)}</span> },
    ...(mode === 'hours' ? [{
      key: 'hours', label: 'Hours', width: '4.5rem', align: 'end' as const,
      render: (server: HourlyRow, index: number) => <Field id={'tool-' + reportFieldId(server.id, 'hours')}
        label={'Hours for ' + (targets.get(server.id)?.name || server.name || 'server ' + (index + 1))}
        inputMode="decimal" placeholder="0" maxLength={16} value={server.hours}
        onChange={event => {
          const value = event.target.value;
          if (server.settlementOnly) editExtra(server.id, { hours: value });
          else setHours(current => ({ ...current, [server.id]: value }));
        }} />,
    }] : []),
    { key: 'takeHome', label: 'Take-home', width: 'minmax(5.5rem,auto)', align: 'end',
      render: server => <span className="editable-grid-output">{valid ? usd(targets.get(server.id)?.takeHomeCents ?? 0) : '—'}</span> },
  ];
  return <div className="hourly-tool-editor">
    <div className="hourly-tool-mode" role="group" aria-label="Server tip distribution">
      <Button size="sm" variant="outline" aria-pressed={mode === 'equal'} onClick={() => setMode('equal')}>Equal</Button>
      <Button size="sm" variant="outline" aria-pressed={mode === 'hours'} onClick={() => setMode('hours')}>By hours</Button>
    </div>
    <div className="hourly-tool-total"><span>Pool after support</span><strong>{usd(preview.totals.serverPoolCents)}</strong></div>
    <ValidationContext.Provider value={issues}>
      <EditableWorkspaceGrid items={rows} columns={columns} label="Server hourly calculator"
        rowLabel={server => 'Hours and take-home for ' + (server.name || 'new server')} />
    </ValidationContext.Provider>
    {fromTools && <Button className="hourly-add-server" size="sm" variant="outline" onClick={addServer} disabled={rows.length >= 50}>
      <Plus size={16} aria-hidden="true" /> Add server
    </Button>}
    {fromTools && <small className="hourly-tool-hint">Extra servers stay here until applied. They get a settlement row, not a POS report.</small>}
    {mode === 'hours' && <small className="hourly-tool-hint">Enter actual hours. 0 hours receives no share.</small>}
    {!valid && <p role="status" className="hourly-tool-error">{preview.errors[0] || 'Enter hours for every server.'}</p>}
    <div className="hourly-tool-actions">
      <Button size="sm" variant="outline" onClick={onClose}>Cancel</Button>
      <Button size="sm" disabled={!valid} onClick={() => { onChange(candidate); if (!fromTools) onClose(); }}>
        {fromTools ? 'Apply to Settlement' : 'Apply split'}
      </Button>
    </div>
  </div>;
}

/** Preview edits in isolation; only Apply changes the service (one undoable edit). */
export function ServerHoursCalculator({ state, onChange }: Props) {
  const [open,setOpen] = useState(false);
  if (!state.servers.length && !state.settlementOnlyServers?.length) return null;
  return <WorkspaceDisclosure className="hourly-server-tool no-print" title="Server hourly calculator"
    icon={Calculator} description={state.serverSplit === 'hours' ? 'By hours · applied' : 'Equal split · optional tool'}
    open={open} onToggle={() => setOpen(value => !value)}>
    {open && <HourlyEditor state={state} onChange={onChange} onClose={() => setOpen(false)} />}
  </WorkspaceDisclosure>;
}
