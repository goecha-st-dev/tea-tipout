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
