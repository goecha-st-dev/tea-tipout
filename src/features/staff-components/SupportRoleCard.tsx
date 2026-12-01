import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { SectionCard } from '@/components/ui/section-card';
import { ADD_ROLE_LABELS, ROLE_DESCRIPTIONS } from '@/config/ui';
import { roleName } from '@/lib/defaults';
import { usd } from '@/lib/money';
import { formattedRate, supportRateBasisPoints } from '@/lib/support-rates';

interface SupportRoleCardProps {
  role: Role;
  employees: SupportEmployee[];
  calculatedEmployees: CalculatedEmployee[];
  poolCents: number;
  percentage: string;
  defaultPercentage: string;
  baseCents: number;
  baseLabel: string;
  hasOverride: boolean;
  onPercentageChange: (percentage: string) => void;
  onResetPercentage: () => void;
  divideByHours: boolean;
  onToggleHours: (enabled: boolean) => void;
  onEdit: (id: string, changes: Partial<SupportEmployee>) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
}

export const SupportRoleCard = ({
  role,
  employees,
  calculatedEmployees,
  poolCents,
  percentage,
  defaultPercentage,
  baseCents,
  baseLabel,
  hasOverride,
  onPercentageChange,
  onResetPercentage,
  divideByHours,
  onToggleHours,
  onEdit,
  onRemove,
  onAdd,
}: SupportRoleCardProps) => (
  <SectionCard
    title={roleName[role]}
    description={ROLE_DESCRIPTIONS[role]}
    action={
      <div className="pool-value">
        <small>Formula pool</small>
        <strong>{usd(poolCents)}</strong>
      </div>
    }
  >
    <Form className="support-rate-settings" aria-label={`${roleName[role]} tipout percentage`}>
      <Field
        label="Tipout percentage of sales"
        adornment="%"
        inputMode="decimal"
        value={percentage}
        placeholder={defaultPercentage}
        hint={`Original rule: ${formattedRate(defaultPercentage)}${role === 'busser' ? ' (number of bussers + 1%)' : ''}.`}
        onFocus={event => event.currentTarget.select()}
        onChange={event => onPercentageChange(event.target.value)}
        onBlur={event => {
          if (!event.target.value.trim()) onResetPercentage();
        }}
        aria-invalid={(() => {
          try { supportRateBasisPoints(percentage); return false; }
          catch { return true; }
        })()}
      />
      <div className="support-rate-context">
        <span>${baseLabel}</span>
        <strong>${usd(baseCents)}</strong>
        {role === 'runner' && <small>Plus $0.30 per signature item (unchanged)</small>}
        <small>Current percentage: ${formattedRate(percentage)}</small>
      </div>
      <Button variant="ghost" size="sm" onClick={onResetPercentage} disabled={!hasOverride}>
        Reset to default
      </Button>
    </Form>
    <div className="support-split-settings">
      <CheckboxField
        label="Divide by hours"
        checked={divideByHours}
        onChange={event => onToggleHours(event.target.checked)}
        hint={divideByHours
          ? 'Payouts are proportional to eligible hours entered below.'
          : 'Payouts are divided equally. No hours required.'}
      />
    </div>

    {employees.map(employee => {
      const calculated = calculatedEmployees.find(item => item.id === employee.id);
      return (
        <div className="staff-row" key={employee.id}>
          <Form
            className="staff-fields"
            aria-label={`Payout details for ${employee.name || ADD_ROLE_LABELS[role]}`}
          >
            <Field
              label="Employee"
              value={employee.name}
              onChange={event => onEdit(employee.id, { name: event.target.value })}
            />
            <Field
              label="Outlet"
              value={employee.outlet}
              placeholder={role === 'bartender' ? 'Ship Tavern / Churchill' : 'Tea Service'}
              onChange={event => onEdit(employee.id, { outlet: event.target.value })}
            />
            {divideByHours && (
              <Field
                label="Eligible hours"
                value={employee.eligibleHours}
                inputMode="decimal"
                placeholder="0.00"
                onChange={event => onEdit(employee.id, { eligibleHours: event.target.value })}
              />
            )}
            <Field
              label="Manual payout ($)"
              value={employee.override}
              inputMode="decimal"
              placeholder={calculated ? (calculated.suggestedCents / 100).toFixed(2) : '0.00'}
              hint="Blank = calculated"
              onChange={event => onEdit(employee.id, { override: event.target.value })}
            />
          </Form>
          <div className="staff-total">
            <span>Actual {calculated && employee.override.trim() ? '· overridden' : '· calculated'}</span>
            <strong>{usd(calculated?.actualCents ?? 0)}</strong>
            <Button
              variant="ghost"
              aria-label={`Remove ${employee.name || ADD_ROLE_LABELS[role]}`}
              onClick={() => onRemove(employee.id)}
            >
              <Trash2 size={16} aria-hidden="true" />
            </Button>
          </div>
        </div>
      );
    })}
    <Button variant="outline" size="sm" onClick={onAdd}>
      <Plus size={15} aria-hidden="true" /> Add {ADD_ROLE_LABELS[role]}
    </Button>
  </SectionCard>
);
