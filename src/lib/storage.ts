
import { initialState } from './defaults';
import type { calculateSettlement } from './settlement';

type SettlementResult = ReturnType<typeof calculateSettlement>;
type CsvRow = Array<string | number>;

const STORAGE_KEY = 'tea-tipout-mira-v1';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isServerReport = (value: unknown): boolean => {
  if (!isRecord(value)) return false;

  const requiredFields = [
    'id',
    'name',
    'reportedTips',
    'netSales',
    'foodSales',
    'liquorSales',
    'signatureQty',
    'signatureSales',
    'hours',
  ];

  return (
    requiredFields.every(field => typeof value[field] === 'string') &&
    isRecord(value.excludedSales)
  );
};

const isSupportEmployee = (value: unknown): boolean => {
  if (!isRecord(value)) return false;

  const validRoles = ['busser', 'runner', 'bartender', 'host'];

  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.eligibleHours === 'string' &&
    typeof value.override === 'string' &&
    typeof value.role === 'string' &&
    validRoles.includes(value.role)
  );
};

const isDrinkPreset = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string';

// State validation
export const validState = (value: unknown): value is ServiceState => {
  if (!isRecord(value)) return false;

  const { version, date, handoffTime, serverSplit, servers, support, drinks } =
    value;

  return (
    version === 1 &&
    typeof date === 'string' &&
    typeof handoffTime === 'string' &&
    (serverSplit === 'equal' || serverSplit === 'hours') &&
    Array.isArray(servers) &&
    Array.isArray(support) &&
    Array.isArray(drinks) &&
    servers.length <= 50 &&
    support.length <= 100 &&
    drinks.length <= 40 &&
    servers.every(isServerReport) &&
    support.every(isSupportEmployee) &&
    drinks.every(isDrinkPreset)
  );
};

// Local storage
export const loadState = (): ServiceState => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return initialState();

    const parsed: unknown = JSON.parse(saved);

    return validState(parsed) ? parsed : initialState();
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

  return rows
    .map(row => row.map(escapeCsvCell).join(','))
    .join('\r\n');
};
