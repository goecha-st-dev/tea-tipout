import { confirmAction } from '@/lib/confirmation';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { Plus, Trash2, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Choice, Field } from '@/components/ui/field';
import { roleName } from '@/lib/defaults';
import { defaultEmployeeDirectory } from '@/lib/employee-presets';
import { DIRECTORY_ROLES, DIRECTORY_LIMIT, availableNames, directoryNames, employeeNameKey,
  validEmployeeName, saveEmployeeName, removeEmployeeName, addDirectoryEmployee, workingNames, unsavedWorkingNames, saveWorkingNames } from '@/lib/employee-directory';

interface Props {
  state: ServiceState;
  onChange: Dispatch<SetStateAction<ServiceState>>;
  mode: 'manage' | 'roster';
  onAdded?: (role: DirectoryRole) => void;
}

export function EmployeeDirectory({ state, onChange, mode, onAdded }: Props) {
  const [role, setRole] = useState<DirectoryRole>('server');
  const [name, setName] = useState('');
  const [selected, setSelected] = useState('');
  const [showNew, setShowNew] = useState(false);
  const manage = mode === 'manage';
  const names = directoryNames(state, role);
  const available = availableNames(state, role);
  const selectedName = available.includes(selected) ? selected : '';
  const alreadySaved = names.some(n => employeeNameKey(n) === employeeNameKey(name));
  const alreadyWorking = workingNames(state, role).some(n => employeeNameKey(n) === employeeNameKey(name));
  const full = (state.employeeDirectory?.length ?? 0) >= DIRECTORY_LIMIT;
  const unsaved = unsavedWorkingNames(state, role);
  const canSaveWorking = unsaved.length > 0 && (state.employeeDirectory?.length ?? 0) + unsaved.length <= DIRECTORY_LIMIT;
  const canSave = validEmployeeName(name) && (manage ? !alreadySaved && !full : !alreadyWorking && (!full || alreadySaved));
  const add = (value: string) => {
    if (manage) onChange(current => saveEmployeeName(current, role, value));
    else {
      onChange(current => addDirectoryEmployee(current, role, value));
      onAdded?.(role);
    }
    setName('');
    setSelected('');
    setShowNew(false);
  };
  return (
    <section className={manage ? 'settings-section employee-directory' : 'employee-directory roster-section'} aria-label={manage ? 'Employee directory' : 'Add from employee directory'}>
      <div className="settings-section-heading">
        <UsersRound size={19} aria-hidden="true" />
        <h3>{manage ? 'Employee directory' : 'Add from employee directory'}</h3>
      </div>
      <p className="settings-intro">{manage ? 'Saved names carry forward. Defaults return if browser data is cleared.' : 'Choose a name to add to today’s team.'}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Choice label="Role" value={role} onChange={event => { setRole(event.target.value as DirectoryRole); setSelected(''); setName(''); setShowNew(false); }}>
          {DIRECTORY_ROLES.map(item => <option key={item} value={item}>{item === 'server' ? 'Servers' : roleName[item]}</option>)}
        </Choice>
        {!manage && <div className="flex items-end gap-2 min-w-0">
          <div className="flex-1 min-w-0">
            <Choice label="Saved name" value={selectedName} onChange={event => setSelected(event.target.value)}>
              <option value="">{available.length ? 'Choose name' : 'No available names'}</option>
              {available.map(n => <option key={n} value={n}>{n}</option>)}
            </Choice>
          </div>
          <Button size="sm" disabled={!selectedName} onClick={() => add(selectedName)}>Add</Button>
        </div>}
      </div>
      {manage && <ul className="settings-outlet-list">
        {names.map(n => <li key={n} className="flex items-center justify-between gap-2">
          <span>{n}</span>
          <Button variant="ghost" size="sm" aria-label={`Remove saved name ${n}`} onClick={async () => {
            if (await confirmAction(`Remove ${n} from saved names? Existing service entries will not change.`)) onChange(current => removeEmployeeName(current, role, n));
          }}><Trash2 size={16} aria-hidden="true" /></Button>
        </li>)}
      </ul>}
      {!manage && !showNew && <Button size="sm" variant="ghost" onClick={() => setShowNew(true)}><Plus size={16} aria-hidden="true" /> New name</Button>}
      {(manage || showNew) && <div className="flex items-end gap-2 min-w-0 mt-2">
        <div className="flex-1 min-w-0">
          <Field label="New name" value={name} maxLength={80} onChange={event => setName(event.target.value)} />
        </div>
        <Button size="sm" disabled={!canSave} onClick={() => add(name)}><Plus size={16} aria-hidden="true" /> {manage ? 'Save name' : 'Save & add'}</Button>
      </div>}
      {manage && <div className="mt-2">
        <Button size="sm" variant="outline" onClick={async () => {
          if (await confirmAction('Restore default employee names? Custom saved names will be replaced. Today’s roster and saved reports will not change.')) {
            onChange(current => ({ ...current, employeeDirectory: defaultEmployeeDirectory() }));
          }
        }}>Restore defaults</Button>
      </div>}
      {!manage && unsaved.length > 0 && <div className="mt-2">
        <Button size="sm" variant="outline" disabled={!canSaveWorking} onClick={() => onChange(current => saveWorkingNames(current, role))}>
          Save {unsaved.length} unsaved {unsaved.length === 1 ? 'name' : 'names'} from today
        </Button>
      </div>}
      {full && <p className="settings-intro">Directory limit reached. Remove a saved name in Settings to add more.</p>}
    </section>
  );
}
