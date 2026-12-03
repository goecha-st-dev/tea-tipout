import { useState, type Dispatch, type SetStateAction } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Choice, Field } from '@/components/ui/field';
import { OutletField } from '@/components/ui/outlet-field';
import { ROLE_ORDER, newSupport, roleName } from '@/lib/defaults';
import { duplicateDisplayNames } from '@/lib/employee-names';
import { outletCatalog, selectOutlet } from '@/lib/outlets';
import { addSupportEmployee, updateSupportEmployee } from '@/lib/service-updates';

interface EmployeesWorkedTodayProps {
  state: ServiceState;
  onChange: Dispatch<SetStateAction<ServiceState>>;
  onAddServer: () => void;
}

const labels: Record<Role, string> = { busser: 'Busser', runner: 'Food runner', bartender: 'Bartender', host: 'Host' };

/** Roster edits the same records used by Reports and Support; no second employee store. */
export const EmployeesWorkedToday = ({ state, onChange, onAddServer }: EmployeesWorkedTodayProps) => {
  const [role, setRole] = useState<Role>('busser');
  const outlets = outletCatalog(state);
  const duplicateLabels = duplicateDisplayNames(state);
  return (
    <details className="daily-roster">
      <summary><strong>Employees worked today</strong><small>{state.servers.length} servers · {state.support.length} support</small></summary>
      <div className="daily-roster-body">
        <div className="daily-roster-header" aria-hidden="true"><span>Name</span><span>Role</span><span>Outlet</span></div>
        {state.servers.map(server => (
          <div className="daily-roster-row" key={server.id}>
            <Field className="roster-field" label="Server name" value={server.name} onChange={event => {
              const name = event.target.value;
              onChange(current => ({ ...current, servers: current.servers.map(person => person.id === server.id ? { ...person, name } : person) }));
            }} />
            <span>Server</span><span />
            {duplicateLabels.has(server.id) && <small className="roster-duplicate">{duplicateLabels.get(server.id)} · Possible duplicate</small>}
          </div>
        ))}
        {state.support.map(person => (
          <div className="daily-roster-row" key={person.id}>
            <Field className="roster-field" label={`${labels[person.role]} name`} value={person.name}
              onChange={event => {
                const name = event.target.value;
                onChange(current => updateSupportEmployee(current, person.id, { name }));
              }} />
            <span>{labels[person.role]}</span>
            {person.role === 'bartender' ? <OutletField className="roster-field" name={person.name}
              value={person.outlet} outlets={outlets} onValueChange={name => onChange(current => selectOutlet(current, person.id, name))} /> : <span />}
            {duplicateLabels.has(person.id) && <small className="roster-duplicate">{duplicateLabels.get(person.id)} · Possible duplicate</small>}
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={onAddServer}><Plus size={16} aria-hidden="true" /> Add server</Button>
        <div className="daily-roster-add">
          <Choice label="Support role" value={role} onChange={event => setRole(event.target.value as Role)}>
            {ROLE_ORDER.map(item => <option key={item} value={item}>{roleName[item]}</option>)}
          </Choice>
          <Button size="sm" variant="outline" onClick={() => {
            const employee = newSupport(role);
            onChange(current => addSupportEmployee(current, employee));
          }}><Plus size={16} aria-hidden="true" /> Add support</Button>
        </div>
      </div>
    </details>
  );
};
