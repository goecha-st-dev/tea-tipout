import { storageEnvironment } from './environment.ts';
import { validEmployeeDirectory } from './employee-directory.ts';
import { validMiscGroups } from './misc-tipouts.ts';
import { roleAbsent } from './attendance.ts';
import { normalizeOutlets, canonicalOutlet, outletKey } from './outlets.ts';
import { DEFAULT_DRINKS, initialState } from './defaults.ts';
import { checkoutTotals, effectiveSupportRate } from './analytics.ts';
import { cents } from './money.ts';
import { aggregateReportedGuests, isReportedGuestCountInput, reportedGuestCount } from './guest-count.ts';
import { rolePayoutPool } from './support-payout-edits.ts';
import { activeSupportRate, formattedRate, signatureRunnerSalesCents, SIGNATURE_RUNNER_ITEM_BASE_CENTS, SIGNATURE_RUNNER_CENTS } from './support-rates.ts';
import type { calculateSettlement } from './settlement.ts';

type SettlementResult = ReturnType<typeof calculateSettlement>;
type CsvRow = Array<string | number>;

export type StorageRead<T> =
  | { status: 'loaded'; value: T; raw: string }
  | { status: 'missing' | 'unavailable'; value: null; raw: null }
  | { status: 'invalid'; value: null; raw: string };

/** Keep the existing production keys unchanged while separating test environments. */
export const storageKeys = (pathname = typeof window === 'undefined' ? '' : window.location.pathname) => {
  const environment = storageEnvironment(pathname);
  const suffix = environment === 'dev' || environment === 'staging' ? '-' + environment : '';
  return {
    draft: 'tea-tipout-mira-v1' + suffix,
    history: 'tea-tipout-mira-history-v1' + suffix,
  };
};

/** Never treat a corrupt saved value as an empty value: callers must block autosave. */
export const readPersisted = <T>(
  key: string,
  normalize: (value: unknown) => T | null,
  storage: Pick<Storage, 'getItem'> = localStorage,
): StorageRead<T> => {
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return { status: 'unavailable', value: null, raw: null };
  }
  if (raw === null) return { status: 'missing', value: null, raw: null };
  try {
    const value = normalize(JSON.parse(raw) as unknown);
    if (value !== null) return { status: 'loaded', value, raw };
  } catch {
    // Preserve the original raw bytes for recovery; do not write defaults over them.
  }
  return { status: 'invalid', value: null, raw };
};

