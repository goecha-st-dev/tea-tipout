import { BUILD_INFO } from '@/config/build';
import { toast } from 'sonner';
import { confirmAction } from '@/lib/confirmation';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { ArrowLeft, Info, SlidersHorizontal, MapPin, Trash2 } from 'lucide-react';
import { addAndFocus } from '@/components/ui/entry-focus';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { addOutlet, outletCatalog, outletKey, removeOutlet, resetOutlets, DEFAULT_OUTLETS } from '@/lib/outlets';
import { ROLE_ORDER, roleName } from '@/lib/defaults';
import { activeSupportRate, standardSupportRate } from '@/lib/support-rates';
import { applySupportRates, isApplicableSupportRate, resetSupportRates } from '@/lib/service-updates';
import { SupportRateEditor } from './staff-components/SupportRateEditor';
import { EmployeeDirectory } from './EmployeeDirectory';
import './settings.css';

interface SettingsProps {
  state: ServiceState;
  onChange: Dispatch<SetStateAction<ServiceState>>;
  onClose: () => void;
}

const RATE_DESCRIPTIONS: Record<Role, string> = {
  busser: 'Percentage of total net sales. The standard rate is the number of bussers plus 1%.',
  runner: 'Percentage of cocktail food sales, plus 3% of $30 ($0.90) per eligible tea or caviar item.',
  bartender: 'Percentage of eligible liquor sales, after excluded cocktails.',
  host: 'Percentage of total net sales.',
};

