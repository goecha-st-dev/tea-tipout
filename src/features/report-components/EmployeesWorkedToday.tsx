import { useState, type Dispatch, type SetStateAction } from 'react';
import { Plus, ChevronDown, Trash2 } from 'lucide-react';
import { addAndFocus, entryId } from '@/components/ui/entry-focus';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { OutletField } from '@/components/ui/outlet-field';
import { ROLE_ORDER, newSupport, newMiscTipout, roleName } from '@/lib/defaults';
import { duplicateDisplayNames } from '@/lib/employee-names';
import { outletCatalog, selectOutlet } from '@/lib/outlets';
import { withRoleAttendance, removeRosterSupport } from '@/lib/attendance';
import { addSupportEmployee, updateSupportEmployee } from '@/lib/service-updates';
import { cents } from '@/lib/money';
import { MiscTipoutGrid } from './MiscTipoutGrid';

interface EmployeesWorkedTodayProps {
  state: ServiceState;
  onChange: Dispatch<SetStateAction<ServiceState>>;
  onAddServer: () => void;
}
type RosterRole = 'server' | Role | 'misc';
const order: RosterRole[] = ['server', ...ROLE_ORDER, 'misc'];
const title = (role: RosterRole) => role === 'server' ? 'Servers' : role === 'misc' ? 'Miscellaneous' : roleName[role];

export const EmployeesWorkedToday = ({ state, onChange, onAddServer }: EmployeesWorkedTodayProps) => {
  const [expanded, setExpanded] = useState<ReadonlySet<RosterRole>>(() => new Set(order.filter(role => role === 'server' ? state.servers.length > 0 : role === 'misc' ? !!state.miscTipouts?.length : state.support.some(person => person.role === role))));
  const [collapsed, setCollapsed] = useState(false);
  const outlets = outletCatalog(state);
  const duplicates = duplicateDisplayNames(state);
  const count = (role: RosterRole) => role === 'server' ? state.servers.length : role === 'misc' ? state.miscTipouts?.length ?? 0 : state.support.filter(person => person.role === role).length;
  const salesCents = state.servers.reduce((sum, person) => {
    try { return sum + cents(person.netSales); } catch { return sum; }
  }, 0);
  const open = (role: RosterRole) => setExpanded(current => new Set([...current, role]));
  const add = (role: RosterRole) => {
    open(role);
    if (role === 'server') onAddServer();
    else if (role === 'misc') {
      const item = newMiscTipout();
      addAndFocus(() => onChange(current => ({ ...current, miscTipouts: [...(current.miscTipouts ?? []), item] })), entryId('misc', item.id));
    } else {
      const employee = newSupport(role);
      addAndFocus(() => onChange(current => addSupportEmployee(current, employee)), entryId('roster', employee.id));
    }
  };
  const toggle = (role: RosterRole, checked: boolean) => {
    if (checked) { add(role); return; }
    if (!window.confirm(`Mark ${title(role).toLowerCase()} as not working today? This removes their current entries and payouts.`)) return;
    if (role === 'server') onChange(current => ({ ...current, servers: [] }));
    else if (role === 'misc') onChange(current => ({ ...current, miscTipouts: [] }));
    else onChange(current => withRoleAttendance(current, role, false));
    setExpanded(current => new Set([...current].filter(item => item !== role)));
  };
  return (
    <section className="daily-roster" aria-label="Employees worked today">
      <button className="daily-roster-title" type="button" aria-expanded={!collapsed} onClick={() => setCollapsed(value => !value)}>
        <strong>Employees worked today</strong><small>{state.servers.length} servers · {state.support.length + (state.miscTipouts?.length ?? 0)} support</small><ChevronDown size={18} aria-hidden="true" />
      </button>
      {!collapsed && <div className="daily-roster-body">
        <div className="roster-attendance-grid">
          {order.map(role => <CheckboxField key={role} label={`${title(role)} today?`} checked={count(role) > 0}
            onChange={event => toggle(role, event.target.checked)} />)}
        </div>
        {order.filter(role => count(role) > 0).map(role => {
          const isOpen = expanded.has(role);
          const rows = role === 'server' ? state.servers : role === 'misc' ? [] : state.support.filter(person => person.role === role);
          return <section key={role} className="roster-section">
            <div className="roster-section-heading">
              <button type="button" aria-expanded={isOpen} onClick={() => setExpanded(current => {
                const next = new Set(current); if (next.has(role)) next.delete(role); else next.add(role); return next;
              })}><strong>{title(role)}</strong><small>{count(role)}</small><ChevronDown size={16} aria-hidden="true" /></button>
              <Button size="sm" variant="ghost" aria-label={`Add ${title(role)}`} onClick={() => add(role)}><Plus size={17} aria-hidden="true" /> Add</Button>
            </div>
            {isOpen && (role === 'misc' ? <MiscTipoutGrid state={state} onChange={onChange} salesCents={salesCents} /> :
              <div className={`roster-name-grid${role === 'bartender' ? ' roster-name-grid--bar' : ''}`}>
                {rows.map(person => <div key={person.id} className="roster-person">
                  <Field id={entryId('roster', person.id)} label="Name" value={person.name} onChange={event => {
                    const name = event.target.value;
                    if (role === 'server') onChange(current => ({ ...current, servers: current.servers.map(row => row.id === person.id ? { ...row, name } : row) }));
                    else onChange(current => updateSupportEmployee(current, person.id, { name }));
                  }} />
                  {role === 'bartender' && 'outlet' in person && <OutletField name={person.name} value={person.outlet} outlets={outlets}
                    onValueChange={name => onChange(current => selectOutlet(current, person.id, name))} />}
                  <Button size="sm" variant="ghost" aria-label={`Remove ${person.name || title(role)}`} onClick={() => {
                    if (!window.confirm('Remove this employee and their current service entries?')) return;
                    if (role === 'server') onChange(current => ({ ...current, servers: current.servers.filter(row => row.id !== person.id) }));
                    else onChange(current => removeRosterSupport(current, person.id));
                  }}><Trash2 size={16} aria-hidden="true" /></Button>
                  {duplicates.has(person.id) && <small className="roster-duplicate">{duplicates.get(person.id)} · Possible duplicate</small>}
                </div>)}
              </div>)}
          </section>;
        })}
      </div>}
    </section>
  );
};
