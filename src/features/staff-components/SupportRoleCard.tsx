import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { Field, MoneyField } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { ADD_ROLE_LABELS } from '@/config/ui';
import { roleName } from '@/lib/defaults';
import { usd } from '@/lib/money';
import { employeePayoutRate } from '@/lib/service-updates';
import { SupportRateEditor } from './SupportRateEditor';

interface SupportRoleCardProps {
  role: Role;
  employees: SupportEmployee[];
  calculatedEmployees: CalculatedEmployee[];
  poolCents: number;
  actualCents: number;
  effectivePercentage: string;
  percentage: string;
  defaultPercentage: string;
  baseCents: number;
  baseLabel: string;
  hasOverride: boolean;
  onPercentageChange: (percentage: string) => void;
  onApplyPercentage: (percentage: string) => void;
  onResetPercentage: () => void;
  divideByHours: boolean;
  onToggleHours: (enabled: boolean) => void;
  keepEqual: boolean;
  onToggleKeepEqual: (enabled: boolean) => void;
  onEdit: (id: string, changes: Partial<SupportEmployee>) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
}

/** One flat rate/recipient workspace; settings share SupportRateEditor. */
export const SupportRoleCard = ({
  role, employees, calculatedEmployees, poolCents, actualCents, effectivePercentage, percentage,
  defaultPercentage, baseCents, baseLabel, hasOverride,
  onPercentageChange, onApplyPercentage, onResetPercentage, divideByHours, onToggleHours, keepEqual, onToggleKeepEqual,
  onEdit, onRemove, onAdd,
}: SupportRoleCardProps) => {
  const calculatedById = new Map(calculatedEmployees.map(employee => [employee.id, employee]));

  return (
    <section className="support-role-card" aria-labelledby={`support-title-${role}`}>
      <div className="support-role-heading">
        <div className="support-role-title">
          <h2 id={`support-title-${role}`}>{roleName[role]}</h2>
          <small>{baseLabel}: {usd(baseCents)}</small>
          {role === 'runner' && <small>Plus $0.30 per signature tea item</small>}
        </div>
        <div className="support-role-pool" aria-live="polite" aria-atomic="true">
          <span>Actual payout</span>
          <strong>{usd(actualCents)}</strong>
          <div className="support-effective-rate">
            <span>Actual tipout %</span>
            <output>{effectivePercentage}</output>
          </div>
          {actualCents !== poolCents && (
            <small>Formula payout: {usd(poolCents)}</small>
          )}
        </div>
      </div>

      <div className="support-role-controls">
        <SupportRateEditor
          role={role}
          percentage={percentage}
          defaultPercentage={defaultPercentage}
          hasOverride={hasOverride}
          compact
          liveRate
          onPercentageChange={onPercentageChange}
          onApplyPercentage={onApplyPercentage}
          onResetPercentage={onResetPercentage}
        />
        <div className="support-split-settings">
          <CheckboxField
            label="Keep payouts equal"
            checked={keepEqual}
            onChange={event => onToggleKeepEqual(event.target.checked)}
            hint="Existing and future manual payouts match within this role."
          />
          <CheckboxField
            label="Divide by hours"
            checked={divideByHours}
            onChange={event => onToggleHours(event.target.checked)}
            hint={divideByHours ? 'Weighted by eligible hours entered below.' : 'Calculated split is equal.'}
          />
        </div>
      </div>

      <div className="support-employee-list">
        {role === 'runner' && <small className="staff-rate-note">Employee % includes the signature-item payout; role % excludes it.</small>}
        {employees.map(employee => {
          const calculated = calculatedById.get(employee.id);
          return (
            <div className="staff-row" key={employee.id}>
              <Form className="entry-form-grid staff-fields" aria-label={`Payout details for ${employee.name || ADD_ROLE_LABELS[role]}`}>
                <Field
                  label="Name"
                  value={employee.name}
                  onChange={event => onEdit(employee.id, { name: event.target.value })}
                />
                <MoneyField
                  label="Total ($)"
                  value={employee.override}
                  placeholder={calculated ? (calculated.suggestedCents / 100).toFixed(2) : '0.00'}
                  hint="Blank = calculated"
                  onValueChange={value => onEdit(employee.id, { override: value })}
                />
                <Field
                  label="% of sales"
                  value={employeePayoutRate(calculated?.actualCents ?? 0, baseCents)}
                  readOnly
                  aria-live="polite"
                />
                {(role === 'bartender' || role === 'host') && (
                  <Field
                    label="Outlet"
                    value={employee.outlet}
                    placeholder={role === 'bartender' ? 'Ship Tavern / Churchill' : 'Tea Service'}
                    onChange={event => onEdit(employee.id, { outlet: event.target.value })}
                  />
                )}
                {divideByHours && (
                  <Field
                    label="Eligible hours"
                    value={employee.eligibleHours}
                    inputMode="decimal"
                    placeholder="0.00"
                    onChange={event => onEdit(employee.id, { eligibleHours: event.target.value })}
                  />
                )}
                <Button
                  className="staff-remove"
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove ${employee.name || ADD_ROLE_LABELS[role]}`}
                  onClick={() => onRemove(employee.id)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </Form>
            </div>
          );
        })}
      </div>

      <Button variant="outline" size="sm" className="support-add-button" onClick={onAdd}>
        <Plus size={16} aria-hidden="true" /> Add {ADD_ROLE_LABELS[role]}
      </Button>
    </section>
  );
};
