/** Outlet names are immutable catalog labels; normalized keys are stable across services. */
export const DEFAULT_OUTLETS = ['Ship Tavern', 'Churchill'] as const;
export const outletKey = (name: string): string => name.trim().replace(/\s+/g, ' ').toLowerCase();

export const outletCatalog = (state: Pick<ServiceState, 'bartenderOutlets' | 'support'>): string[] =>
  mergeOutlets(DEFAULT_OUTLETS, state.bartenderOutlets ?? [],
    state.support.filter(person => person.role === 'bartender').map(person => person.outlet));

export function mergeOutlets(...lists: readonly (readonly string[])[]): string[] {
  const seen = new Set<string>();
  return lists.flatMap(list => list.flatMap(raw => {
    const name = raw.trim().replace(/\s+/g, ' ');
    const key = outletKey(name);
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [name];
  }));
}

export function addOutlet(state: ServiceState, raw: string): ServiceState {
  const name = raw.trim().replace(/\s+/g, ' ');
  const catalog = outletCatalog(state);
  if (!name || name.length > 80 || catalog.length >= 100 || catalog.some(item => outletKey(item) === outletKey(name))) return state;
  return { ...state, bartenderOutlets: [...catalog, name] };
}

/** Opening a service never rewrites its staff outlet snapshots. */
export const carryOutlets = (current: ServiceState, next: ServiceState): ServiceState => ({
  ...next,
  bartenderOutlets: mergeOutlets(outletCatalog(current), outletCatalog(next)),
});

export function selectOutlet(state: ServiceState, id: string, name: string): ServiceState {
  const canonical = outletCatalog(state).find(item => item === name);
  if (name !== '' && canonical === undefined) return state;
  return { ...state, support: state.support.map(person =>
    person.id === id && person.role === 'bartender' ? { ...person, outlet: canonical ?? '' } : person) };
}
