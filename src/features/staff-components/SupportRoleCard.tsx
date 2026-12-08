import type { ReactNode } from 'react';
import { Trash2, UsersRound, Martini, ConciergeBell } from 'lucide-react';
import { LocationErrors } from '@/components/ui/validation';
import { supportFieldId } from '@/lib/validation-targets';
import { entryId } from '@/components/ui/entry-focus';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { OutletField } from '@/components/ui/outlet-field';
import { ADD_ROLE_LABELS } from '@/config/ui';
import { roleName } from '@/lib/defaults';
import { hourUnits, usd } from '@/lib/money';
import type { SupportPayoutMode } from '@/lib/support-payout-edits';
import { SupportPayoutField, SupportPayoutModeControl } from './SupportPayoutField';
import { SupportRateEditor } from './SupportRateEditor';

interface SupportRoleCardProps {
  role: Role;
  payoutMode: SupportPayoutMode;
  onPayoutModeChange: (mode: SupportPayoutMode) => void;
  canRedistribute: boolean;
  reserveCents: number;
  onPayoutCommit: (id: string, value: string) => void;
  footerNavigation?: ReactNode;
  employees: SupportEmployee[];
  calculatedEmployees: CalculatedEmployee[];
  actualCents: number;
  effectivePercentage: string;
  percentage: string;
  defaultPercentage: string;
  baseCents: number;
  baseLabel: string;
  fixedTipout?: { label: string; cents: number };
  hasOverride: boolean;
  bartenderOptions?: { outlets: string[]; onSelectOutlet: (id: string, name: string) => void; onAddOutlet: (id: string, name: string) => void };
  runnerOptions?: {
    teaByHours: boolean;
    equalDisabled: boolean;
    onToggleTeaHours: (enabled: boolean) => void;
    onToggleTeaOnly: (id: string, enabled: boolean) => void;
  };
  onPercentageChange: (percentage: string) => void;
  onApplyPercentage: (percentage: string) => void;
  onResetPercentage: () => void;
  divideByHours: boolean;
  onToggleHours: (enabled: boolean) => void;
  keepEqual: boolean;
  onToggleKeepEqual: (enabled: boolean) => void;
  onEdit: (id: string, changes: Partial<SupportEmployee>) => void;
  onRemove: (id: string) => void;
  addControl: ReactNode;
}

