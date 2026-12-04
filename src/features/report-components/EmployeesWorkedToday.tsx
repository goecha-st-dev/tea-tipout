import { confirmAction } from '@/lib/confirmation';
import { useId, useState, type Dispatch, type SetStateAction } from 'react';
import { Plus, ChevronDown, Trash2, UsersRound } from 'lucide-react';
import { addAndFocus, entryId } from '@/components/ui/entry-focus';
import { BulkDisclosureActions } from '@/components/ui/bulk-disclosure-actions';
import { toggleDisclosure } from '@/lib/disclosure-state';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { OutletField } from '@/components/ui/outlet-field';
import { ROLE_ORDER, newMiscTipout, roleName } from '@/lib/defaults';
import { duplicateDisplayNames } from '@/lib/employee-names';
import { addAndSelectOutlet, outletCatalog, selectOutlet } from '@/lib/outlets';
import { withRoleAttendance, removeRosterSupport } from '@/lib/attendance';
import { updateSupportEmployee } from '@/lib/service-updates';
import { cents } from '@/lib/money';
import { MiscTipoutGrid } from './MiscTipoutGrid';
import { InlineEmployeePicker } from '../InlineEmployeePicker';

interface EmployeesWorkedTodayProps {
  state: ServiceState;
  onChange: Dispatch<SetStateAction<ServiceState>>;
}
type RosterRole = 'server' | Role | 'misc';
const order: RosterRole[] = ['server', ...ROLE_ORDER, 'misc'];
const title = (role: RosterRole) => role === 'server' ? 'Servers' : role === 'misc' ? 'Miscellaneous' : roleName[role];

export const EmployeesWorkedToday = ({ state, onChange }: EmployeesWorkedTodayProps) => {
  const [expanded, setExpanded] = useState<ReadonlySet<RosterRole>>(() => new Set(order.filter(role => role === 'server' ? state.servers.length > 0 : role === 'misc' ? !!state.miscTipouts?.length : state.support.some(person => person.role === role))));
  const [pickingRole, setPickingRole] = useState<DirectoryRole | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const bodyId = useId();
  const outlets = outletCatalog(state);
  const duplicates = duplicateDisplayNames(state);
  const count = (role: RosterRole) => role === 'server' ? state.servers.length : role === 'misc' ? state.miscTipouts?.length ?? 0 : state.support.filter(person => person.role === role).length;
  const activeRoles = order.filter(role => count(role) > 0 || role === pickingRole);
  const supportCount = state.support.length + (state.miscTipouts?.length ?? 0);
  const salesCents = state.servers.reduce((sum, person) => {
    try { return sum + cents(person.netSales); } catch { return sum; }
  }, 0);
  const open = (role: RosterRole) => setExpanded(current => new Set([...current, role]));
  const add = (role: RosterRole) => {
    open(role);
    if (role === 'misc') {
      const item = newMiscTipout();
      addAndFocus(() => onChange(current => ({ ...current, miscTipouts: [...(current.miscTipouts ?? []), item] })), entryId('misc', item.id));
    } else {
      setPickingRole(role);
    }
  };
  const toggle = async (role: RosterRole, checked: boolean) => {
    if (checked) { add(role); return; }
    if (role === pickingRole && !count(role)) { setPickingRole(null); return; }
    if (!await confirmAction(`Mark ${title(role).toLowerCase()} as not working today? This removes their current entries and payouts.`)) return;
    if (role === 'server') onChange(current => ({ ...current, servers: [] }));
    else if (role === 'misc') onChange(current => ({ ...current, miscTipouts: [] }));
    else onChange(current => withRoleAttendance(current, role, false));
    setPickingRole(current => current === role ? null : current);
    setExpanded(current => new Set([...current].filter(item => item !== role)));
  };
  return (
    <section className="daily-roster" aria-label="Employees worked today">
      <div className="daily-roster-heading">
        <button className="daily-roster-title" type="button" aria-expanded={!collapsed} aria-controls={bodyId} onClick={() => setCollapsed(value => !value)}>
          <UsersRound size={23} aria-hidden="true" className="roster-heading-icon" />
          <span className="roster-heading-copy"><strong>Employees worked today</strong><small>Manage today's team</small></span>
          <ChevronDown size={19} className={collapsed ? 'roster-chevron' : 'roster-chevron is-open'} aria-hidden="true" />
        </button>
        <div className="roster-summary">
          <span><strong>{state.servers.length}</strong> {state.servers.length === 1 ? 'server' : 'servers'}</span>
          <span><strong>{supportCount}</strong> support</span>
        </div>
        {activeRoles.length > 0 && <BulkDisclosureActions label="Employee role sections" ids={activeRoles}
          expanded={collapsed ? new Set<RosterRole>() : expanded}
          onExpandAll={() => { setCollapsed(false); setExpanded(new Set(activeRoles)); }}
          onCloseAll={() => { setPickingRole(null); setExpanded(new Set()); }} />}
      </div>
      {!collapsed && <div id={bodyId} className="daily-roster-body">
        <div className="roster-attendance-grid">
          {order.map(role => <CheckboxField key={role} label={`${title(role)} today?`} checked={count(role) > 0 || pickingRole === role}
            onChange={event => toggle(role, event.target.checked)} />)}
        </div>
        {activeRoles.map(role => {
          const isOpen = expanded.has(role);
          const rows = role === 'server' ? state.servers : role === 'misc' ? [] : state.support.filter(person => person.role === role);
          return <section key={role} className="roster-section">
            <div className="roster-section-heading">
              <button type="button" aria-expanded={isOpen} onClick={() => setExpanded(current => toggleDisclosure(current, role))}><strong>{title(role)}</strong><small className="roster-role-count">{count(role)}</small><ChevronDown size={16} className={isOpen ? 'roster-chevron is-open' : 'roster-chevron'} aria-hidden="true" /></button>
              <Button size="sm" variant="ghost" aria-label={`Add ${title(role)}`} onClick={() => add(role)}><Plus size={17} aria-hidden="true" /> Add</Button>
            </div>
            {isOpen && role !== 'misc' && pickingRole === role && <InlineEmployeePicker key={role} state={state} role={role} onChange={onChange} onClose={() => setPickingRole(null)} />}
            {isOpen && (role === 'misc' ? <MiscTipoutGrid state={state} onChange={onChange} salesCents={salesCents} /> :
              <div className={`roster-name-grid${role === 'bartender' ? ' roster-name-grid--bar' : ''}`}>
                {rows.map(person => <div key={person.id} className="roster-person">
                  <Field id={entryId('roster', person.id)} label="Name" value={person.name} onChange={event => {
                    const name = event.target.value;
                    if (role === 'server') onChange(current => ({ ...current, servers: current.servers.map(row => row.id === person.id ? { ...row, name } : row) }));
                    else onChange(current => updateSupportEmployee(current, person.id, { name }));
                  }} />
                  {role === 'bartender' && 'outlet' in person && <OutletField name={person.name} value={person.outlet} outlets={outlets}
                    onValueChange={name => onChange(current => selectOutlet(current, person.id, name))}
                    onAddOutlet={name => onChange(current => addAndSelectOutlet(current, person.id, name))} />}
                  <Button size="sm" variant="ghost" aria-label={`Remove ${person.name || title(role)}`} onClick={async () => {
                    if (!await confirmAction('Remove this employee and their current service entries?')) return;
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