export const writePersisted = (
  key: string,
  value: unknown,
  storage: Pick<Storage, 'setItem'> = localStorage,
): boolean => {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isStringMap = (value: unknown): value is Record<string, string> =>
  isRecord(value) && Object.values(value).every(item => typeof item === 'string');

const isServerReport = (value: unknown, legacy: boolean, requireCocktailFood: boolean, requireSignatureUpgrade = false): boolean => {
  if (!isRecord(value)) return false;
  const requiredFields = [
    'id', 'name', 'reportedTips', 'netSales', 'foodSales',
    'liquorSales', 'signatureQty', 'signatureSales', 'hours',
  ];

  return requiredFields.every(field => typeof value[field] === 'string') &&
    isStringMap(value.excludedSales) &&
    (legacy || isStringMap(value.excludedQuantities)) &&
    (!requireCocktailFood || typeof value.cocktailFoodSales === 'string') &&
    (!requireSignatureUpgrade || typeof value.signatureUpgradeQty === 'string') &&
    (value.caviarQty === undefined || typeof value.caviarQty === 'string') &&
    (value.reportedGuestCount === undefined || isReportedGuestCountInput(value.reportedGuestCount));
};

const isSupportEmployee = (value: unknown): boolean =>
  isRecord(value) &&
  ['id', 'name', 'outlet', 'eligibleHours', 'override']
    .every(key => typeof value[key] === 'string') &&
  ['busser', 'runner', 'bartender', 'host'].includes(String(value.role)) &&
  (value.runnerTeaOnly === undefined || (value.role === 'runner' && typeof value.runnerTeaOnly === 'boolean')) &&
  ['runnerTeaEligible','runnerFoodEligible'].every(key => value[key] === undefined || (value.role === 'runner' && typeof value[key] === 'boolean')) &&
  ['runnerTeaHours','runnerFoodHours'].every(key => value[key] === undefined || (value.role === 'runner' && typeof value[key] === 'string'));

const isDrinkPreset = (value: unknown, legacy: boolean): boolean =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string' &&
  (legacy || typeof value.price === 'string');

const validShape = (value: Record<string, unknown>, legacy: boolean, requireCocktailFood = false, requireSignatureUpgrade = false): boolean =>
  typeof value.date === 'string' &&
  typeof value.handoffTime === 'string' &&
  (value.serverSplit === 'equal' || value.serverSplit === 'hours') &&
  Array.isArray(value.servers) &&
  Array.isArray(value.support) &&
  Array.isArray(value.drinks) &&
  value.servers.length <= 50 &&
  value.support.length <= 100 &&
  value.drinks.length <= 40 &&
  value.servers.every((server: unknown) => isServerReport(server, legacy, requireCocktailFood, requireSignatureUpgrade)) &&
  value.support.every(isSupportEmployee) &&
  value.drinks.every((drink: unknown) => isDrinkPreset(drink, legacy));

const isSplitConfiguration = (value: unknown): value is Record<Role, boolean> =>
  isRecord(value) &&
  ['busser', 'runner', 'bartender', 'host'].every(role => typeof value[role] === 'boolean');

const isKeepEqual = (value: unknown): boolean =>
  value === undefined || (isRecord(value) &&
    Object.entries(value).every(([role, enabled]) =>
      ['busser', 'runner', 'bartender', 'host'].includes(role) && typeof enabled === 'boolean'));

const isRateOverrides = (value: unknown): value is Partial<Record<Role, string>> =>
  isRecord(value) && Object.entries(value).every(([role, rate]) =>
    ['busser', 'runner', 'bartender', 'host'].includes(role) && typeof rate === 'string');

const isMiscTipout = (value: unknown): boolean => isRecord(value) &&
  ['id', 'name', 'percentage', 'amount', 'quantity', 'unitAmount'].every(key => typeof value[key] === 'string') &&
  ['percentage', 'fixed', 'quantity'].includes(String(value.mode)) &&
  (value.description === undefined || (typeof value.description === 'string' && value.description.length <= 200 && !/[\x00-\x1f\x7f]/.test(value.description))) &&
  (value.roleLabel === undefined || (typeof value.roleLabel === 'string' && value.roleLabel.length <= 80 && !/[\x00-\x1f\x7f]/.test(value.roleLabel))) &&
  (value.splitGroupId === undefined || (typeof value.splitGroupId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value.splitGroupId)));

const hasValidSettlementOnlyServers = (value: Record<string, unknown>): boolean => {
  if (value.version === 6) return value.settlementOnlyServers === undefined;
  if (value.version === 8 && value.settlementOnlyServers === undefined) return true;
  const rows = value.settlementOnlyServers;
  if ((value.version !== 7 && value.version !== 8) || !Array.isArray(rows) || !rows.length ||
      !Array.isArray(value.servers) || !Array.isArray(value.support) ||
      value.servers.length + rows.length > 50) return false;
  const ids = new Set([...value.servers, ...value.support,
    ...(Array.isArray(value.miscTipouts) ? value.miscTipouts : [])].map(person => isRecord(person) ? person.id : undefined));
  return rows.every(row => {
    if (!isRecord(row) || typeof row.id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(row.id) ||
        ['__proto__', 'constructor', 'prototype'].includes(row.id) || ids.has(row.id) ||
        typeof row.name !== 'string' || !row.name.trim() || row.name.length > 80 ||
        /[\x00-\x1f\x7f]/.test(row.name) || typeof row.hours !== 'string' || row.hours.length > 16) return false;
    ids.add(row.id);
    return true;
  });
};

