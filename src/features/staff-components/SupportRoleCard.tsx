import type { ReactNode } from 'react';
import { Trash2, UsersRound, Martini, ConciergeBell } from 'lucide-react';
import { LocationErrors } from '@/components/ui/validation';
import { supportFieldId } from '@/lib/validation-targets';
import { entryId } from '@/components/ui/entry-focus';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { Field } from '@/components/ui/field';
import { EditableWorkspaceGrid, type EditableGridColumn } from '@/components/ui/workspace-grid';
import { OutletField } from '@/components/ui/outlet-field';
import { ADD_ROLE_LABELS } from '@/config/ui';
import { roleName } from '@/lib/defaults';
import { hourUnits, usd } from '@/lib/money';
import type { SupportPayoutMode } from '@/lib/support-payout-edits';
import { SupportPayoutField, SupportPayoutModeControl, SupportPoolSummary } from './SupportPayoutField';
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
  role, payoutMode, onPayoutModeChange, canRedistribute, reserveCents, onPayoutCommit, footerNavigation, employees, calculatedEmployees, actualCents, effectivePercentage, percentage,
  defaultPercentage, baseCents, baseLabel, hasOverride, bartenderOptions,
  onPercentageChange, onApplyPercentage, onResetPercentage, divideByHours, onToggleHours, keepEqual, onToggleKeepEqual,
  onEdit, onRemove, addControl,
}: SupportRoleCardProps) => {
  const RoleIcon = role === 'bartender' ? Martini : role === 'host' ? ConciergeBell : UsersRound;
  const calculatedById = new Map(calculatedEmployees.map(employee => [employee.id, employee]));

  const invalidHours = (value: string) => {
    try { hourUnits(value, 'Hours'); return false; } catch { return true; }
  };
  const columns: EditableGridColumn<SupportEmployee>[] = [
    { key:'name', label:'Name', width:'minmax(0,1fr)', render:(employee,index)=>
      <Field id={entryId('support',employee.id)} label={`Name for ${employee.name || ADD_ROLE_LABELS[role]}`}
        value={employee.name} placeholder={role === 'bartender' ? `Bar ${index+1}` : undefined}
        onChange={event=>onEdit(employee.id,{name:event.target.value})} /> },
    ...(divideByHours ? [{
      key:'hours', label:'Hours', width:'minmax(3rem,.48fr)', align:'end' as const,
      render:(employee:SupportEmployee)=><Field id={supportFieldId(employee.id,'hours')}
        label={`Eligible hours for ${employee.name || ADD_ROLE_LABELS[role]}`} value={employee.eligibleHours}
        aria-invalid={invalidHours(employee.eligibleHours)}
        hint={invalidHours(employee.eligibleHours) ? 'Enter hours from 0 to 24 (up to 2 decimals).' : undefined}
        inputMode="decimal" placeholder="0" onChange={event=>onEdit(employee.id,{eligibleHours:event.target.value})} />
    }] : []),
    { key:'payout', label:'Payout', width:'minmax(5.9rem,.95fr)', align:'end', render:employee=>
      <SupportPayoutField id={supportFieldId(employee.id,'payout')}
        label={`Total payout for ${employee.name || ADD_ROLE_LABELS[role]}`} amountCents={calculatedById.get(employee.id)?.actualCents ?? 0}
        onCommit={value=>onPayoutCommit(employee.id,value)} /> },
    { key:'remove', label:'', width:'44px', align:'center', render:employee=>
      <Button className="editable-grid-remove" variant="ghost" size="sm" aria-label={`Remove ${employee.name || ADD_ROLE_LABELS[role]}`}
        onClick={()=>onRemove(employee.id)}><Trash2 size={16} aria-hidden="true" /></Button> },
  ];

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
        equalPay={keepEqual} canRedistribute={canRedistribute} reserveCents={reserveCents} />}
      <EditableWorkspaceGrid items={employees} columns={columns} label={`${roleName[role]} payouts`}
        rowLabel={employee=>`Payout details for ${employee.name || ADD_ROLE_LABELS[role]}`}
        renderDetails={bartenderOptions ? employee=><div className="editable-grid-detail">
          <OutletField name={employee.name} value={employee.outlet} outlets={bartenderOptions.outlets}
            onValueChange={name=>bartenderOptions.onSelectOutlet(employee.id,name)}
            onAddOutlet={name=>bartenderOptions.onAddOutlet(employee.id,name)} />
        </div> : undefined} />

      {addControl}
      {footerNavigation}
    </section>
  );
};
