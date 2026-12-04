import { useState, type Dispatch, type SetStateAction } from 'react';
import { Button } from '@/components/ui/button';
import { Choice, Field } from '@/components/ui/field';
import { assignServerSlotName, availableNames, directoryNames, employeeNameKey, validEmployeeName, DIRECTORY_LIMIT } from '@/lib/employee-directory';
import './inline-employee-picker.css';

interface ServerNamePickerProps {
  id: string;
  state: ServiceState;
  serverId: string;
  index: number;
  onChange: Dispatch<SetStateAction<ServiceState>>;
  compact?: boolean;
}

const nameValue = (name: string) => 'name:' + name;

/** The same saved-name selector in the attendance roster and individual POS reports. */
export function ServerNamePicker({ id, state, serverId, index, onChange, compact = false }: ServerNamePickerProps) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const current = state.servers.find(server => server.id === serverId)?.name.trim() ?? '';
  const available = availableNames(state, 'server');
  const slotLabel = `Server ${index + 1}`;
  const duplicate = state.servers.some(server => server.id !== serverId && employeeNameKey(server.name) === employeeNameKey(name));
  const saved = directoryNames(state, 'server').some(value => employeeNameKey(value) === employeeNameKey(name));
  const full = (state.employeeDirectory?.length ?? 0) >= DIRECTORY_LIMIT;
  const canAdd = validEmployeeName(name) && !duplicate && (!full || saved);
  const assign = (value: string) => {
    onChange(previous => assignServerSlotName(previous, serverId, value));
    setAdding(false);
    setName('');
  };
  return <div className={compact ? 'server-name-picker server-name-picker--compact' : 'server-name-picker'}>
    <Choice id={id} label={compact ? `${slotLabel} name` : 'Server name'} value={current ? nameValue(current) : ''}
      onChange={event => {
        const value = event.target.value;
        if (value === 'add-name') { setAdding(true); setName(''); }
        else if (value.startsWith('name:')) assign(value.slice(5));
      }}>
      <option value="" disabled>{slotLabel}</option>
      {current && <option value={nameValue(current)}>{current}</option>}
      {available.map(value => <option key={value} value={nameValue(value)}>{value}</option>)}
      <option value="add-name">+ Add new name</option>
    </Choice>
    {adding && <div className="server-name-new">
      <Field label="New server name" value={name} maxLength={80} autoComplete="off" onChange={event => setName(event.target.value)} />
      {duplicate && <small>Already assigned to a server slot.</small>}
      {full && !saved && <small>Saved names are full. Manage names in Settings.</small>}
      <div className="server-name-actions">
        <Button size="sm" disabled={!canAdd} onClick={() => assign(name)}>Save name</Button>
        <Button size="sm" variant="ghost" onClick={() => { setAdding(false); setName(''); }}>Cancel</Button>
      </div>
    </div>}
  </div>;
}
