export const roleName: Record<Role, string> = {
  busser: 'Bussers', runner: 'Food runners', bartender: 'Bartenders', host: 'Hosts',
};
export const ROLE_ORDER: Role[] = ['busser', 'runner', 'bartender', 'host'];
export const DEFAULT_DRINKS: DrinkPreset[] = [
  { id: 'kir', name: 'Kir Royale', price: '' },
  { id: 'espresso', name: 'Espresso Martini', price: '18.00' },
  { id: 'aft', name: 'AFT', price: '' },
  { id: 'rose', name: 'Rosé Spritz', price: '' },
];
export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `id-${Math.random().toString(36).slice(2)}`;
}
export function newServer(name = ''): ServerReport {
  return {
    id: newId(), name, netSales: '', reportedTips: '', foodSales: '', liquorSales: '',
    signatureQty: '', signatureSales: '', hours: '8', excludedSales: {}, excludedQuantities: {},
  };
}
export function newSupport(role: Role, name = '', outlet = ''): SupportEmployee {
  return { id: newId(), role, name, outlet, eligibleHours: '8', override: '' };
}
function localDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function initialState(date = localDate()): ServiceState {
  return {
    version: 2, date, handoffTime: '16:00', serverSplit: 'equal',
    drinks: DEFAULT_DRINKS.map(x => ({ ...x })),
    servers: [newServer('Server 1'), newServer('Server 2'), newServer('Server 3')],
    support: [
      newSupport('busser', 'Busser 1'),
      newSupport('runner', 'Food Runner AM'),
      newSupport('runner', 'Food Runner PM'),
      newSupport('bartender', 'Tavern AM', 'Ship Tavern'),
      newSupport('bartender', 'Churchill PM', 'Churchill'),
      newSupport('host', 'Host 1'),
    ],
  };
}
export function demoState(): ServiceState {
  const state = initialState('2026-11-30');
  const sample: Array<Omit<ServerReport, 'id'>> = [
    { name: 'Server A', netSales: '480.00', reportedTips: '120.00', foodSales: '350.00', liquorSales: '90.00', signatureQty: '15', signatureSales: '290.00', hours: '12', excludedSales: { kir: '13.00' }, excludedQuantities: {} },
    { name: 'Server B', netSales: '720.00', reportedTips: '180.00', foodSales: '520.00', liquorSales: '150.00', signatureQty: '22', signatureSales: '440.00', hours: '10', excludedSales: { kir: '25.00', espresso: '9.00' }, excludedQuantities: {} },
    { name: 'Server C', netSales: '600.00', reportedTips: '150.00', foodSales: '410.00', liquorSales: '120.00', signatureQty: '17', signatureSales: '350.00', hours: '8', excludedSales: { kir: '18.00' }, excludedQuantities: {} },
  ];
  state.servers = state.servers.map((server, i) => ({ ...server, ...sample[i]! }));
  state.support = state.support.map(e => e.role === 'bartender' ? { ...e, eligibleHours: e.outlet === 'Ship Tavern' ? '5' : '7' } : e);
  return state;
}
