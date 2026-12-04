import { useState, type Dispatch, type SetStateAction } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Choice, Field } from '@/components/ui/field';
import { ADD_ROLE_LABELS } from '@/config/ui';
import { availableNames, addDirectoryEmployee, validEmployeeName, employeeNameKey, workingNames,
  directoryNames, DIRECTORY_LIMIT, unsavedWorkingNames, saveWorkingNames, addServerSlot } from '@/lib/employee-directory';
import './inline-employee-picker.css';

interface PickerProps {
  state: ServiceState;
  role: DirectoryRole;
  onChange: Dispatch<SetStateAction<ServiceState>>;
}
const roleLabel = (role: DirectoryRole) => role === 'server' ? 'server' : ADD_ROLE_LABELS[role];

/** Selecting a saved name adds a single named entry; opening or cancelling never changes the service. */
export function InlineEmployeePicker({ state, role, onChange, onClose }: PickerProps & { onClose: () => void }) {
  const [addingNew, setAddingNew] = useState(false);
  const [name, setName] = useState('');
  const available = availableNames(state, role);
  const unsaved = unsavedWorkingNames(state, role);
  const full = (state.employeeDirectory?.length ?? 0) >= DIRECTORY_LIMIT;
  const existing = workingNames(state, role).some(n => employeeNameKey(n) === employeeNameKey(name));
  const saved = directoryNames(state, role).some(n => employeeNameKey(n) === employeeNameKey(name));
  const canAdd = validEmployeeName(name) && !existing && (!full || saved);
  const add = (value: string) => {
    onChange(current => addDirectoryEmployee(current, role, value));
    onClose();
  };
  return <div className="inline-employee-picker">
    <div className="inline-employee-picker-head"><strong>Add {roleLabel(role)}</strong>
      <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button></div>
    <Choice label="Choose saved name" value="" onChange={event => { if (event.target.value) add(event.target.value); }}>
      <option value="">{available.length ? 'Select name' : 'No available names'}</option>
      {available.map(n => <option key={n} value={n}>{n}</option>)}
    </Choice>
    {!addingNew ? <Button variant="ghost" size="sm" onClick={() => setAddingNew(true)}><Plus size={16} aria-hidden="true" /> New name</Button> :
      <div className="inline-employee-new">
        <Field label="New name" value={name} maxLength={80} onChange={event => setName(event.target.value)} />
        <Button size="sm" disabled={!canAdd} onClick={() => add(name)}>Save &amp; add</Button>
        {existing && <small>Already on today's roster. Edit an existing name if needed.</small>}
        {full && !saved && <small>Directory full. Manage saved names in Settings.</small>}
      </div>}
    {unsaved.length > 0 && <Button variant="outline" size="sm" disabled={(state.employeeDirectory?.length ?? 0) + unsaved.length > DIRECTORY_LIMIT} onClick={() => onChange(current => saveWorkingNames(current, role))}>Save {unsaved.length} roster {unsaved.length === 1 ? 'name' : 'names'}</Button>}
  </div>;
}

export function EmployeeAddControl(props: PickerProps & { onAddServer?: () => void }) {
  const [open, setOpen] = useState(false);
  if (props.role === 'server') return <Button variant="outline" size="sm" onClick={() => props.onAddServer ? props.onAddServer() : props.onChange(addServerSlot)}><Plus size={16} aria-hidden="true" /> Add server</Button>;
  return <div className="employee-add-control">
    {open ? <InlineEmployeePicker {...props} onClose={() => setOpen(false)} /> :
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Plus size={16} aria-hidden="true" /> Add {roleLabel(props.role)}</Button>}
  </div>;
}
