import { normalizeState } from './storage.ts';
import { calculateSettlement } from './settlement.ts';
import { usd } from './money.ts';

export const MAX_BACKUP_BYTES = 5_000_000;
const unsafeKeys = new Set(['__proto__', 'prototype', 'constructor']);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const fail = (message: string): never => { throw new Error(message); };

/** Bound the untrusted tree before migration or financial calculation. No dynamic execution. */
export function checkBackupTree(root: unknown): void {
  const pending: Array<{ value: unknown; depth: number }> = [{ value: root, depth: 0 }];
  let visited = 0;
  while (pending.length) {
    const { value, depth } = pending.pop()!;
    if (++visited > 500_000 || depth > 12) fail('Backup exceeds safe structural limits.');
    if (typeof value === 'string' && value.length > 1024) fail('Backup contains an oversized field.');
    if (Array.isArray(value)) {
      if (value.length > 200) fail('Backup contains too many entries.');
      for (const child of value) pending.push({ value: child, depth: depth + 1 });
    } else if (isRecord(value)) {
      const keys = Object.keys(value);
      if (keys.length > 200) fail('Backup contains too many fields.');
      for (const key of keys) {
        if (unsafeKeys.has(key) || key.length > 128) fail('Backup contains an unsupported field.');
        pending.push({ value: value[key], depth: depth + 1 });
      }
    }
  }
}

const dateValid = (date: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const time = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date;
};
const safeId = (id: string): boolean => !!id.trim() && id.length <= 128 && !unsafeKeys.has(id);
const uniqueIds = (items: readonly { id: string }[]): boolean =>
  items.every(item => safeId(item.id)) && new Set(items.map(item => item.id)).size === items.length;

