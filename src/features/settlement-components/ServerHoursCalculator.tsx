import { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { EditableWorkspaceGrid, type EditableGridColumn } from '@/components/ui/workspace-grid';
import { WorkspaceDisclosure } from '@/components/ui/workspace-disclosure';
import { ValidationContext } from '@/components/ui/validation';
import { calculateSettlement } from '@/lib/settlement';
import { usd } from '@/lib/money';
import { reportFieldId } from '@/lib/validation-targets';
import './server-hours-calculator.css';

interface Props {
  state: ServiceState;
  onChange: (state: ServiceState) => void;
}

export function HourlyEditor({ state, onChange, onClose }: Props & { onClose: () => void }) {
  const [mode, setMode] = useState<SplitMode>(state.serverSplit);
  const [hours, setHours] = useState<Record<string, string>>(() =>
    Object.fromEntries(state.servers.map(server => [server.id, server.hours])));
  const candidate = useMemo(() => ({
    ...state, serverSplit: mode,
    servers: state.servers.map(server => ({ ...server, hours: hours[server.id] ?? server.hours })),
  }), [state, mode, hours]);
  const preview = useMemo(() => calculateSettlement(candidate), [candidate]);
  const missingHours = mode === 'hours' && candidate.servers.some(server => !server.hours.trim());
  const valid = preview.errors.length === 0 && !missingHours;
  const issues = preview.issues.map(issue => issue.location?.fieldId && candidate.servers.some(server => reportFieldId(server.id,'hours') === issue.location?.fieldId) ? { ...issue, location: { ...issue.location, fieldId: 'tool-' + issue.location.fieldId } } : issue);
  const targets = new Map(preview.servers.map(server => [server.id, server]));
  const columns: EditableGridColumn<ServerReport>[] = [
    { key:'name', label:'Server', width:'minmax(0,1fr)', render:(server,index) =>
      <span className="hourly-server-name">{targets.get(server.id)?.name || server.name || 'Server '+(index+1)}</span> },
    ...(mode === 'hours' ? [{
      key:'hours', label:'Hours', width:'4.5rem', align:'end' as const,
      render:(server:ServerReport) => <Field id={'tool-'+reportFieldId(server.id,'hours')} label={'Hours for '+(targets.get(server.id)?.name || server.name)}
        inputMode="decimal" placeholder="0" value={hours[server.id] ?? server.hours}
        onChange={event => setHours(current => ({ ...current, [server.id]:event.target.value }))} />,
    }] : []),
    { key:'takeHome', label:'Take-home', width:'minmax(5.5rem,auto)', align:'end',
      render:server => <span className="editable-grid-output">{valid ? usd(targets.get(server.id)?.takeHomeCents ?? 0) : '—'}</span> },
  ];
  return <div className="hourly-tool-editor">
    <div className="hourly-tool-mode" role="group" aria-label="Server tip distribution">
      <Button size="sm" variant="outline" aria-pressed={mode === 'equal'} onClick={() => setMode('equal')}>Equal</Button>
      <Button size="sm" variant="outline" aria-pressed={mode === 'hours'} onClick={() => setMode('hours')}>By hours</Button>
    </div>
    <div className="hourly-tool-total"><span>Pool after support</span><strong>{usd(preview.totals.serverPoolCents)}</strong></div>
    <ValidationContext.Provider value={issues}>
      <EditableWorkspaceGrid items={candidate.servers} columns={columns} label="Server hourly calculator"
        rowLabel={server => 'Hours and take-home for '+server.name} />
    </ValidationContext.Provider>
    {mode === 'hours' && <small className="hourly-tool-hint">Enter actual hours. 0 hours receives no share.</small>}
    {!valid && <p role="status" className="hourly-tool-error">{preview.errors[0] || 'Enter hours for every server.'}</p>}
    <div className="hourly-tool-actions">
      <Button size="sm" variant="outline" onClick={onClose}>Cancel</Button>
      <Button size="sm" disabled={!valid} onClick={() => { onChange(candidate); onClose(); }}>Apply split</Button>
    </div>
  </div>;
}

/** Preview edits in isolation; only Apply changes the service (one undoable edit). */
export function ServerHoursCalculator({ state, onChange }: Props) {
  const [open,setOpen] = useState(false);
  if (!state.servers.length) return null;
  return <WorkspaceDisclosure className="hourly-server-tool no-print" title="Server hourly calculator"
    icon={Calculator} description={state.serverSplit === 'hours' ? 'By hours · applied' : 'Equal split · optional tool'}
    open={open} onToggle={() => setOpen(value => !value)}>
    {open && <HourlyEditor state={state} onChange={onChange} onClose={() => setOpen(false)} />}
  </WorkspaceDisclosure>;
}
