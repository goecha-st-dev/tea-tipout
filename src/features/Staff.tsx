import { ROLE_ORDER, newSupport } from '@/lib/defaults';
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
