import { confirmAction } from '@/lib/confirmation';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { Plus, Trash2, UsersRound } from 'lucide-react';
import { addAndFocus, entryId } from '@/components/ui/entry-focus';
import { BulkDisclosureActions } from '@/components/ui/bulk-disclosure-actions';
import { toggleDisclosure } from '@/lib/disclosure-state';
import { Button } from '@/components/ui/button';
import { WorkspaceDisclosureRoot, WorkspaceDisclosureHeader, WorkspaceDisclosureToggle, WorkspaceDisclosurePanel } from '@/components/ui/workspace-disclosure';
import { Field } from '@/components/ui/field';
import { MultiSelectDropdown } from '@/components/ui/multi-select-dropdown';
import { OutletField } from '@/components/ui/outlet-field';
import { ROLE_ORDER, newMiscTipout, roleName } from '@/lib/defaults';
import { duplicateDisplayNames } from '@/lib/employee-names';
import { addAndSelectOutlet, outletCatalog, selectOutlet } from '@/lib/outlets';
import { withRoleAttendance, removeRosterSupport } from '@/lib/attendance';
import { updateSupportEmployee } from '@/lib/service-updates';
import { cents } from '@/lib/money';
import { MiscTipoutGrid } from './MiscTipoutGrid';
import { InlineEmployeePicker } from '../InlineEmployeePicker';
import { ServerNamePicker } from '../ServerNamePicker';
import { addServerSlot } from '@/lib/employee-directory';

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
    } else if (role === 'server') {
      onChange(addServerSlot);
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
    <WorkspaceDisclosureRoot render={<section />} className="daily-roster" aria-label="Employees worked today" open={!collapsed} onToggle={() => setCollapsed(current => !current)}>
      <WorkspaceDisclosureHeader className="daily-roster-heading">
        <WorkspaceDisclosureToggle className="daily-roster-title" title="Employees worked today" description="Manage today's team"
          icon={UsersRound} open={!collapsed} />
        <div className="roster-summary">
          <span><strong>{state.servers.length}</strong> {state.servers.length === 1 ? 'server' : 'servers'}</span>
          <span><strong>{supportCount}</strong> support</span>
        </div>
        {activeRoles.length > 0 && <BulkDisclosureActions label="Employee role sections" ids={activeRoles}
          expanded={collapsed ? new Set<RosterRole>() : expanded}
          onExpandAll={() => { setCollapsed(false); setExpanded(new Set(activeRoles)); }}
          onCloseAll={() => { setPickingRole(null); setExpanded(new Set()); }} />}
      </WorkspaceDisclosureHeader>
      <WorkspaceDisclosurePanel className="daily-roster-body">
        <MultiSelectDropdown label="Working roles" placeholder="Select roles for today"
          options={order.map(role => ({ value: role, label: title(role) }))}
          selected={activeRoles}
          onChange={(role, checked) => { void toggle(role, checked); }}
          closeOnSelect />
        {activeRoles.map(role => {
          const isOpen = expanded.has(role);
          const rows = role === 'server' ? state.servers : role === 'misc' ? [] : state.support.filter(person => person.role === role);
          return <WorkspaceDisclosureRoot key={role} render={<section />} className="roster-section" open={isOpen}
            onToggle={() => setExpanded(current => toggleDisclosure(current, role))}>
            <WorkspaceDisclosureHeader className="roster-section-heading">
              <WorkspaceDisclosureToggle title={title(role)} count={count(role)} open={isOpen}
                label={`${title(role)}, ${count(role)} ${role === 'misc' ? 'entries' : count(role) === 1 ? 'employee' : 'employees'}`} />
              <Button size="sm" variant="ghost" aria-label={`Add ${title(role)}`} onClick={() => add(role)}><Plus size={17} aria-hidden="true" /> Add</Button>
            </WorkspaceDisclosureHeader>
            <WorkspaceDisclosurePanel>
            {isOpen && role !== 'misc' && pickingRole === role && <InlineEmployeePicker key={role} state={state} role={role} onChange={onChange} onClose={() => setPickingRole(null)} />}
            {isOpen && (role === 'misc' ? <MiscTipoutGrid state={state} onChange={onChange} salesCents={salesCents} /> :
              <div className={`roster-name-grid${role === 'bartender' ? ' roster-name-grid--bar' : ''}`}>
                {rows.map((person, index) => <div key={person.id} className="roster-person">
                  {role === 'server' ? <ServerNamePicker id={entryId('roster', person.id)} state={state}
                    serverId={person.id} index={index} onChange={onChange} compact /> :
                    <Field id={entryId('roster', person.id)} label="Name" placeholder={role === 'bartender' ? `Bartender ${index + 1}` : undefined} value={person.name} onChange={event => {
                      onChange(current => updateSupportEmployee(current, person.id, { name: event.target.value }));
                    }} />}
                  {role === 'bartender' && 'outlet' in person && <OutletField name={person.name} value={person.outlet} outlets={outlets}
                    onValueChange={name => onChange(current => selectOutlet(current, person.id, name))}
                    onAddOutlet={name => onChange(current => addAndSelectOutlet(current, person.id, name))} />}
                  <Button size="sm" variant="ghost" aria-label={`Remove ${person.name || title(role)}`} onClick={async () => {
                    if (!await confirmAction('Remove this employee and their current service entries?')) return;
                    if (role === 'server') onChange(current => ({ ...current, servers: current.servers.filter(row => row.id !== person.id) }));
                    else onChange(current => removeRosterSupport(current, person.id));
                  }}><Trash2 size={16} aria-hidden="true" /></Button>
                  {duplicates.has(person.id) && <small className="roster-duplicate">Possible duplicate name</small>}
                </div>)}
              </div>)}
            </WorkspaceDisclosurePanel>
          </WorkspaceDisclosureRoot>;
        })}
      </WorkspaceDisclosurePanel>
    </WorkspaceDisclosureRoot>
  );
};
