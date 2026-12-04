/** Temporary tea-team presets. Names are public build-time defaults, not attendance.
 * Replace this catalog with authenticated directory storage when available. */
const PRESET_NAMES: Record<DirectoryRole, readonly string[]> = {
  server: ['Jocey', 'Hiwat', 'Chantal', 'Forrest', 'Desi', 'Scoops', 'Kayla', 'Mariana', 'Tina'],
  busser: ['Alem', 'Victor', 'Nelson', 'Asnaku'],
  host: ['Lynne', 'Annie', 'Desi'],
  runner: ['Ricky', 'Margaret'],
  bartender: ['Christina', 'Caleb', 'Kyle', 'Ibrahima', 'Brooke', 'Chuck'],
};

export const defaultEmployeeDirectory = (): DirectoryEntry[] =>
  (Object.keys(PRESET_NAMES) as DirectoryRole[]).flatMap(role =>
    PRESET_NAMES[role].map(name => ({ role, name })));

/** Keep the current built-in roster on backup round trips, deduplicated per role.
 * Imported custom names cannot silently displace current saved names. */
export function mergeEmployeeDirectories(...lists: readonly (readonly DirectoryEntry[])[]): DirectoryEntry[] {
  const entries = new Map<string, DirectoryEntry>();
  for (const item of [...defaultEmployeeDirectory(), ...lists.flat()]) {
    const key = item.role + ':' + item.name.trim().replace(/\s+/g, ' ').toLowerCase();
    if (!entries.has(key)) entries.set(key, { role: item.role, name: item.name });
  }
  if (entries.size > 200) throw new Error('Combined employee directory exceeds 200 names. Remove unused custom names before importing.');
  return [...entries.values()];
}

/** One-time upgrade of existing device rosters without restoring other removed presets. */
export function refreshEmployeePresets(state: ServiceState): ServiceState {
  if (state.employeeDirectoryPresetVersion === 1) return state;
  const directory = state.employeeDirectory ?? defaultEmployeeDirectory();
  const hasMargaret = directory.some(entry => entry.role === 'runner' && entry.name.trim().toLowerCase() === 'margaret');
  if (!hasMargaret && directory.length >= 200) return state;
  return {
    ...state,
    employeeDirectory: hasMargaret ? directory : [...directory, { role: 'runner', name: 'Margaret' }],
    employeeDirectoryPresetVersion: 1,
  };
}