export const validState = (value: unknown): value is ServiceState =>
  isRecord(value) &&
  hasValidSettlementOnlyServers(value) &&
  (value.version === 8 ? value.supportCashMode === 'whole' && value.supportRoundingVersion === 2 : value.supportCashMode === undefined) &&
  (value.employeeDirectory === undefined || validEmployeeDirectory(value.employeeDirectory)) &&
  (value.employeeDirectoryPresetVersion === undefined || value.employeeDirectoryPresetVersion === 1) &&
  (value.tipoutAllocationVersion === undefined || value.tipoutAllocationVersion === 2) &&
  (value.supportSplitPreferenceVersion === undefined || value.supportSplitPreferenceVersion === 1) &&
  (value.supportRoundingVersion === undefined || value.supportRoundingVersion === 1 || value.supportRoundingVersion === 2) &&
  (value.serverRoundingSeed === undefined || (typeof value.serverRoundingSeed === 'string' && /^[A-Za-z0-9-]{1,128}$/.test(value.serverRoundingSeed))) &&
  (value.supportRoundingVersion !== 2 || typeof value.serverRoundingSeed === 'string') &&
  typeof value.signatureTotalSales === 'string' &&
  validShape(value, false, true, true) &&
  isSplitConfiguration(value.supportSplitByHours) &&
  isRateOverrides(value.supportRateOverrides) &&
  isKeepEqual(value.supportKeepEqual) &&
  (value.supportManualRemainderCents === undefined || (isRecord(value.supportManualRemainderCents) &&
    Object.entries(value.supportManualRemainderCents).every(([role, amount]) =>
      ['busser', 'runner', 'bartender', 'host'].includes(role) && typeof amount === 'number' && Number.isSafeInteger(amount) && amount >= 0 && amount < 200))) &&
  (value.absentRoles === undefined || (Array.isArray(value.absentRoles) && value.absentRoles.length <= 4 && value.absentRoles.every(role => ['busser', 'host', 'bartender', 'runner'].includes(String(role))))) &&
  (value.miscTipouts === undefined || (Array.isArray(value.miscTipouts) && value.miscTipouts.length <= 50 && value.miscTipouts.every(isMiscTipout) && validMiscGroups(value.miscTipouts as MiscTipout[]))) &&
  (value.bartenderOutletsManaged === undefined || typeof value.bartenderOutletsManaged === 'boolean') &&
  (value.bartenderOutletsManaged !== true || Array.isArray(value.bartenderOutlets)) &&
  (value.bartenderOutlets === undefined || (Array.isArray(value.bartenderOutlets) && value.bartenderOutlets.every(item => typeof item === 'string' && !!item.trim()))) &&
  (value.runnerTeaSplitByHours === undefined || typeof value.runnerTeaSplitByHours === 'boolean') &&
  (value.runnerPoolsV2 === undefined || typeof value.runnerPoolsV2 === 'boolean');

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
  if (validState(value)) {
    const defaults = initialState(value.date).supportKeepEqual ?? {};
    return normalizeOutlets({
      ...value,
      supportKeepEqual: { ...defaults, ...value.supportKeepEqual },
      servers: value.servers.map(server => ({
        ...server,
        caviarQty: server.caviarQty ?? '',
      })),
    });
  }
  if (!isRecord(value)) return null;

  let oldV5: Record<string, unknown>;
  if (value.version === 5 &&
      typeof value.signatureTotalSales === 'string' &&
      validShape(value, false, true) &&
      isSplitConfiguration(value.supportSplitByHours) &&
      isRateOverrides(value.supportRateOverrides)) {
    oldV5 = value;
  } else {
  let oldV4: Record<string, unknown>;
  if (value.version === 4 &&
      typeof value.signatureTotalSales === 'string' &&
      validShape(value, false, true) &&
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
      servers,
    };
  }

    oldV5 = { ...oldV4, version: 5, supportRateOverrides: {} };
  }

  // Price fields must not be guessed; previous entered totals remain archived.
  const upgraded = {
    ...oldV5,
    version: 6,
    supportKeepEqual: { busser: false, runner: false, bartender: false, host: false },
    signaturePrice: '',
    signatureUpgradePrice: '',
    servers: (oldV5.servers as Array<Record<string, unknown>>).map(server => ({
      ...server,
      signatureUpgradeQty: '',
      caviarQty: '',
    })),
  };
  return validState(upgraded) ? normalizeOutlets(upgraded) : null;
};

// Local storage
export const readSavedDraft = (): StorageRead<ServiceState> =>
  readPersisted(storageKeys().draft, normalizeState);

