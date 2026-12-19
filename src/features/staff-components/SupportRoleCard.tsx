import type { ReactNode } from 'react';
import { UsersRound, Martini, ConciergeBell } from 'lucide-react';
import { LocationErrors } from '@/components/ui/validation';
import { supportFieldId } from '@/lib/validation-targets';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { Field } from '@/components/ui/field';
import { EditableWorkspaceGrid } from '@/components/ui/workspace-grid';
import { OutletField } from '@/components/ui/outlet-field';
import { ADD_ROLE_LABELS } from '@/config/ui';
import { roleName } from '@/lib/defaults';
import { hourUnits, usd } from '@/lib/money';
import type { SupportPayoutMode } from '@/lib/support-payout-edits';
import { supportEmployeeColumns, SupportPayoutModeControl, SupportPoolSummary } from './SupportPayoutField';
import { SupportRateEditor } from './SupportRateEditor';

interface SupportRoleCardProps {
  role: Role;
  payoutMode: SupportPayoutMode;
  onPayoutModeChange: (mode: SupportPayoutMode) => void;
  canRedistribute: boolean;
  reserveCents: number;
  realRoundingRecipients?: boolean;
  wholeDollars?: boolean;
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
  hasOverride: boolean;
  bartenderOptions?: { outlets: string[]; onSelectOutlet: (id: string, name: string) => void; onAddOutlet: (id: string, name: string) => void };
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
  role, payoutMode, onPayoutModeChange, canRedistribute, reserveCents, realRoundingRecipients, wholeDollars, onPayoutCommit, footerNavigation, employees, calculatedEmployees, actualCents, effectivePercentage, percentage,
  defaultPercentage, baseCents, baseLabel, hasOverride, bartenderOptions,
  onPercentageChange, onApplyPercentage, onResetPercentage, divideByHours, onToggleHours, keepEqual, onToggleKeepEqual,
  onEdit, onRemove, addControl,
}: SupportRoleCardProps) => {
  const RoleIcon = role === 'bartender' ? Martini : role === 'host' ? ConciergeBell : UsersRound;
  const calculatedById = new Map(calculatedEmployees.map(employee => [employee.id, employee]));

  const invalidHours = (value: string) => {
    try { hourUnits(value, 'Hours'); return false; } catch { return true; }
  };
  const renderHours = (employee: SupportEmployee) => <Field id={supportFieldId(employee.id,'hours')}
    label={bartenderOptions ? 'Hours' : `Eligible hours for ${employee.name || ADD_ROLE_LABELS[role]}`}
    aria-label={`Eligible hours for ${employee.name || ADD_ROLE_LABELS[role]}`} value={employee.eligibleHours}
    aria-invalid={invalidHours(employee.eligibleHours)}
    hint={invalidHours(employee.eligibleHours) ? 'Enter hours from 0 to 24 (up to 2 decimals).' : undefined}
    inputMode="decimal" placeholder="0" onChange={event=>onEdit(employee.id,{eligibleHours:event.target.value})} />;
  const columns = supportEmployeeColumns({
    fallback:ADD_ROLE_LABELS[role],
    amountFor:id=>calculatedById.get(id)?.actualCents ?? 0,
    onName:(id,name)=>onEdit(id,{name}),
    onPayout:onPayoutCommit,
    onRemove,
    extra:bartenderOptions ? [{
      key:'outlet', label:'Outlet', width:divideByHours ? 'minmax(5.5rem,6rem)' : 'minmax(0,1.2fr)',
      render:employee=><OutletField name={employee.name} value={employee.outlet} outlets={bartenderOptions.outlets} compact
        onValueChange={name=>bartenderOptions.onSelectOutlet(employee.id,name)}
        onAddOutlet={name=>bartenderOptions.onAddOutlet(employee.id,name)} />
    }] : [],
    afterPayout: divideByHours ? [{
      key:'hours', label:'Hours', width:'3.5rem', align:'end' as const,
      render:renderHours
    }] : [],
  });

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
      <SupportPoolSummary poolCents={actualCents+reserveCents} rate={effectivePercentage} rateLabel="Effective rate"/>
      </div>
      <LocationErrors id={`support-title-${role}`} />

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
            label="Equal pay"
            checked={keepEqual}
            onChange={event => onToggleKeepEqual(event.target.checked)}
          />
          <CheckboxField
            label="By hours"
            checked={divideByHours}
            onChange={event => onToggleHours(event.target.checked)}
          />
        </div>
      </div>

      {employees.length > 0 && <SupportPayoutModeControl mode={payoutMode} onChange={onPayoutModeChange}
        equalPay={keepEqual} canRedistribute={canRedistribute} reserveCents={reserveCents} realRoundingRecipients={realRoundingRecipients} wholeDollars={wholeDollars} />}
      <EditableWorkspaceGrid items={employees} columns={columns} label={`${roleName[role]} payouts`}
        rowLabel={employee=>`Payout details for ${employee.name || ADD_ROLE_LABELS[role]}`}
        layout={bartenderOptions && divideByHours ? 'compact-five' : undefined} />
      {bartenderOptions && employees.length > 0 && <div className="support-payout-footer bartender-payout-total" aria-live="polite">
        <span>Total payout</span><strong>{usd(actualCents)}</strong>
      </div>}

      {addControl}
      {footerNavigation}
    </section>
  );
};
