import { ROLE_ORDER, newSupport } from './defaults.ts';
import { addSupportEmployee } from './service-updates.ts';

export const roleAbsent = (state: ServiceState, role: Role): boolean =>
  !!state.absentRoles?.includes(role) && !state.support.some(person => person.role === role);

/** Explicit absence is different from an incomplete legacy roster. */
export function withRoleAttendance(state: ServiceState, role: Role, worked: boolean): ServiceState {
  if (worked) return state.support.some(person => person.role === role)
    ? { ...state, absentRoles: state.absentRoles?.filter(item => item !== role) }
    : addSupportEmployee(state, newSupport(role));
  return {
    ...state,
    absentRoles: ROLE_ORDER.filter(item => item === role || state.absentRoles?.includes(item)),
    support: state.support.filter(person => person.role !== role),
  };
}