/** Compatibility convenience; UI must use readSavedDraft to protect invalid saved values. */
export const loadState = (): ServiceState => readSavedDraft().value ?? initialState();

export const saveState = (state: ServiceState): boolean =>
  writePersisted(storageKeys().draft, state);

export const clearState = (): void => {
  try {
    localStorage.removeItem(storageKeys().draft);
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
  if (/^[\s\u0000-\u001f\u007f]*[=+@\-＝＋＠－]/u.test(text) || /^[\t\r\n]/.test(text)) {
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

  const employeeById = new Map(result.employees.map(employee => [employee.id, employee]));
  const miscById = new Map((state.miscTipouts ?? []).map(item => [item.id, item]));
  const rows: CsvRow[] = [
    ['Date', 'Server', 'Entry', 'Recipient', 'Amount ($)'],

    ...result.servers.flatMap((server): CsvRow[] => {
      const supportPayments: CsvRow[] = result.assignments
        .filter(assignment => assignment.serverId === server.id)
        .map(assignment => [
          state.date,
          server.name,
          'Pay support',
          assignment.employeeName,
          formatCents(-assignment.cents), '', '',
          employeeById.get(assignment.employeeId)?.role === 'bartender' ? canonicalOutlet(employeeById.get(assignment.employeeId)?.outlet ?? '') : '',
          employeeById.get(assignment.employeeId)?.role === 'bartender' ? outletKey(employeeById.get(assignment.employeeId)?.outlet ?? '') : '',
          miscById.get(assignment.employeeId)?.description ?? '', miscById.get(assignment.employeeId)?.roleLabel ?? '', miscById.get(assignment.employeeId)?.splitGroupId ?? '',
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
        ...(state.serverSplit === 'hours' ? [
          [state.date, server.name, 'Shift hours', '', '', server.hours] as CsvRow,
          [state.date, server.name, 'Hourly take-home target', '', formatCents(server.targetCents)] as CsvRow,
        ] : []),
        ...supportPayments,
        ...outgoing,
        [state.date, server.name, 'Total support tipouts', '', formatCents(server.supportPaidCents)],
        [state.date, server.name, 'Total outgoing tipouts', '', formatCents(checkoutTotals(server).outgoingCents)],
        [state.date, server.name, 'Report take-home (excludes incoming)', '', formatCents(checkoutTotals(server).reportTakeHomeCents)],
      ];
    }),
  ];

  // Append the printable end-of-day support totals in the same CSV export.
  // Quantity and rate have dedicated columns to avoid treating counts as dollars.
  const totals = result.totals;
  const signatureRunnerCents = totals.runnerTeaPoolCents;
  const cocktailRunnerCents = totals.runnerFoodPoolCents;
  const rates = Object.fromEntries((['busser', 'runner', 'bartender', 'host'] as Role[])
    .map(role => [role, formattedRate(activeSupportRate(state, role))])) as Record<Role, string>;
  const roleCalculated: Record<Role, number> = {
    busser: totals.busserPoolCents,
    runner: totals.runnerPoolCents,
    bartender: totals.bartenderPoolCents,
    host: totals.hostPoolCents,
  };
  const roles: Role[] = ['busser', 'runner', 'bartender', 'host'];
  const eligibleSalesByRole: Record<Role, number> = {
    busser: totals.salesCents,
    runner: totals.foodCents,
    bartender: totals.eligibleLiquorCents,
    host: totals.salesCents,
  };
  const guestSummary = aggregateReportedGuests(state.servers);
  const summaryRows: CsvRow[] = [
    ...state.servers.map(server => [state.date, server.name, 'Reported POS guests', '', '', reportedGuestCount(server.reportedGuestCount) ?? ''] as CsvRow),
    [state.date, 'ALL SERVERS', 'Total reported POS guests', '', '', guestSummary.total ?? '', '', '', '', `${guestSummary.reportedServers}/${guestSummary.serverCount} reports supplied`],
    ...(['busser', 'runner', 'bartender', 'host'] as Role[]).map(role =>
      [state.date, 'ALL SERVERS', `${role} tipout rate`, '', '', '', rates[role]] as CsvRow),
    [state.date, 'ALL SERVERS', 'Signature tea quantity', '', '', totals.signatureQty],
    [state.date, 'ALL SERVERS', 'Standard signature item quantity', '', '', totals.signatureStandardQty],
    [state.date, 'ALL SERVERS', 'Upgraded signature item quantity', '', '', totals.signatureUpgradeQty],
    [state.date, 'ALL SERVERS', 'Caviar service quantity', '', '', totals.caviarQty],
    [state.date, 'ALL SERVERS', 'Tea and caviar item sales basis', '', formatCents(signatureRunnerSalesCents(totals.runnerTeaQty)), totals.runnerTeaQty, `${formatCents(SIGNATURE_RUNNER_ITEM_BASE_CENTS)} per item`],
    [state.date, 'ALL SERVERS', 'Signature tea runner tipout', '', formatCents(signatureRunnerCents), totals.runnerTeaQty, roleAbsent(state, 'runner') ? 'Not working' : `${formatCents(SIGNATURE_RUNNER_CENTS)} per item`],
    [state.date, 'ALL SERVERS', 'Cocktail food sales', '', formatCents(totals.foodCents), '', rates.runner],
    [state.date, 'ALL SERVERS', 'Cocktail food runner tipout', '', formatCents(cocktailRunnerCents), '', rates.runner],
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
        [state.date, 'ALL SERVERS', `Effective ${role} percentage after overrides`, '', '', '',
          roleAbsent(state, role) ? 'Not working' : effectiveSupportRate(role, rolePayoutPool(state, result, role).poolCents, eligibleSalesByRole[role], totals.runnerTeaQty)],
      ];
    }),
    ...result.employees.filter(employee => employee.role === 'bartender').map(employee =>
      [state.date, 'ALL SERVERS', 'Actual bartender payout', employee.name, formatCents(employee.actualCents), '', '', canonicalOutlet(employee.outlet), outletKey(employee.outlet)] as CsvRow),
    ...result.employees.filter(employee => employee.role === 'misc').map(employee => {
      const item = miscById.get(employee.id);
      return [state.date, 'ALL SERVERS', 'Actual miscellaneous payout', employee.name, formatCents(employee.actualCents),
        item?.mode === 'quantity' ? item.quantity : '', item?.mode === 'percentage' ? item.percentage + '%' : item?.mode === 'quantity' ? item.unitAmount + ' per item' : 'fixed', '', '', item?.description ?? '', item?.roleLabel ?? '', item?.splitGroupId ?? ''] as CsvRow;
    }),
    [state.date, 'ALL SERVERS', 'Total net sales (all servers)', '', formatCents(totals.salesCents)],
    [state.date, 'ALL SERVERS', 'Total reported card tips before support tipout', '', formatCents(totals.tipsCents)],
    ...(state.supportCashMode === 'whole' ? [
      [state.date, 'ALL SERVERS', 'Support payout mode', 'Whole dollars (round up)', ''] as CsvRow,
      [state.date, 'ALL SERVERS', 'Support rounding adjustment', '', formatCents(result.employees.reduce((sum, person) => sum + (person.cashRoundingCents ?? 0), 0))] as CsvRow,
    ] : []),
    [state.date, 'ALL SERVERS', 'Actual support tipout', '', formatCents(totals.supportCents)],
    [state.date, 'ALL SERVERS', 'Server take-home after support', '', formatCents(totals.serverPoolCents)],
  ];
  rows[0] = ['Date', 'Server', 'Entry', 'Recipient', 'Amount ($)', 'Quantity', 'Rate', 'Outlet', 'Outlet key', 'Description', 'Misc role', 'Misc split group'];
  rows.push(...summaryRows);
  // Separate settlement summary: never treat incoming amounts as report tips.
  for (const server of result.servers) {
    for (const transfer of result.transfers.filter(item => item.toId === server.id)) {
      rows.push([state.date, server.name, 'Server totals: incoming transfer', serverNames.get(transfer.fromId) ?? '', formatCents(transfer.cents)]);
    }
    rows.push([state.date, server.name, 'Server totals: actual settlement', '', formatCents(server.takeHomeCents)]);
  }
  return rows
    .map(row => [...row, ...Array(Math.max(0, 12 - row.length)).fill('')].map(escapeCsvCell).join(','))
    .join('\r\n');
};
