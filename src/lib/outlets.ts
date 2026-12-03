import { mergeEmployeeDirectories } from './employee-presets.ts';
/** Outlet names are immutable catalog labels; normalized keys are stable across services. */
export const DEFAULT_OUTLETS = ['Ship Tavern', 'Churchill'] as const;
const cleanOutlet = (name: string): string => name.trim().replace(/\s+/g, ' ');
export const canonicalOutlet = (name: string): string => {
  const cleaned = cleanOutlet(name);
  switch (cleaned.toLowerCase()) {
    case 'tavern':
    case 'ship tavern':
      return 'Ship Tavern';
    case 'church hill':
    case 'churchill':
      return 'Churchill';
    default:
      return cleaned;
  }
};
export const outletKey = (name: string): string => canonicalOutlet(name).toLowerCase();

export const outletCatalog = (state: Pick<ServiceState, 'bartenderOutlets' | 'bartenderOutletsManaged' | 'support'>): string[] =>
  state.bartenderOutletsManaged
    ? mergeOutlets(state.bartenderOutlets ?? [])
    : mergeOutlets(DEFAULT_OUTLETS, state.bartenderOutlets ?? [],
        state.support.filter(person => person.role === 'bartender').map(person => person.outlet));

export function mergeOutlets(...lists: readonly (readonly string[])[]): string[] {
  const seen = new Set<string>();
  return lists.flatMap(list => list.flatMap(raw => {
    const name = canonicalOutlet(raw);
    const key = outletKey(name);
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [name];
  }));
}

export const validOutletName = (raw: string): boolean =>
  !!canonicalOutlet(raw) && canonicalOutlet(raw).length <= 80 && !/[\x00-\x1f\x7f]/.test(raw);

export function addOutlet(state: ServiceState, raw: string): ServiceState {
  const name = canonicalOutlet(raw);
  const catalog = outletCatalog(state);
  if (!validOutletName(raw) || catalog.length >= 100 || catalog.some(item => outletKey(item) === outletKey(name))) return state;
  return { ...state, bartenderOutletsManaged: true, bartenderOutlets: [...catalog, name] };
}

/** Removing an active choice never changes an employee's recorded outlet or payout. */
export const removeOutlet = (state: ServiceState, name: string): ServiceState => ({
  ...state, bartenderOutletsManaged: true,
  bartenderOutlets: outletCatalog(state).filter(item => outletKey(item) !== outletKey(name)),
});

export const resetOutlets = (state: ServiceState): ServiceState => ({
  ...state, bartenderOutletsManaged: true, bartenderOutlets: [...DEFAULT_OUTLETS],
});

/** Normalize known aliases only; do not infer an outlet from an employee name. */
export const normalizeOutlets = (state: ServiceState): ServiceState => {
  const bartenderOutlets = outletCatalog(state);
  return {
    ...state,
    bartenderOutlets,
    support: state.support.map(person => person.role === 'bartender' ? {
      ...person,
      outlet: bartenderOutlets.find(name => outletKey(name) === outletKey(person.outlet)) ?? canonicalOutlet(person.outlet),
    } : person),
  };
};

export const outletBackup = (state: ServiceState, history: SavedSettlement[]) => ({
  format: 'tea-tipout-mira', version: 6,
  state: { ...normalizeOutlets(state), employeeDirectory: mergeEmployeeDirectories(state.employeeDirectory ?? []) },
  history: history.map(item => ({ ...item, state: normalizeOutlets(item.state) })),
});

/** Carry configured choices forward without changing financial records. */
export const carryOutlets = (current: ServiceState, next: ServiceState): ServiceState =>
  normalizeOutlets({
    ...next,
    bartenderOutletsManaged: current.bartenderOutletsManaged,
    bartenderOutlets: current.bartenderOutletsManaged
      ? outletCatalog(current)
      : mergeOutlets(outletCatalog(current), outletCatalog(next)),
  });

/** A managed backup explicitly restores its catalog. Legacy backups retain the current choices. */
export const restoreOutletBackup = (current: ServiceState, next: ServiceState): ServiceState =>
  next.bartenderOutletsManaged ? normalizeOutlets(next) : carryOutlets(current, next);

export function selectOutlet(state: ServiceState, id: string, name: string): ServiceState {
  const canonical = outletCatalog(state).find(item => outletKey(item) === outletKey(name));
  if (name !== '' && canonical === undefined) return state;
  return { ...state, support: state.support.map(person =>
    person.id === id && person.role === 'bartender' ? { ...person, outlet: canonical ?? '' } : person) };
}

/** Add and assign in one state edit so Undo restores both together.
 * Existing names are reused rather than creating another catalog entry. */
export function addAndSelectOutlet(state: ServiceState, id: string, raw: string): ServiceState {
  if (!validOutletName(raw) || !state.support.some(person => person.id === id && person.role === 'bartender')) return state;
  const next = addOutlet(state, raw);
  const canonical = outletCatalog(next).find(name => outletKey(name) === outletKey(raw));
  return canonical === undefined ? state : selectOutlet(next, id, canonical);
}
