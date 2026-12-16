import { defaultEmployeeDirectory } from './employee-presets.ts';
import { DEFAULT_OUTLETS } from './outlets.ts';
export const roleName: Record<Role, string> = {
  busser: 'Bussers', runner: 'Food runners', bartender: 'Bartenders', host: 'Hosts',
};
export const ROLE_ORDER: Role[] = ['busser', 'host', 'bartender', 'runner'];
export const DEFAULT_DRINKS: DrinkPreset[] = [
  { id: 'kir', name: 'Kir Royale', price: '18.00' },
  { id: 'espresso', name: 'Espresso Martini', price: '18.00' },
  { id: 'aft', name: 'AFT', price: '8.00' },
  { id: 'rose', name: 'Rosé Spritz', price: '15.00' },
];
export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `id-${Math.random().toString(36).slice(2)}`;
}
export function newServer(name = '', id = newId()): ServerReport {
  return {
    id, name, netSales: '', reportedTips: '', foodSales: '', cocktailFoodSales: '', liquorSales: '',
    signatureQty: '', signatureUpgradeQty: '', caviarQty: '', signatureSales: '', hours: '', excludedSales: {}, excludedQuantities: {},
  };
}
export function newSupport(role: Role, name = '', outlet = ''): SupportEmployee {
  return { id: newId(), role, name, outlet, eligibleHours: '', override: '' };
}
function localDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function initialState(date = localDate()): ServiceState {
  return {
    version: 6, date, handoffTime: '16:00', serverSplit: 'equal', signatureTotalSales: '',
    supportRateOverrides: {},
    supportSplitByHours: { busser: false, runner: false, bartender: false, host: false },
    supportKeepEqual: { busser: false, runner: false, bartender: false, host: false },
    bartenderOutlets: [...DEFAULT_OUTLETS],
    drinks: DEFAULT_DRINKS.map(x => ({ ...x })),
    servers: [],
    support: [
      newSupport('busser', 'Busser 1'),
      newSupport('runner', 'Food Runner AM'),
      newSupport('runner', 'Food Runner PM'),
      newSupport('bartender', 'Bartender 1', DEFAULT_OUTLETS[0]),
      newSupport('bartender', 'Bartender 2', DEFAULT_OUTLETS[1]),
      newSupport('host', 'Host 1'),
    ],
  };
}

/** New services use an explicit attendance roster, never placeholder recipients.
 * initialState remains available for legacy migration and existing fixtures. */
export const newServiceState = (date?: string): ServiceState => ({
  ...initialState(date), supportSplitPreferenceVersion: 1, supportRoundingVersion: 2, serverRoundingSeed: newId(), employeeDirectory: defaultEmployeeDirectory(), employeeDirectoryPresetVersion: 1, runnerPoolsV2: true, support: [], absentRoles: [...ROLE_ORDER], miscTipouts: [],
});
export const newMiscTipout = (): MiscTipout => ({
  id: newId(), name: '', description: '', roleLabel: '', mode: 'fixed', percentage: '', amount: '', quantity: '', unitAmount: '',
});

/** Upgrade an editable service only; do not rewrite historical settlement snapshots. */
export const useExactSupportRounding = (state: ServiceState): ServiceState =>
  state.supportRoundingVersion !== undefined ? state : { ...state, supportRoundingVersion: 1 };
