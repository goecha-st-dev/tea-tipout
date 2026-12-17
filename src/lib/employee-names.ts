/** Names are labels, not identifiers. Normalized matches are review warnings only. */
export const employeeNameKey = (name: string): string => name.trim().replace(/\s+/g, ' ').toLowerCase();
export const duplicateEmployeeGroups = (state: Pick<ServiceState, 'servers' | 'settlementOnlyServers' | 'support' | 'miscTipouts'>) => {
  const groups = new Map<string, Array<{ id: string; name: string }>>();
  for (const person of [...state.servers, ...(state.settlementOnlyServers ?? []), ...state.support, ...(state.miscTipouts ?? [])]) {
    const key = employeeNameKey(person.name);
    if (!key) continue;
    const group = groups.get(key) ?? [];
    group.push({ id: person.id, name: person.name.trim() });
    groups.set(key, group);
  }
  return [...groups.values()].filter(group => group.length > 1);
};
/** Distinguish matching names in checkout instructions without changing saved names. */
export const duplicateDisplayNames = (state: Pick<ServiceState, 'servers' | 'settlementOnlyServers' | 'support' | 'miscTipouts'>): Map<string, string> =>
  new Map(duplicateEmployeeGroups(state).flatMap(group =>
    group.map((person, index) => [person.id, `${person.name} (entry ${index + 1})`] as const)));
