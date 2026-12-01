import { CheckboxField } from '@/components/ui/checkbox-field';
import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { SectionCard } from '@/components/ui/section-card';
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
      <SectionCard
        title="Distribution settings"
        description="Server take-home is equal by default. Enable hours only if server payouts should be weighted."
      >
        <Form className="form-grid" aria-label="Distribution settings">
          <CheckboxField
            label="Divide server take-home by hours"
            hint="Off by default. The server-hours field appears in Reports when enabled."
            checked={state.serverSplit === 'hours'}
            onChange={event => onChange({
              ...state,
              serverSplit: event.target.checked ? 'hours' : 'equal',
            })}
          />
          <Field
            label="Churchill handoff time (reference)"
            type="time"
            value={state.handoffTime}
            hint="Optional reference for the changeover. Use eligible hours only when splitting a support role by hours."
            onChange={event => onChange({ ...state, handoffTime: event.target.value })}
          />
        </Form>
      </SectionCard>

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
