/** Pure updates shared by Support and Settings, with no duplicate rate logic. */
export const withSupportRate = (state: ServiceState, role: Role, value: string): ServiceState => ({
  ...state,
  supportRateOverrides: { ...state.supportRateOverrides, [role]: value },
});

export const withoutSupportRate = (state: ServiceState, role: Role): ServiceState => {
  const supportRateOverrides = { ...state.supportRateOverrides };
  delete supportRateOverrides[role];
  return { ...state, supportRateOverrides };
};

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

export const withKeepEqual = (state: ServiceState, role: Role, enabled: boolean): ServiceState => ({
  ...state,
  supportKeepEqual: { ...state.supportKeepEqual, [role]: enabled },
  supportSplitByHours: enabled
    ? { ...state.supportSplitByHours, [role]: false }
    : state.supportSplitByHours,
});

export const withSplitByHours = (state: ServiceState, role: Role, enabled: boolean): ServiceState => ({
  ...state,
  supportSplitByHours: { ...state.supportSplitByHours, [role]: enabled },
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
    support: [...state.support, { ...employee, override: shared }],
  };
};