/** Explicit fields only. Unknown imported properties do not enter local storage or exports. */
function cleanService(state: ServiceState): ServiceState {
  if (!dateValid(state.date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(state.handoffTime)) {
    fail('Backup contains an invalid service date or handoff time.');
  }
  if (!uniqueIds([...state.servers, ...(state.settlementOnlyServers ?? []), ...state.support, ...(state.miscTipouts ?? [])]) || !uniqueIds(state.drinks)) {
    fail('Backup contains missing or repeated record IDs. Employee names may still match.');
  }
  if ((state.bartenderOutlets?.length ?? 0) > 200) fail('Backup contains too many outlets.');
  if ((state.signaturePrice !== undefined && typeof state.signaturePrice !== 'string') ||
      (state.signatureUpgradePrice !== undefined && typeof state.signatureUpgradePrice !== 'string')) {
    fail('Backup contains an invalid historical pricing field.');
  }
  const { version, tipoutAllocationVersion, date, handoffTime, serverSplit, signatureTotalSales, signaturePrice, signatureUpgradePrice,
    supportSplitByHours, supportKeepEqual, supportRateOverrides, runnerTeaSplitByHours, runnerPoolsV2, bartenderOutlets, bartenderOutletsManaged } = state;
  return {
    version, tipoutAllocationVersion, date, handoffTime, serverSplit, signatureTotalSales, signaturePrice, signatureUpgradePrice,
    supportSplitByHours: {
      busser: supportSplitByHours.busser, runner: supportSplitByHours.runner,
      bartender: supportSplitByHours.bartender, host: supportSplitByHours.host,
    },
    supportKeepEqual, supportRateOverrides, runnerTeaSplitByHours, runnerPoolsV2, bartenderOutlets, bartenderOutletsManaged,
    supportRoundingVersion: state.supportRoundingVersion,
    supportCashMode: state.supportCashMode,
    serverRoundingSeed: state.serverRoundingSeed,
    supportSplitPreferenceVersion: state.supportSplitPreferenceVersion,
    supportManualRemainderCents: state.supportManualRemainderCents,
    employeeDirectoryPresetVersion: state.employeeDirectoryPresetVersion,
    employeeDirectory: state.employeeDirectory?.map(({ role, name }) => ({ role, name })),
    absentRoles: state.absentRoles,
    miscTipouts: state.miscTipouts?.map(({ id, name, description, roleLabel, splitGroupId, mode, percentage, amount, quantity, unitAmount }) => ({ id, name, description, roleLabel, splitGroupId, mode, percentage, amount, quantity, unitAmount })),
    drinks: state.drinks.map(({ id, name, price }) => ({ id, name, price })),
    servers: state.servers.map(({ id, name, netSales, reportedTips, reportedGuestCount, foodSales, cocktailFoodSales, liquorSales,
      signatureQty, signatureUpgradeQty, caviarQty, signatureSales, hours, excludedSales, excludedQuantities }) => ({
      id, name, netSales, reportedTips, reportedGuestCount, foodSales, cocktailFoodSales, liquorSales, signatureQty,
      signatureUpgradeQty, caviarQty, signatureSales, hours, excludedSales, excludedQuantities,
    })),
    settlementOnlyServers: state.settlementOnlyServers?.map(({ id, name, hours }) => ({ id, name, hours })),
    support: state.support.map(({ id, role, name, outlet, eligibleHours, override, runnerTeaOnly, runnerTeaEligible, runnerFoodEligible, runnerTeaHours, runnerFoodHours }) =>
      ({ id, role, name, outlet, eligibleHours, override, runnerTeaOnly, runnerTeaEligible, runnerFoodEligible, runnerTeaHours, runnerFoodHours })),
  };
}

export function parseBackup(source: string): {
  state: ServiceState; history: SavedSettlement[]; result: Settlement; historyWithIssues: number;
} {
  if (new TextEncoder().encode(source).length > MAX_BACKUP_BYTES) fail('Backup is larger than 5 MB.');
  const raw: unknown = JSON.parse(source);
  checkBackupTree(raw);
  if (!isRecord(raw) || raw.format !== 'tea-tipout-mira' ||
      ![1, 2, 3, 4, 5, 6].includes(raw.version as number) ||
      !Array.isArray(raw.history) || raw.history.length > 50) {
    throw new Error('Unsupported backup file.');
  }
  const normalized = normalizeState(raw.state);
  if (!normalized) throw new Error('Unsupported service data.');
  const state = cleanService(normalized);
  const history = raw.history.map((entry: unknown): SavedSettlement => {
    if (!isRecord(entry) || typeof entry.id !== 'string' || typeof entry.at !== 'string' ||
        !Number.isFinite(Date.parse(entry.at))) throw new Error('Invalid history record.');
    const service = normalizeState(entry.state);
    if (!service) throw new Error('Invalid historical service.');
    return { id: entry.id, at: entry.at, state: cleanService(service) };
  });
  if (!uniqueIds(history)) fail('Backup contains duplicate history IDs.');
  const result = calculateSettlement(state);
  const historyWithIssues = history.filter(entry => calculateSettlement(entry.state).errors.length > 0).length;
  return { state, history, result, historyWithIssues };
}

export const importPreview = (backup: ReturnType<typeof parseBackup>, existingHistory: number): string => {
  const { state, result, history, historyWithIssues } = backup;
  return [
    'Review JSON backup before replacing your data:',
    `Service: ${state.date} | ${result.servers.length} servers | ${state.support.length + (state.miscTipouts?.length ?? 0)} support`,
    `Sales: ${usd(result.totals.salesCents)} | Card tips: ${usd(result.totals.tipsCents)}`,
    `Support: ${usd(result.totals.supportCents)} | Server take-home: ${usd(result.totals.serverPoolCents)}`,
    `Replaces ${existingHistory} saved services with ${history.length} from this file.`,
    'Employee directory: keeps built-in defaults and merges saved names from both devices.',
    state.bartenderOutletsManaged ? 'Restores the active bartender outlet list from this backup.' : 'Legacy backup: retains your current managed outlet choices.',
    result.errors.length ? `WARNING: ${result.errors.length} calculation/input issues. Draft requires review before settlement.` : 'Current service balances under the current rules.',
    historyWithIssues ? `WARNING: ${historyWithIssues} historical services need review.` : '',
    'A valid backup is not proof that amounts are genuine. Only import files you trust.',
    'Replace the current draft and history? Export your existing data first if needed.',
  ].filter(Boolean).join('\n');
};

type BackupStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
/** Each localStorage write is atomic, but the pair is not. Restore the first write
 * if the second fails; report rollback failure so autosave can be locked. */
export function replaceBackupStorage(
  store: BackupStore, keys: { draft: string; history: string }, state: ServiceState, history: SavedSettlement[],
): 'saved' | 'failed' | 'rollback-failed' {
  let oldDraft: string | null;
  let nextDraft: string;
  let nextHistory: string;
  try {
    oldDraft = store.getItem(keys.draft);
    // Verify history is readable before making either write.
    store.getItem(keys.history);
    nextDraft = JSON.stringify(state);
    nextHistory = JSON.stringify(history);
    store.setItem(keys.draft, nextDraft);
  } catch { return 'failed'; }
  try {
    store.setItem(keys.history, nextHistory);
    return 'saved';
  } catch {
    try {
      if (oldDraft === null) store.removeItem(keys.draft);
      else store.setItem(keys.draft, oldDraft);
      return 'failed';
    } catch { return 'rollback-failed'; }
  }
}
