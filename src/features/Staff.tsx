import { ROLE_ORDER, newSupport } from '@/lib/defaults';
import { standardSupportRate } from '@/lib/support-rates';
import { SupportRoleCard } from './staff-components/SupportRoleCard';
import './staff-components/staff-components.css';

interface StaffProps {
  state: ServiceState;
  onChange: (value: ServiceState) => void;
  result: Settlement;
}

export const Staff = ({ state, onChange, result }: StaffProps) => {
  const edit = (id: string, changes: Partial<SupportEmployee>) => {
    onChange({
      ...state,
      support: state.support.map(person =>
        person.id === id ? { ...person, ...changes } : person
      ),
    });
  };

  const busserCount = state.support.filter(employee => employee.role === 'busser').length;

  const baseByRole: Record<Role, { cents: number; label: string }> = {
    busser: { cents: result.totals.salesCents, label: 'Net sales' },
    runner: { cents: result.totals.foodCents, label: 'Cocktail food sales' },
    bartender: { cents: result.totals.eligibleLiquorCents, label: 'Eligible liquor sales' },
    host: { cents: result.totals.salesCents, label: 'Net sales' },
  };

  const poolByRole: Record<Role, number> = {
    busser: result.totals.busserPoolCents,
    runner: result.totals.runnerPoolCents,
    bartender: result.totals.bartenderPoolCents,
    host: result.totals.hostPoolCents,
  };

  return (
    <div className="space-y-4">
      {ROLE_ORDER.map(role => (
        <SupportRoleCard
          key={role}
          role={role}
          employees={state.support.filter(person => person.role === role)}
          calculatedEmployees={result.employees}
          poolCents={poolByRole[role]}
          percentage={state.supportRateOverrides[role] ?? standardSupportRate(role, busserCount)}
          defaultPercentage={standardSupportRate(role, busserCount)}
          baseCents={baseByRole[role].cents}
          baseLabel={baseByRole[role].label}
          hasOverride={state.supportRateOverrides[role] !== undefined}
          onPercentageChange={percentage => onChange({
            ...state,
            supportRateOverrides: { ...state.supportRateOverrides, [role]: percentage },
          })}
          onResetPercentage={() => {
            const next = { ...state.supportRateOverrides };
            delete next[role];
            onChange({ ...state, supportRateOverrides: next });
          }}
          divideByHours={state.supportSplitByHours[role]}
          onToggleHours={enabled => onChange({
            ...state,
            supportSplitByHours: { ...state.supportSplitByHours, [role]: enabled },
          })}
          onEdit={edit}
          onRemove={id => onChange({
            ...state,
            support: state.support.filter(person => person.id !== id),
          })}
          onAdd={() => onChange({
            ...state,
            support: [...state.support, newSupport(role, '', role === 'bartender' ? 'Churchill' : '')],
          })}
        />
      ))}
    </div>
  );
};