/** Service-scoped configuration and accurate local-first application information. */
export const Settings = ({ state, onChange, onClose }: SettingsProps) => {
  const [newOutlet, setNewOutlet] = useState('');
  const [rateDrafts, setRateDrafts] = useState<Partial<Record<Role, string>>>({});
  const outlets = outletCatalog(state);
  const isDefaultCatalog = outlets.length === DEFAULT_OUTLETS.length && DEFAULT_OUTLETS.every((name, index) => name === outlets[index]);
  const canAddOutlet = !!newOutlet.trim() && newOutlet.trim().length <= 80 && outlets.length < 100 && !outlets.some(name => outletKey(name) === outletKey(newOutlet));
  const busserCount = state.support.filter(person => person.role === 'busser').length;

  const hasManual = (role: Role) => state.support.some(person => person.role === role && person.override.trim() !== '');
  const pendingRoles = ROLE_ORDER.filter(role => rateDrafts[role] !== undefined);
  const resettableRoles = ROLE_ORDER.filter(role =>
    rateDrafts[role] !== undefined || state.supportRateOverrides[role] !== undefined || hasManual(role));
  const canApplyAll = pendingRoles.length > 0 && pendingRoles.every(role => isApplicableSupportRate(rateDrafts[role]!));
  const clearDrafts = (roles: Role[]) => setRateDrafts(current => {
    const next = { ...current };
    for (const role of roles) delete next[role];
    return next;
  });
  const confirmManual = async (roles: Role[]) => {
    const affected = roles.filter(hasManual);
    return !affected.length || await confirmAction(
      `This replaces manually entered payouts for ${affected.map(role => roleName[role]).join(', ')} with calculated payouts. Continue?`
    );
  };
  const applyRates = async (rates: Partial<Record<Role, string>>) => {
    const roles = ROLE_ORDER.filter(role => rates[role] !== undefined);
    if (!roles.length || !roles.every(role => isApplicableSupportRate(rates[role]!)) || !await confirmManual(roles)) return;
    onChange(current => applySupportRates(current, rates));
    clearDrafts(roles);
    toast.info(roles.length === 1 ? `${roleName[roles[0]!]} rate applied.` : 'All pending rates applied.');
  };
  const resetRates = async (roles: Role[]) => {
    if (!roles.length || !await confirmManual(roles)) return;
    onChange(current => resetSupportRates(current, roles));
    clearDrafts(roles);
    toast.info(roles.length === 1 ? `${roleName[roles[0]!]} reset to default.` : 'All rates reset to defaults.');
  };

  return (
    <div className="settings-workspace">
      <div className="settings-heading">
        <div>
          <span className="eyebrow">Service preferences</span>
          <h2>Settings</h2>
        </div>
        <Button variant="outline" size="sm" onClick={onClose}>
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </Button>
      </div>

      <EmployeeDirectory state={state} onChange={onChange} mode="manage" />

      <section className="settings-section" aria-labelledby="tipout-config-heading">
        <div className="settings-section-heading">
          <SlidersHorizontal size={19} aria-hidden="true" />
          <h3 id="tipout-config-heading">Tipout configuration</h3>
        </div>
        <p className="settings-intro">
          Adjust the rates for this service, then tap Apply %. Reset restores the standard formula. Totals recalculate after applying or resetting.
          Rates are saved in this service and its JSON backup. New Service uses standard defaults.
        </p>

        <div className="settings-rate-toolbar">
          <Button size="sm" disabled={!canApplyAll} onClick={() => applyRates(rateDrafts)}>Apply all</Button>
          <Button size="sm" variant="outline" disabled={!resettableRoles.length} onClick={() => resetRates(resettableRoles)}>Reset all</Button>
        </div>
        <div className="settings-rate-grid">
          {ROLE_ORDER.map(role => (
            <div className="settings-rate-item" key={role}>
              <div className="settings-rate-description">
                <h4>{roleName[role]}</h4>
                <p>{RATE_DESCRIPTIONS[role]}</p>
              </div>
              <SupportRateEditor
                compact
                role={role}
                percentage={rateDrafts[role] ?? activeSupportRate(state, role)}
                defaultPercentage={standardSupportRate(role, busserCount)}
                hasOverride={resettableRoles.includes(role)}
                onPercentageChange={value => {
                  setRateDrafts(current => ({ ...current, [role]: value }));
                }}
                onApplyPercentage={value => applyRates({ [role]: value })}
                applyDisabled={rateDrafts[role] === undefined}
                onResetPercentage={() => resetRates([role])}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="settings-section" aria-labelledby="outlet-settings-heading">
        <div className="settings-section-heading">
          <MapPin size={19} aria-hidden="true" />
          <h3 id="outlet-settings-heading">Bartender outlets</h3>
        </div>
        <p className="settings-intro">Manage active outlet choices. Removing an outlet never changes an existing bartender record or saved settlement.</p>
        <ul className="settings-outlet-list">
          {outlets.map(name => <li key={outletKey(name)}>
            <span>{name}</span>
            <Button variant="ghost" size="sm" aria-label={`Delete ${name}`} onClick={async () => {
              if (await confirmAction(`Remove ${name} from active outlet choices? Existing records will keep their outlet.`)) {
                onChange(current => removeOutlet(current, name));
              }
            }}><Trash2 size={16} aria-hidden="true" /></Button>
          </li>)}
        </ul>
        {!outlets.length && <p className="settings-intro">No active outlets. Add one or restore defaults.</p>}
        <div className="settings-outlet-add">
          <Field id="new-outlet-name" label="New outlet" value={newOutlet} maxLength={80}
            onChange={event => setNewOutlet(event.target.value)} placeholder="Outlet name" />
          <Button size="sm" disabled={!canAddOutlet} onClick={() => {
            addAndFocus(() => {
              onChange(current => addOutlet(current, newOutlet));
              setNewOutlet('');
            }, 'new-outlet-name');
          }}>Add outlet</Button>
        </div>
        <div className="settings-outlet-reset">
          <Button variant="outline" size="sm" disabled={isDefaultCatalog} onClick={async () => {
            if (await confirmAction('Restore Ship Tavern and Churchill as the only active outlets? Existing employee and historical records will not change.')) {
              onChange(current => resetOutlets(current));
            }
          }}>Reset to defaults</Button>
        </div>
      </section>

      <section className="settings-section" aria-labelledby="tipout-about-heading">
        <div className="settings-section-heading">
          <Info size={19} aria-hidden="true" />
          <h3 id="tipout-about-heading">About Tipout Studio</h3>
        </div>
        <p>
          Tipout Studio helps tea service teams enter POS reports, calculate support payouts,
          and review server checkout instructions.
        </p>
        <div className="settings-about-details">
          <div>
            <h4>Build information</h4>
            <p>{BUILD_INFO.label} · {BUILD_INFO.shortLabel}</p>
            <p>Build ID: {BUILD_INFO.buildId}</p>
            <p style={{ overflowWrap: 'anywhere' }}>Revision: {BUILD_INFO.revision || 'Local build; Git revision unavailable'}</p>
            <p>Develop and Staging use separate storage keys. These paths share the same website origin with Production and are not a security boundary.</p>
          </div>
          <div>
            <h4>Local-first</h4>
            <p>Calculations run in your browser. Drafts and finalized service history are saved locally on this device, not synchronized across devices.</p>
          </div>
          <div>
            <h4>Backups & privacy</h4>
            <p>Use More to export or import a JSON backup. Browser data is not encrypted and can be cleared. Do not use a shared device for sensitive records.</p>
          </div>
          <div>
            <h4>Checkout</h4>
            <p>The settlement shows who pays each support employee and how server tips are balanced. Tipout Studio does not transfer money.</p>
          </div>
        </div>
      </section>
    </div>
  );
};
