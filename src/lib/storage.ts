import { DEFAULT_DRINKS, initialState } from './defaults.ts';
import { cents } from './money.ts';
import { activeSupportRate, formattedRate } from './support-rates.ts';
import type { calculateSettlement } from './settlement.ts';

type SettlementResult = ReturnType<typeof calculateSettlement>;
type CsvRow = Array<string | number>;

const STORAGE_KEY = 'tea-tipout-mira-v1';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isStringMap = (value: unknown): value is Record<string, string> =>
  isRecord(value) && Object.values(value).every(item => typeof item === 'string');

const isServerReport = (value: unknown, legacy: boolean, requireCocktailFood: boolean, requireCocktailQty: boolean, requireSignatureUpgrade = false): boolean => {
  if (!isRecord(value)) return false;
  const requiredFields = [
    'id', 'name', 'reportedTips', 'netSales', 'foodSales',
    'liquorSales', 'signatureQty', 'signatureSales', 'hours',
  ];

  return requiredFields.every(field => typeof value[field] === 'string') &&
    isStringMap(value.excludedSales) &&
    (legacy || isStringMap(value.excludedQuantities)) &&
    (!requireCocktailFood || typeof value.cocktailFoodSales === 'string') &&
    (!requireCocktailQty || typeof value.cocktailFoodQty === 'string') &&
    (!requireSignatureUpgrade || typeof value.signatureUpgradeQty === 'string');
};

const isSupportEmployee = (value: unknown): boolean =>
  isRecord(value) &&
  ['id', 'name', 'outlet', 'eligibleHours', 'override']
    .every(key => typeof value[key] === 'string') &&
  ['busser', 'runner', 'bartender', 'host'].includes(String(value.role));

const isDrinkPreset = (value: unknown, legacy: boolean): boolean =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string' &&
  (legacy || typeof value.price === 'string');

const validShape = (value: Record<string, unknown>, legacy: boolean, requireCocktailFood = false, requireCocktailQty = false, requireSignatureUpgrade = false): boolean =>
  typeof value.date === 'string' &&
  typeof value.handoffTime === 'string' &&
  (value.serverSplit === 'equal' || value.serverSplit === 'hours') &&
  Array.isArray(value.servers) &&
  Array.isArray(value.support) &&
  Array.isArray(value.drinks) &&
  value.servers.length <= 50 &&
  value.support.length <= 100 &&
  value.drinks.length <= 40 &&
  value.servers.every((server: unknown) => isServerReport(server, legacy, requireCocktailFood, requireCocktailQty, requireSignatureUpgrade)) &&
  value.support.every(isSupportEmployee) &&
  value.drinks.every((drink: unknown) => isDrinkPreset(drink, legacy));

const isSplitConfiguration = (value: unknown): value is Record<Role, boolean> =>
  isRecord(value) &&
  ['busser', 'runner', 'bartender', 'host'].every(role => typeof value[role] === 'boolean');

const isRateOverrides = (value: unknown): value is Partial<Record<Role, string>> =>
  isRecord(value) && Object.entries(value).every(([role, rate]) =>
    ['busser', 'runner', 'bartender', 'host'].includes(role) && typeof rate === 'string');

export const validState = (value: unknown): value is ServiceState =>
  isRecord(value) &&
  value.version === 6 &&
  typeof value.signatureTotalSales === 'string' &&
  typeof value.signaturePrice === 'string' &&
  typeof value.signatureUpgradePrice === 'string' &&
  validShape(value, false, true, true, true) &&
  isSplitConfiguration(value.supportSplitByHours) &&
  isRateOverrides(value.supportRateOverrides);

/** Derive the old 5%-eligible food base without treating full food sales as cocktail food sales. */
const legacyCocktailFoodSales = (server: Record<string, unknown>): string => {
  if (!(String(server.foodSales ?? '')).trim() && !(String(server.signatureSales ?? '')).trim()) return '';
  try {
    const total = cents(String(server.foodSales ?? ''), 'Historical food sales');
    const signature = cents(String(server.signatureSales ?? ''), 'Historical signature sales');
    return ((Math.max(0, total - signature)) / 100).toFixed(2);
  } catch {
    return '';
  }
};

/** Only transfer a complete historical signature sales total; never fabricate partial totals. */
const legacySignatureSalesTotal = (servers: Array<Record<string, unknown>>): string => {
  if (!servers.length || !servers.every(server => String(server.signatureSales ?? '').trim())) return '';
  try {
    return (servers.reduce(
      (sum, server) => sum + cents(String(server.signatureSales), 'Historical signature sales'),
      0
    ) / 100).toFixed(2);
  } catch {
    return '';
  }
};

