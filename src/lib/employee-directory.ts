import { defaultEmployeeDirectory, mergeEmployeeDirectories } from './employee-presets.ts';
import { newServer, newSupport } from './defaults.ts';
import { addSupportEmployee } from './service-updates.ts';

export const DIRECTORY_ROLES: readonly DirectoryRole[] = ['server', 'busser', 'host', 'bartender', 'runner'];
export const DIRECTORY_LIMIT = 200;
export const cleanEmployeeName = (name: string) => name.trim().replace(/\s+/g, ' ');
export const employeeNameKey = (name: string) => cleanEmployeeName(name).toLowerCase();
export const validEmployeeName = (name: string) =>
  !!cleanEmployeeName(name) && cleanEmployeeName(name).length <= 80 && !/[\x00-\x1f\x7f]/.test(name);

export function validEmployeeDirectory(value: unknown): value is DirectoryEntry[] {
  if (!Array.isArray(value) || value.length > DIRECTORY_LIMIT) return false;
  const keys = new Set<string>();
  for (const entry of value) {
    if (!entry || typeof entry !== 'object' || !DIRECTORY_ROLES.includes(entry.role) ||
        typeof entry.name !== 'string' || !validEmployeeName(entry.name) ||
        entry.name !== cleanEmployeeName(entry.name)) return false;
    const key = entry.role + ':' + employeeNameKey(entry.name);
    if (keys.has(key)) return false;
    keys.add(key);
  }
  return true;
}

export const directoryNames = (state: ServiceState, role: DirectoryRole): string[] =>
  (state.employeeDirectory ?? []).filter(entry => entry.role === role).map(entry => entry.name)
    .sort((a, b) => a.localeCompare(b));

export function saveEmployeeName(state: ServiceState, role: DirectoryRole, raw: string): ServiceState {
  const directory = state.employeeDirectory ?? [];
  const name = cleanEmployeeName(raw);
  if (!DIRECTORY_ROLES.includes(role) || !validEmployeeName(raw) || directory.length >= DIRECTORY_LIMIT ||
      directoryNames(state, role).some(n => employeeNameKey(n) === employeeNameKey(name))) return state;
  return { ...state, employeeDirectory: [...directory, { role, name }] };
}

export const removeEmployeeName = (state: ServiceState, role: DirectoryRole, name: string): ServiceState => ({
  ...state, employeeDirectory: (state.employeeDirectory ?? []).filter(entry =>
    entry.role !== role || employeeNameKey(entry.name) !== employeeNameKey(name)),
});

export const workingNames = (state: ServiceState, role: DirectoryRole): string[] =>
  (role === 'server' ? state.servers : state.support.filter(person => person.role === role)).map(person => person.name);

export const availableNames = (state: ServiceState, role: DirectoryRole): string[] => {
  const seen = new Set(workingNames(state, role).map(employeeNameKey));
  return directoryNames(state, role).filter(name => {
    const key = employeeNameKey(name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export function addDirectoryEmployee(state: ServiceState, role: DirectoryRole, raw: string): ServiceState {
  if (!validEmployeeName(raw) || !DIRECTORY_ROLES.includes(role) ||
      workingNames(state, role).some(name => employeeNameKey(name) === employeeNameKey(raw))) return state;
  const saved = saveEmployeeName(state, role, raw);
  const name = directoryNames(saved, role).find(n => employeeNameKey(n) === employeeNameKey(raw));
  if (!name) return state;
  return role === 'server'
    ? { ...saved, servers: [...saved.servers, newServer(name)] }
    : addSupportEmployee(saved, newSupport(role, name));
}

/** The directory belongs to the device, not to an individual service. */
export const carryEmployeeDirectory = (current: ServiceState, next: ServiceState): ServiceState =>
  ({ ...next, employeeDirectory: current.employeeDirectory ?? defaultEmployeeDirectory() });

/** Import preserves defaults, existing names and names saved in the backup. */
export const restoreEmployeeDirectory = (current: ServiceState, next: ServiceState): ServiceState =>
  ({ ...next, employeeDirectory: mergeEmployeeDirectories(current.employeeDirectory ?? [], next.employeeDirectory ?? []) });

export const unsavedWorkingNames = (state: ServiceState, role: DirectoryRole): string[] => {
  const seen = new Set(directoryNames(state, role).map(employeeNameKey));
  return workingNames(state, role).filter(name => {
    const key = employeeNameKey(name);
    if (!validEmployeeName(name) || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(cleanEmployeeName);
};

export function saveWorkingNames(state: ServiceState, role: DirectoryRole): ServiceState {
  const names = unsavedWorkingNames(state, role);
  if ((state.employeeDirectory?.length ?? 0) + names.length > DIRECTORY_LIMIT) return state;
  return names.reduce((next, name) => saveEmployeeName(next, role, name), state);
}

/** An unnamed slot is a real draft report, not a saved employee name. */
export function addServerSlot(state: ServiceState): ServiceState {
  return { ...state, servers: [...state.servers, newServer()] };
}

/** Assign a saved or new name in place, keeping all POS entries and the report ID. */
export function assignServerSlotName(state: ServiceState, id: string, raw: string): ServiceState {
  const slot = state.servers.find(server => server.id === id);
  if (!slot || !validEmployeeName(raw) || state.servers.some(server =>
    server.id !== id && employeeNameKey(server.name) === employeeNameKey(raw))) return state;
  const saved = saveEmployeeName(state, 'server', raw);
  const name = directoryNames(saved, 'server').find(value => employeeNameKey(value) === employeeNameKey(raw));
  if (!name) return state;
  if (saved === state && slot.name === name) return state;
  return { ...saved, servers: saved.servers.map(server => server.id === id ? { ...server, name } : server) };
}
