import { newServer } from './defaults.ts';
import { supportRateBasisPoints } from './support-rates.ts';

/** Employee's actual dollars divided by the role's eligible sales base. */
export const employeePayoutRate = (actualCents: number, baseCents: number): string =>
  baseCents > 0 && Number.isSafeInteger(actualCents) && Number.isSafeInteger(baseCents) && actualCents >= 0
    ? ((actualCents / baseCents) * 100).toFixed(2) + '%'
    : '—';

export const isApplicableSupportRate = (value: string): boolean => {
  try { supportRateBasisPoints(value); return true; }
  catch { return false; }
};

/** Clear manual payouts only for the role whose rate was explicitly edited. */
const clearRoleOverrides = (state: ServiceState, role: Role): SupportEmployee[] =>
  state.support.some(person => person.role === role && person.override.trim() !== '')
    ? state.support.map(person => person.role === role ? { ...person, override: '' } : person)
    : state.support;

/** Reset a role's manual rounding reserve when restoring calculated payouts. */
const withoutManualReserve = (state: ServiceState, role: Role) => {
  const reserves = { ...state.supportManualRemainderCents };
  delete reserves[role];
  return Object.keys(reserves).length ? reserves : undefined;
};

/** Manual payout edits drive the displayed rate without rounding stored money. */
export const displayedSupportRate = (
  state: ServiceState, role: Role, configuredRate: string, effectiveRate: string,
): string => state.support.some(person => person.role === role && person.override.trim() !== '') &&
  /^\d+(?:\.\d{1,2})?%$/.test(effectiveRate)
  ? effectiveRate.slice(0, -1)
  : configuredRate;

/** Pure updates shared by Support and Settings, with no duplicate rate logic. */
export const withSupportRate = (state: ServiceState, role: Role, value: string): ServiceState => ({
  ...state,
  supportRateOverrides: { ...state.supportRateOverrides, [role]: value },
  support: clearRoleOverrides(state, role),
  supportManualRemainderCents: withoutManualReserve(state, role),
});

/** Apply only explicitly supplied rates, atomically; invalid drafts change nothing. */
export const applySupportRates = (
  state: ServiceState, rates: Partial<Record<Role, string>>,
): ServiceState => {
  const entries = Object.entries(rates) as [Role, string][];
  if (!entries.every(([, rate]) => isApplicableSupportRate(rate))) return state;
  return entries.reduce((current, [role, rate]) => withSupportRate(current, role, rate), state);
};

export const withoutSupportRate = (state: ServiceState, role: Role): ServiceState => {
  const supportRateOverrides = { ...state.supportRateOverrides };
  delete supportRateOverrides[role];
  return { ...state, supportRateOverrides, support: clearRoleOverrides(state, role), supportManualRemainderCents: withoutManualReserve(state, role) };
};

/** Explicit reset affects only selected roles; untouched manual payouts remain intact. */
export const resetSupportRates = (state: ServiceState, roles: readonly Role[]): ServiceState =>
  [...new Set(roles)].reduce((current, role) => withoutSupportRate(current, role), state);

/** Matching manual payouts are replicated inside a role, never across roles. */
export const updateSupportEmployee = (
  state: ServiceState, id: string, changes: Partial<SupportEmployee>,
): ServiceState => {
  const target = state.support.find(employee => employee.id === id);
  if (!target) return state;
  const synchronize = state.supportKeepEqual?.[target.role] === true &&
    Object.prototype.hasOwnProperty.call(changes, 'override');
  return {
    ...state,
    support: state.support.map(employee => {
      if (employee.id === id) return { ...employee, ...changes };
      if (synchronize && employee.role === target.role) {
        return { ...employee, override: changes.override ?? '' };
      }
      return employee;
    }),
  };
};

export const runnerTeaByHours = (state: ServiceState): boolean =>
  state.runnerTeaSplitByHours ?? state.supportSplitByHours.runner;

export const runnerHasDifferentEligibility = (state: ServiceState): boolean =>
  state.support.some(person => person.role === 'runner' && (person.runnerTeaOnly || person.runnerTeaEligible === false || person.runnerFoodEligible === false));

export const withRunnerTeaOnly = (state: ServiceState, id: string, enabled: boolean): ServiceState => {
  if (!state.support.some(person => person.id === id && person.role === 'runner')) return state;
  return {
    ...state,
    supportKeepEqual: { ...state.supportKeepEqual, runner: false },
    supportManualRemainderCents: withoutManualReserve(state, 'runner'),
    support: clearRoleOverrides(state, 'runner').map(person =>
      person.id === id ? { ...person, runnerTeaOnly: enabled } : person
    ),
  };
};

export const withRunnerTeaHours = (state: ServiceState, enabled: boolean): ServiceState => ({
  ...state,
  runnerTeaSplitByHours: enabled,
  supportKeepEqual: { ...state.supportKeepEqual, runner: false },
  support: clearRoleOverrides(state, 'runner'),
  supportManualRemainderCents: withoutManualReserve(state, 'runner'),
});

export const withKeepEqual = (state: ServiceState, role: Role, enabled: boolean): ServiceState => {
  if (role === 'runner' && enabled && runnerHasDifferentEligibility(state)) return state;
  // Use the first existing manual amount, if any; otherwise keep the calculated split.
  const shared = enabled
    ? state.support.find(person => person.role === role && person.override.trim() !== '')?.override
    : undefined;
  return {
    ...state,
    supportKeepEqual: { ...state.supportKeepEqual, [role]: enabled },
    ...(role === 'runner' && enabled ? { runnerTeaSplitByHours: false } : {}),
    supportSplitByHours: enabled
      ? { ...state.supportSplitByHours, [role]: false }
      : state.supportSplitByHours,
    support: shared === undefined ? state.support : state.support.map(person =>
      person.role === role ? { ...person, override: shared } : person
    ),
  };
};

export const withSplitByHours = (state: ServiceState, role: Role, enabled: boolean): ServiceState => ({
  ...state,
  supportSplitByHours: { ...state.supportSplitByHours, [role]: enabled },
  ...(role === 'runner' ? {
    runnerTeaSplitByHours: runnerTeaByHours(state),
    support: clearRoleOverrides(state, 'runner'),
    supportManualRemainderCents: withoutManualReserve(state, 'runner'),
  } : {}),
  supportKeepEqual: enabled
    ? { ...state.supportKeepEqual, [role]: false }
    : state.supportKeepEqual,
});

/** New recipients inherit the active shared amount while the equal lock is on. */
export const addSupportEmployee = (state: ServiceState, employee: SupportEmployee): ServiceState => {
  const shared = state.supportKeepEqual?.[employee.role]
    ? state.support.find(person => person.role === employee.role)?.override ?? ''
    : '';
  return {
    ...state,
    absentRoles: state.absentRoles?.filter(role => role !== employee.role),
    support: [...state.support, { ...employee, override: shared }],
  };
};

export const withRunnerPoolEmployee = (state: ServiceState, id: string, changes: Partial<SupportEmployee>): ServiceState => ({...state, supportKeepEqual:{...state.supportKeepEqual,runner:false}, supportManualRemainderCents:withoutManualReserve(state,'runner'), support:clearRoleOverrides(state,'runner').map(person=>person.id===id?{...person,...changes}:person)});

/** Reset only one report, retaining its employee identity and roster position. */
export function clearServerReport(state: ServiceState, id: string): ServiceState {
  if (!state.servers.some(server => server.id === id)) return state;
  return { ...state, servers: state.servers.map(server =>
    server.id === id ? newServer(server.name, server.id) : server) };
}