const preserveSupportDistribution = (staff: SupportEmployee[]): Record<Role, boolean> => {
  const hosts = staff.filter(person => person.role === 'host');
  const hostHours = hosts.map(person => person.eligibleHours.trim());
  return {
    busser: false,
    runner: true,
    bartender: true,
    host: hosts.length > 1 && hostHours.some(value => value !== hostHours[0]),
  };
};

/** Upgrade saved v1-v5 services, history and backups while retaining historical sales. */
export const normalizeState = (value: unknown): ServiceState | null => {
  if (validState(value)) return value;
  if (!isRecord(value)) return null;

  let oldV5: Record<string, unknown>;
  if (value.version === 5 &&
      typeof value.signatureTotalSales === 'string' &&
      validShape(value, false, true, true) &&
      isSplitConfiguration(value.supportSplitByHours) &&
      isRateOverrides(value.supportRateOverrides)) {
    oldV5 = value;
  } else {
  let oldV4: Record<string, unknown>;
  if (value.version === 4 &&
      typeof value.signatureTotalSales === 'string' &&
      validShape(value, false, true, true) &&
      isSplitConfiguration(value.supportSplitByHours)) {
    oldV4 = value;
  } else {
    let oldV3: Record<string, unknown>;
    if (value.version === 3 &&
        validShape(value, false, true) &&
        isSplitConfiguration(value.supportSplitByHours)) {
      oldV3 = value;
    } else {
    let oldV2: Record<string, unknown>;
    if (value.version === 1 && validShape(value, true)) {
      oldV2 = {
        ...value,
        version: 2,
        drinks: (value.drinks as Array<{ id: string; name: string }>).map(drink => ({
          ...drink,
          price: DEFAULT_DRINKS.find(preset => preset.id === drink.id)?.price ?? '',
        })),
        servers: (value.servers as Array<Record<string, unknown>>).map(server => ({
          ...server,
          excludedQuantities: {},
        })),
      };
    } else if (value.version === 2 && validShape(value, false)) {
      oldV2 = value;
    } else {
      return null;
    }

    oldV3 = {
      ...oldV2,
      version: 3,
      supportSplitByHours: preserveSupportDistribution(oldV2.support as SupportEmployee[]),
      servers: (oldV2.servers as Array<Record<string, unknown>>).map(server => ({
        ...server,
        cocktailFoodSales: legacyCocktailFoodSales(server),
      })),
    };
  }

    const servers = oldV3.servers as Array<Record<string, unknown>>;
    oldV4 = {
      ...oldV3,
      version: 4,
      signatureTotalSales: legacySignatureSalesTotal(servers),
      servers: servers.map(server => ({
        ...server,
        cocktailFoodQty: '',
      })),
    };
  }

    oldV5 = { ...oldV4, version: 5, supportRateOverrides: {} };
  }

  // Price fields must not be guessed; previous entered totals remain archived.
  const upgraded = {
    ...oldV5,
    version: 6,
    signaturePrice: '',
    signatureUpgradePrice: '',
    servers: (oldV5.servers as Array<Record<string, unknown>>).map(server => ({
      ...server,
      signatureUpgradeQty: '',
    })),
  };
  return validState(upgraded) ? upgraded : null;
};

// Local storage
export const loadState = (): ServiceState => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return initialState();

    const parsed: unknown = JSON.parse(saved);

    return normalizeState(parsed) ?? initialState();
  } catch {
    return initialState();
  }
};

export const saveState = (state: ServiceState): boolean => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
};

export const clearState = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage may be unavailable.
  }
};

