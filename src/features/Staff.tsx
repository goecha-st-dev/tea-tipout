import { UsersRound, Wallet } from 'lucide-react';
import { confirmAction } from '@/lib/confirmation';
import { flushSync } from 'react-dom';
import { CategoryNavigation, CategoryTabs } from '@/components/ui/category-navigation';
import { useValidationJump } from '@/components/ui/validation';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { WorkspaceGrid, WorkspaceGridItem } from '@/components/ui/workspace-grid';
import { ROLE_ORDER, roleName } from '@/lib/defaults';
import { usd } from '@/lib/money';
import { addAndSelectOutlet, outletCatalog, selectOutlet } from '@/lib/outlets';
import { effectiveSupportRate } from '@/lib/analytics';
import { standardSupportRate } from '@/lib/support-rates';
import { withoutSupportRate, updateSupportEmployee, withKeepEqual, withSplitByHours, applySupportRates } from '@/lib/service-updates';
import { toast } from 'sonner';
import { editSupportPayout, rolePayoutPool, currentSupportRate, type SupportPayoutMode } from '@/lib/support-payout-edits';
import { roleAbsent, removeRosterSupport } from '@/lib/attendance';
import { MiscTipoutGrid } from './report-components/MiscTipoutGrid';
import { EmployeeAddControl } from './InlineEmployeePicker';
import { RunnerPoolCard } from './staff-components/RunnerPoolCard';
import { SupportRoleCard } from './staff-components/SupportRoleCard';
import { SupportCashModeControl } from './staff-components/SupportPayoutField';
import { supportCashAdjustment, supportCashMode, withSupportCashMode } from '@/lib/support-cash-mode';
import './staff-components/staff-components.css';

interface StaffProps {
  state: ServiceState;
  onChange: Dispatch<SetStateAction<ServiceState>>;
  result: Settlement;
  validationRequest?: ValidationLocation | null;
}

const SHORT_ROLE: Record<PayoutRole, string> = {
  misc: 'Misc',
  busser: 'Bussers',
  runner: 'Runners',
  bartender: 'Bar',
  host: 'Hosts',
};

