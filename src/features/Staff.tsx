import { addAndFocus, entryId } from '@/components/ui/entry-focus';
import { Button } from '@/components/ui/button';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { WorkspaceGrid, WorkspaceGridItem } from '@/components/ui/workspace-grid';
import { ROLE_ORDER, newSupport, roleName } from '@/lib/defaults';
import { usd } from '@/lib/money';
import { outletCatalog, selectOutlet } from '@/lib/outlets';
import { effectiveSupportRate } from '@/lib/analytics';
import { standardSupportRate, SIGNATURE_RUNNER_CENTS, signatureRunnerTipoutCents } from '@/lib/support-rates';
import { withoutSupportRate, updateSupportEmployee, withKeepEqual, withSplitByHours, addSupportEmployee, displayedSupportRate, applySupportRates, isApplicableSupportRate, runnerTeaByHours, runnerHasDifferentEligibility, withRunnerTeaHours, withRunnerTeaOnly } from '@/lib/service-updates';
import { roleAbsent, removeRosterSupport } from '@/lib/attendance';
import { MiscTipoutGrid } from './report-components/MiscTipoutGrid';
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
  const [rateDrafts, setRateDrafts] = useState<Partial<Record<Role, string>>>({});
  const edit = (id: string, changes: Partial<SupportEmployee>) => {
    onChange(current => updateSupportEmployee(current, id, changes));
  };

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

  const effectiveByRole = Object.fromEntries(ROLE_ORDER.map(role => [
    role, roleAbsent(state, role) ? 'Not working' : effectiveSupportRate(role, actualByRole[role], baseByRole[role].cents, result.totals.signatureQty),
  ])) as Record<Role, string>;

  const clearRateDraft = (role: Role) => setRateDrafts(current => {
    const next = { ...current };
    delete next[role];
    return next;
  });

  const pendingRoles = ROLE_ORDER.filter(role => rateDrafts[role] !== undefined);
  const applyAll = () => {
    if (!pendingRoles.length || !pendingRoles.every(role => isApplicableSupportRate(rateDrafts[role]!))) return;
    onChange(current => applySupportRates(current, rateDrafts));
    setRateDrafts({});
  };

  return (
    <div className="support-workspace">
      <div className="support-apply-all">
        <strong>Support payouts</strong>
        <Button size="sm" disabled={!pendingRoles.length || !pendingRoles.every(role => isApplicableSupportRate(rateDrafts[role]!))}
          onClick={applyAll}>Apply all</Button>
      </div>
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
            <small>{effectiveByRole[role]}</small>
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
              actualCents={actualByRole[role]}
              effectivePercentage={effectiveByRole[role]}
              percentage={rateDrafts[role] ?? displayedSupportRate(state, role, state.supportRateOverrides[role] ?? standardSupportRate(role, busserCount), effectiveByRole[role])}
              defaultPercentage={standardSupportRate(role, busserCount)}
              baseCents={baseByRole[role].cents}
              baseLabel={baseByRole[role].label}
              fixedTipout={role === 'runner' && !roleAbsent(state, role) ? {
                label: `${result.totals.signatureQty} signature items × ${usd(SIGNATURE_RUNNER_CENTS)}`,
                cents: signatureRunnerTipoutCents(result.totals.signatureQty),
              } : undefined}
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
              } : undefined}
              runnerOptions={role === 'runner' ? {
                teaByHours: runnerTeaByHours(state),
                equalDisabled: runnerHasDifferentEligibility(state),
                onToggleTeaHours: enabled => onChange(current => withRunnerTeaHours(current, enabled)),
                onToggleTeaOnly: (id, enabled) => onChange(current => withRunnerTeaOnly(current, id, enabled)),
              } : undefined}
              divideByHours={state.supportSplitByHours[role]}
              onToggleHours={enabled => onChange(current => withSplitByHours(current, role, enabled))}
              keepEqual={state.supportKeepEqual?.[role] ?? false}
              onToggleKeepEqual={enabled => onChange(current => withKeepEqual(current, role, enabled))}
              onEdit={edit}
              onRemove={id => onChange(current => removeRosterSupport(current, id))}
              onAdd={() => {
                const employee = newSupport(role);
                addAndFocus(() => onChange(current => addSupportEmployee(current, employee)), entryId('support', employee.id));
              }}
            />
          </WorkspaceGridItem>
        ))}
      </WorkspaceGrid>
      {(state.miscTipouts?.length ?? 0) > 0 && <section className="support-role-card"><h3>Miscellaneous</h3><MiscTipoutGrid state={state} onChange={onChange} salesCents={result.totals.salesCents} /></section>}
    </div>
  );
};
