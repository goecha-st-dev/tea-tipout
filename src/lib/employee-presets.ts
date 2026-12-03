/** Temporary tea-team presets. Names are public build-time defaults, not attendance.
 * Replace this catalog with authenticated directory storage when available. */
const PRESET_NAMES: Record<DirectoryRole, readonly string[]> = {
  server: ['Jocey', 'Hiwat', 'Chantal', 'Forrest', 'Desi', 'Scoops', 'Kayla', 'Mariana', 'Tina'],
  busser: ['Alem', 'Victor', 'Nelson', 'Asnaku'],
  host: ['Lynne', 'Annie', 'Desi'],
  runner: ['Ricky'],
  bartender: ['Christina', 'Caleb', 'Kyle', 'Ibrahima', 'Brooke', 'Chuck'],
};

export const defaultEmployeeDirectory = (): DirectoryEntry[] =>
  (Object.keys(PRESET_NAMES) as DirectoryRole[]).flatMap(role =>
    PRESET_NAMES[role].map(name => ({ role, name })));