export const Staff = ({ state, onChange, result, validationRequest }: StaffProps) => {
  const [selectedRole, setSelectedRole] = useState<PayoutRole>(() =>
    ROLE_ORDER.find(role => state.support.some(person => person.role === role)) ?? (state.miscTipouts?.length ? 'misc' : 'busser')
  );
  useValidationJump(validationRequest,'staff',location => { if (location.role) setSelectedRole(location.role); });
  const [rateDrafts, setRateDrafts] = useState<Partial<Record<Role, string>>>({});
  const edit = (id: string, changes: Partial<SupportEmployee>) => {
    onChange(current => updateSupportEmployee(current, id, changes));
  };

  const [payoutModes, setPayoutModes] = useState<Partial<Record<Role, SupportPayoutMode>>>({});
  const rolePool = (role: Role) => rolePayoutPool(state, result, role);
  const canRedistribute = (role: Role) => state.support.filter(person => person.role === role &&
    (role !== 'runner' || (person.runnerTeaEligible ?? true) || (person.runnerFoodEligible ?? !person.runnerTeaOnly))).length > 1;
  const payoutMode = (role: Role): SupportPayoutMode =>
    state.supportKeepEqual?.[role] || !canRedistribute(role) ? 'change-total' : payoutModes[role] ?? 'fixed-pool';
  const payoutProps = (role: Role) => ({
    payoutMode: payoutMode(role),
    onPayoutModeChange: (mode: SupportPayoutMode) => setPayoutModes(current => ({...current, [role]: mode})),
    canRedistribute: canRedistribute(role),
    reserveCents: rolePool(role).reserveCents,
    realRoundingRecipients: state.supportRoundingVersion === 2,
    wholeDollars: supportCashMode(state) === 'whole',
    onPayoutCommit: (id: string, value: string) => {
      try {
        const next = editSupportPayout(state, result, id, value, payoutMode(role));
        if (next !== state) { onChange(next); clearRateDraft(role); }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Unable to adjust payout.');
      }
    },
  });

  const outlets = outletCatalog(state);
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

  const miscCount = state.miscTipouts?.length ?? 0;
  const categories: readonly PayoutRole[] = miscCount > 0 ? [...ROLE_ORDER, 'misc'] : ROLE_ORDER;
  const activeRole = selectedRole === 'misc' && !miscCount
    ? ROLE_ORDER.find(role => state.support.some(person => person.role === role)) ?? 'busser'
    : selectedRole;
  const navigateCategory = (role: PayoutRole) => {
    flushSync(() => setSelectedRole(role));
    const heading = document.getElementById(`support-title-${role}`);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start', behavior: 'auto' });
  };
  const categoryNavigation = (role: PayoutRole) => <CategoryNavigation categories={categories} active={role} labels={SHORT_ROLE} onSelect={navigateCategory} />;
  const miscTotal = result.employees.filter(person => person.role === 'misc').reduce((sum, person) => sum + person.actualCents, 0);

  const effectiveByRole = Object.fromEntries(ROLE_ORDER.map(role => [
    role, roleAbsent(state, role) ? 'Not working' : effectiveSupportRate(role, rolePool(role).poolCents, baseByRole[role].cents, result.totals.runnerTeaQty),
  ])) as Record<Role, string>;

  const liveRateValue = (role: Role) => {
    const rate = currentSupportRate(state, result, role);
    return /^\d+(?:\.\d+)?%$/.test(rate) ? rate.slice(0, -1) : '';
  };
  const clearRateDraft = (role: Role) => setRateDrafts(current => {
    const next = { ...current };
    delete next[role];
    return next;
  });

  return (
    <div className="support-workspace">
      <h2 className="support-workspace-heading"><UsersRound className="theme-section-icon" aria-hidden="true" />Support tipout</h2>
      <SupportCashModeControl mode={supportCashMode(state)} adjustmentCents={supportCashAdjustment(result)}
        onChange={mode => { onChange(current => withSupportCashMode(current, mode)); setRateDrafts({}); }} />
      <CategoryTabs categories={categories} active={activeRole} onSelect={role => { setSelectedRole(role); window.requestAnimationFrame(() => { if (window.matchMedia('(max-width: 760px)').matches) document.querySelector('.support-role-tabs')?.scrollIntoView({ block: 'start', behavior: 'instant' }); }); }}
        label="Support categories" hasMisc={miscCount > 0} panelId={role => `support-panel-${role}`}
        renderCategory={role => <>
          <span>{SHORT_ROLE[role]}</span>
          <strong>{usd(role === 'misc' ? miscTotal : rolePool(role).poolCents)}</strong>
          <small>{role === 'misc' ? `${miscCount} ${miscCount === 1 ? 'recipient' : 'recipients'}` : roleAbsent(state,role) ? 'Not working' : currentSupportRate(state, result, role)}</small>
        </>} />
      <WorkspaceGrid mobileSingle className="support-role-grid">
        {ROLE_ORDER.map(role => (
          <WorkspaceGridItem
            key={role}
            id={`support-panel-${role}`}
            className="support-role-item"
            mobileActive={activeRole === role}
            aria-label={roleName[role]}
          >
            {role === 'runner' ? <RunnerPoolCard state={state} result={result} onChange={onChange} {...payoutProps(role)}
              effectivePercentage={effectiveByRole[role]}
              percentage={rateDrafts[role] ?? liveRateValue(role)}
              hasOverride={rateDrafts[role] !== undefined || state.supportRateOverrides[role] !== undefined || state.support.some(person=>person.role===role&&person.override.trim()!=='')}
              onPercentageChange={percentage=>setRateDrafts(current=>({...current,[role]:percentage}))}
              onApplyPercentage={percentage=>{onChange(current=>applySupportRates(current,{[role]:percentage}));clearRateDraft(role);}}
              onResetPercentage={()=>{onChange(current=>withoutSupportRate(current,role));clearRateDraft(role);}}
              footerNavigation={categoryNavigation(role)}/>: <SupportRoleCard
              role={role}
              {...payoutProps(role)}
              footerNavigation={categoryNavigation(role)}
              employees={state.support.filter(person => person.role === role)}
              calculatedEmployees={result.employees}
              actualCents={actualByRole[role]}
              effectivePercentage={effectiveByRole[role]}
              percentage={rateDrafts[role] ?? liveRateValue(role)}
              defaultPercentage={standardSupportRate(role, busserCount)}
              baseCents={baseByRole[role].cents}
              baseLabel={baseByRole[role].label}
              hasOverride={rateDrafts[role] !== undefined || state.supportRateOverrides[role] !== undefined || state.support.some(person => person.role === role && person.override.trim() !== '')}
              onPercentageChange={percentage => setRateDrafts(current => ({ ...current, [role]: percentage }))}
              onApplyPercentage={percentage => {
                onChange(current => applySupportRates(current, { [role]: percentage }));
                clearRateDraft(role);
              }}
              onResetPercentage={() => {
                onChange(current => withoutSupportRate(current, role));
                clearRateDraft(role);
              }}
              bartenderOptions={role === 'bartender' ? {
                outlets,
                onSelectOutlet: (id, name) => onChange(current => selectOutlet(current, id, name)),
                onAddOutlet: (id, name) => onChange(current => addAndSelectOutlet(current, id, name)),
              } : undefined}
              divideByHours={state.supportSplitByHours[role]}
              onToggleHours={enabled => onChange(current => withSplitByHours(current, role, enabled))}
              keepEqual={state.supportKeepEqual?.[role] ?? false}
              onToggleKeepEqual={enabled => onChange(current => withKeepEqual(current, role, enabled))}
              onEdit={edit}
              onRemove={async id => {
                if (await confirmAction('Remove this employee and their current support entries? You can undo this change.', { title: 'Remove support employee?', confirmLabel: 'Remove employee' })) onChange(current => removeRosterSupport(current, id));
              }}
              addControl={<EmployeeAddControl state={state} role={role} onChange={onChange} />}
            />}
          </WorkspaceGridItem>
        ))}
        {miscCount > 0 && <WorkspaceGridItem id="support-panel-misc" className="support-role-item"
          mobileActive={activeRole === 'misc'} aria-label="Miscellaneous" expanded>
          <section className="support-role-card" aria-labelledby="support-title-misc">
            <div className="support-card-heading">
              <h2 className="support-title" id="support-title-misc" tabIndex={-1}><Wallet className="theme-section-icon" aria-hidden="true" />Miscellaneous</h2>
              <div className="support-sales-base"><span>Net sales</span><strong>{usd(result.totals.salesCents)}</strong></div>
            </div>
            <MiscTipoutGrid state={state} onChange={onChange} salesCents={result.totals.salesCents} />
            <div className="support-payout-footer" aria-live="polite" aria-atomic="true">
              <span>Total payout</span><strong>{usd(miscTotal)}</strong>
            </div>
            {categoryNavigation('misc')}
          </section>
        </WorkspaceGridItem>}
      </WorkspaceGrid>
    </div>
  );
};