// File downloads
export const downloadText = (
  filename: string,
  text: string,
  mime: string
): void => {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// CSV utilities
const escapeCsvCell = (value: string | number): string => {
  let text = String(value);

  // Prevent spreadsheet formula execution.
  if (/^\s*[=+@-]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replaceAll('"', '""')}"`;
};

const formatCents = (cents: number): string =>
  (cents / 100).toFixed(2);

// Settlement export
export const settlementCsv = (
  state: ServiceState,
  result: SettlementResult
): string => {
  const serverNames = new Map(
    result.servers.map(server => [server.id, server.name])
  );

  const rows: CsvRow[] = [
    ['Date', 'Server', 'Entry', 'Recipient', 'Amount ($)'],

    ...result.servers.flatMap((server): CsvRow[] => {
      const incoming: CsvRow[] = result.transfers
        .filter(transfer => transfer.toId === server.id)
        .map(transfer => [
          state.date,
          server.name,
          'Transfer in',
          serverNames.get(transfer.fromId) ?? '',
          formatCents(transfer.cents),
        ]);

      const supportPayments: CsvRow[] = result.assignments
        .filter(assignment => assignment.serverId === server.id)
        .map(assignment => [
          state.date,
          server.name,
          'Pay support',
          assignment.employeeName,
          formatCents(-assignment.cents),
        ]);

      const outgoing: CsvRow[] = result.transfers
        .filter(transfer => transfer.fromId === server.id)
        .map(transfer => [
          state.date,
          server.name,
          'Transfer out',
          serverNames.get(transfer.toId) ?? '',
          formatCents(-transfer.cents),
        ]);

      return [
        [
          state.date,
          server.name,
          'Reported tips',
          '',
          formatCents(server.reportedCents),
        ],
        ...incoming,
        ...supportPayments,
        ...outgoing,
        [
          state.date,
          server.name,
          'FINAL TAKE HOME',
          '',
          formatCents(server.takeHomeCents),
        ],
      ];
    }),
  ];

  // Append the printable end-of-day support totals in the same CSV export.
  // Quantity and rate have dedicated columns to avoid treating counts as dollars.
  const totals = result.totals;
  const signatureRunnerCents = totals.signatureQty * 30;
  const cocktailRunnerCents = totals.runnerPoolCents - signatureRunnerCents;
  const rates = Object.fromEntries((['busser', 'runner', 'bartender', 'host'] as Role[])
    .map(role => [role, formattedRate(activeSupportRate(state, role))])) as Record<Role, string>;
  const roleCalculated: Record<Role, number> = {
    busser: totals.busserPoolCents,
    runner: totals.runnerPoolCents,
    bartender: totals.bartenderPoolCents,
    host: totals.hostPoolCents,
  };
  const roles: Role[] = ['busser', 'runner', 'bartender', 'host'];
  const summaryRows: CsvRow[] = [
    ...(['busser', 'runner', 'bartender', 'host'] as Role[]).map(role =>
      [state.date, 'ALL SERVERS', `${role} tipout rate`, '', '', '', rates[role]] as CsvRow),
    [state.date, 'ALL SERVERS', 'Standard signature item sales', '', formatCents(totals.signatureStandardSalesCents), totals.signatureStandardQty, state.signaturePrice],
    [state.date, 'ALL SERVERS', 'Upgraded signature item sales', '', formatCents(totals.signatureUpgradeSalesCents), totals.signatureUpgradeQty, state.signatureUpgradePrice],
    [state.date, 'ALL SERVERS', 'Signature tea sales', '', formatCents(totals.signatureSalesCents), totals.signatureQty, 'Calculated from item quantities and prices'],
    [state.date, 'ALL SERVERS', 'Signature tea runner tipout', '', formatCents(signatureRunnerCents), totals.signatureQty, '0.30 per item'],
    [state.date, 'ALL SERVERS', 'Cocktail food sales', '', formatCents(totals.foodCents), totals.cocktailFoodQty, rates.runner],
    [state.date, 'ALL SERVERS', 'Cocktail food runner tipout', '', formatCents(cocktailRunnerCents), totals.cocktailFoodQty, rates.runner],
    [state.date, 'ALL SERVERS', 'Combined food sales before runner tipout', '', formatCents(totals.signatureSalesCents + totals.foodCents)],
    [state.date, 'ALL SERVERS', 'Total food runner tipout', '', formatCents(totals.runnerPoolCents)],
    [state.date, 'ALL SERVERS', 'Excluded cocktail sales', '', formatCents(totals.excludedCents), totals.excludedQty],
    [state.date, 'ALL SERVERS', 'Total liquor sales', '', formatCents(totals.liquorCents)],
    [state.date, 'ALL SERVERS', 'Eligible liquor after exclusions', '', formatCents(totals.eligibleLiquorCents)],
    [state.date, 'ALL SERVERS', 'Calculated bartender tipout', '', formatCents(totals.bartenderPoolCents), '', rates.bartender],
    ...roles.flatMap((role): CsvRow[] => {
      const actual = result.employees.filter(employee => employee.role === role)
        .reduce((total, employee) => total + employee.actualCents, 0);
      return [
        [state.date, 'ALL SERVERS', `Calculated ${role} support tipout`, '', formatCents(roleCalculated[role])],
        [state.date, 'ALL SERVERS', `Actual ${role} support tipout`, '', formatCents(actual)],
      ];
    }),
    [state.date, 'ALL SERVERS', 'Total reported card tips before support tipout', '', formatCents(totals.tipsCents)],
    [state.date, 'ALL SERVERS', 'Actual support tipout', '', formatCents(totals.supportCents)],
    [state.date, 'ALL SERVERS', 'Server take-home after support', '', formatCents(totals.serverPoolCents)],
  ];
  rows[0] = ['Date', 'Server', 'Entry', 'Recipient', 'Amount ($)', 'Quantity', 'Rate'];
  rows.push(...summaryRows);
  return rows
    .map(row => [...row, ...Array(Math.max(0, 7 - row.length)).fill('')].map(escapeCsvCell).join(','))
    .join('\r\n');
};