/** One flat rate/recipient workspace; settings share SupportRateEditor. */
export const SupportRoleCard = ({
  role, payoutMode, onPayoutModeChange, canRedistribute, reserveCents, onPayoutCommit, footerNavigation, employees, calculatedEmployees, actualCents, effectivePercentage, percentage,
  defaultPercentage, baseCents, baseLabel, fixedTipout, hasOverride, runnerOptions, bartenderOptions,
  onPercentageChange, onApplyPercentage, onResetPercentage, divideByHours, onToggleHours, keepEqual, onToggleKeepEqual,
  onEdit, onRemove, addControl,
}: SupportRoleCardProps) => {
  const RoleIcon = role === 'bartender' ? Martini : role === 'host' ? ConciergeBell : UsersRound;
  const calculatedById = new Map(calculatedEmployees.map(employee => [employee.id, employee]));

  const requiresHours = (employee: SupportEmployee) => runnerOptions
    ? runnerOptions.teaByHours || (divideByHours && !employee.runnerTeaOnly)
    : divideByHours;
  const missingRunnerHours = !!runnerOptions && employees.some(employee => requiresHours(employee) && !employee.eligibleHours.trim());
  const invalidHours = (value: string) => {
    try { hourUnits(value, 'Hours'); return false; } catch { return true; }
  };

  return (
    <section className="support-role-card" aria-labelledby={`support-title-${role}`}>
      <div className="support-live-header">
      <div className="support-card-heading">
        <h2 className="support-title" id={`support-title-${role}`} tabIndex={-1}><RoleIcon className="theme-section-icon" aria-hidden="true" />{roleName[role]}</h2>
        <div className="support-sales-base">
          <span>{baseLabel}</span>
          <strong>{usd(baseCents)}</strong>
        </div>
      </div>
      <div className="support-payout-footer" aria-live="polite" aria-atomic="true">
        <span>Total tip pool</span>
        <div className="support-footer-rate">
          <strong>{usd(actualCents + reserveCents)}</strong>
          <small>{effectivePercentage === '—' ? 'Effective rate unavailable' : `Effective: ${effectivePercentage} ${fixedTipout ? 'of food sales' : 'of sales'}`}</small>
        </div>
      </div>
      </div>
      <LocationErrors id={`support-title-${role}`} />
      {fixedTipout && (
        <div className="support-fixed-tipout">
          <span>{fixedTipout.label}</span>
          <strong>{usd(fixedTipout.cents)}</strong>
        </div>
      )}

      <div className={runnerOptions ? "support-role-controls runner-controls" : "support-role-controls"}>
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
            label="Equal pay"
            checked={keepEqual && !runnerOptions?.equalDisabled}
            disabled={runnerOptions?.equalDisabled}
            onChange={event => onToggleKeepEqual(event.target.checked)}
          />
          <CheckboxField
            label={runnerOptions ? "Food by hours" : "By hours"}
            checked={divideByHours}
            onChange={event => onToggleHours(event.target.checked)}
          />
          {runnerOptions && (
            <CheckboxField
              label="Tea by hours"
              checked={runnerOptions.teaByHours}
              onChange={event => runnerOptions.onToggleTeaHours(event.target.checked)}
            />
          )}
        </div>
        {runnerOptions?.equalDisabled && <small className="runner-control-note">Equal pay unavailable with tea-only runners.</small>}
        {missingRunnerHours && <p className="runner-hours-note" role="status">Enter all eligible hours to finish the split.</p>}
      </div>

      {employees.length > 0 && <SupportPayoutModeControl mode={payoutMode} onChange={onPayoutModeChange}
        equalPay={keepEqual} canRedistribute={canRedistribute} reserveCents={reserveCents} />}
      <div className={runnerOptions ? "support-employee-list runner-grid" : bartenderOptions ? `support-employee-list bartender-grid${divideByHours ? " bartender-grid--hours" : ""}` : "support-employee-list"}>
        <div className="staff-grid-heading" aria-hidden="true">
          <span>Name</span>{bartenderOptions && <span>Outlet</span>}<span>Payout</span>{runnerOptions && <span className="runner-tea-heading">Tea only</span>}{bartenderOptions && divideByHours && <span>Hours</span>}
        </div>
        {employees.map((employee, index) => {
          const calculated = calculatedById.get(employee.id);
          return (
            <div className="staff-row" key={employee.id}>
              <Form className="entry-form-grid staff-fields" aria-label={`Payout details for ${employee.name || ADD_ROLE_LABELS[role]}`}>
                <div className="staff-name-cell">
                  <Field
                    id={entryId('support', employee.id)}
                    className="staff-main-field"
                    label={`Name for ${employee.name || ADD_ROLE_LABELS[role]}`}
                    value={employee.name}
                    placeholder={role === 'bartender' ? `Bartender ${index + 1}` : undefined}
                    onChange={event => onEdit(employee.id, { name: event.target.value })}
                  />
                  <Button
                    className="staff-remove"
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove ${employee.name || ADD_ROLE_LABELS[role]}`}
                    onClick={() => onRemove(employee.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </Button>
                </div>
                {bartenderOptions && (
                  <OutletField className="staff-main-field bartender-outlet"
                    name={employee.name} value={employee.outlet} outlets={bartenderOptions.outlets}
                    onValueChange={name => bartenderOptions.onSelectOutlet(employee.id, name)}
                    onAddOutlet={name => bartenderOptions.onAddOutlet(employee.id, name)} />
                )}
                <SupportPayoutField
                  id={supportFieldId(employee.id,'payout')}
                  className="staff-main-field"
                  label={`Total payout for ${employee.name || ADD_ROLE_LABELS[role]}`}
                  amountCents={calculated?.actualCents ?? 0}
                  onCommit={value => onPayoutCommit(employee.id, value)}
                />
                {runnerOptions && (
                  <div className="runner-eligibility">
                    <CheckboxField
                      label="Tea only"
                      aria-label={`Tea only for ${employee.name || 'runner'}`}
                      checked={employee.runnerTeaOnly ?? false}
                      onChange={event => runnerOptions.onToggleTeaOnly(employee.id, event.target.checked)}
                    />
                  </div>
                )}
                {requiresHours(employee) && (
                  <Field
                    id={supportFieldId(employee.id,'hours')}
                    className={runnerOptions ? "runner-hours-field" : bartenderOptions ? "staff-main-field bartender-hours" : undefined}
                    label={runnerOptions ? "Hours" : bartenderOptions ? `Hours for ${employee.name || "bartender"}` : "Eligible hours"}
                    value={employee.eligibleHours}
                    aria-invalid={invalidHours(employee.eligibleHours) || (!!runnerOptions && !employee.eligibleHours.trim())}
                    hint={invalidHours(employee.eligibleHours) ? 'Enter hours from 0 to 24 (up to 2 decimals).' : undefined}
                    inputMode="decimal"
                    placeholder="0.00"
                    onChange={event => onEdit(employee.id, { eligibleHours: event.target.value })}
                  />
                )}
              </Form>
            </div>
          );
        })}
      </div>

      {addControl}
      {footerNavigation}
    </section>
  );
};
