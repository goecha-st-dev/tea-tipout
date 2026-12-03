import { useState, type Dispatch, type SetStateAction } from 'react';
import { WorkspaceGrid, WorkspaceGridItem } from '@/components/ui/workspace-grid';
import { ROLE_ORDER, newSupport, roleName } from '@/lib/defaults';
import { usd } from '@/lib/money';
import { effectiveSupportRate } from '@/lib/analytics';
import { standardSupportRate } from '@/lib/support-rates';
import { withSupportRate, withoutSupportRate, updateSupportEmployee, withKeepEqual, withSplitByHours, addSupportEmployee, displayedSupportRate } from '@/lib/service-updates';
import { SupportRoleCard } from './staff-components/SupportRoleCard';
import './staff-components/staff-components.css';

interface StaffProps {
  state: ServiceState;
  onChange: Dispatch<SetStateAction<ServiceState>>;
  result: Settlement;
}

const SHORT_ROLE: Record<Role, string> = {
  busser: 'Bussers',
  runner: 'Runners',
  bartender: 'Bar',
  host: 'Hosts',
};

export const Staff = ({ state, onChange, result }: StaffProps) => {
  const [selectedRole, setSelectedRole] = useState<Role>(() =>
    ROLE_ORDER.find(role => state.support.some(person => person.role === role)) ?? 'busser'
  );
  const edit = (id: string, changes: Partial<SupportEmployee>) => {
    onChange(current => updateSupportEmployee(current, id, changes));
  };

  const busserCount = state.support.filter(employee => employee.role === 'busser').length;

  const baseByRole: Record<Role, { cents: number; label: string }> = {
    busser: { cents: result.totals.salesCents, label: 'Net sales' },
    runner: { cents: result.totals.foodCents, label: 'Cocktail food sales' },
    bartender: { cents: result.totals.eligibleLiquorCents, label: 'Eligible liquor sales' },
    host: { cents: result.totals.salesCents, label: 'Net sales' },
  };

  const actualByRole = Object.fromEntries(ROLE_ORDER.map(role => [
    role, result.employees.filter(employee => employee.role === role)
      .reduce((sum, employee) => sum + employee.actualCents, 0),
  ])) as Record<Role, number>;

  const effectiveByRole = Object.fromEntries(ROLE_ORDER.map(role => [
    role, effectiveSupportRate(role, actualByRole[role], baseByRole[role].cents, result.totals.signatureQty),
  ])) as Record<Role, string>;

  const poolByRole: Record<Role, number> = {
    busser: result.totals.busserPoolCents,
    runner: result.totals.runnerPoolCents,
    bartender: result.totals.bartenderPoolCents,
    host: result.totals.hostPoolCents,
  };

  return (
    <div className="support-workspace">
      <nav className="support-role-tabs no-print" aria-label="Support categories">
        {ROLE_ORDER.map(role => (
          <button
            key={role}
            type="button"
            className={selectedRole === role ? 'support-role-tab is-selected' : 'support-role-tab'}
            aria-pressed={selectedRole === role}
            aria-controls={`support-panel-${role}`}
            onClick={() => setSelectedRole(role)}
          >
            <span>{SHORT_ROLE[role]}</span>
            <strong>{usd(actualByRole[role])}</strong>
            <small>{effectiveByRole[role]} effective</small>
          </button>
        ))}
      </nav>
      <WorkspaceGrid mobileSingle className="support-role-grid">
        {ROLE_ORDER.map(role => (
          <WorkspaceGridItem
            key={role}
            id={`support-panel-${role}`}
            className="support-role-item"
            mobileActive={selectedRole === role}
            aria-label={roleName[role]}
          >
            <SupportRoleCard
              role={role}
              employees={state.support.filter(person => person.role === role)}
              calculatedEmployees={result.employees}
              poolCents={poolByRole[role]}
              actualCents={actualByRole[role]}
              effectivePercentage={effectiveByRole[role]}
              percentage={displayedSupportRate(state, role, state.supportRateOverrides[role] ?? standardSupportRate(role, busserCount), effectiveByRole[role])}
              defaultPercentage={standardSupportRate(role, busserCount)}
              baseCents={baseByRole[role].cents}
              baseLabel={baseByRole[role].label}
              hasOverride={state.supportRateOverrides[role] !== undefined || state.support.some(person => person.role === role && person.override.trim() !== '')}
              onPercentageChange={percentage => onChange(current => withSupportRate(current, role, percentage))}
              onResetPercentage={() => onChange(current => withoutSupportRate(current, role))}
              divideByHours={state.supportSplitByHours[role]}
              onToggleHours={enabled => onChange(current => withSplitByHours(current, role, enabled))}
              keepEqual={state.supportKeepEqual?.[role] ?? false}
              onToggleKeepEqual={enabled => onChange(current => withKeepEqual(current, role, enabled))}
              onEdit={edit}
              onRemove={id => onChange(current => ({
                ...current,
                support: current.support.filter(person => person.id !== id),
              }))}
              onAdd={() => onChange(current => addSupportEmployee(
                current, newSupport(role, '', role === 'bartender' ? 'Churchill' : '')
              ))}
            />
          </WorkspaceGridItem>
        ))}
      </WorkspaceGrid>
    </div>
  );
};
