import { useState, type Dispatch, type SetStateAction } from 'react';
import { ArrowLeft, Info, SlidersHorizontal, MapPin } from 'lucide-react';
import { addAndFocus } from '@/components/ui/entry-focus';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { addOutlet, outletCatalog, outletKey } from '@/lib/outlets';
import { ROLE_ORDER, roleName } from '@/lib/defaults';
import { activeSupportRate, standardSupportRate } from '@/lib/support-rates';
import { withSupportRate, withoutSupportRate } from '@/lib/service-updates';
import { SupportRateEditor } from './staff-components/SupportRateEditor';
import './settings.css';

interface SettingsProps {
  state: ServiceState;
  onChange: Dispatch<SetStateAction<ServiceState>>;
  onClose: () => void;
}

const RATE_DESCRIPTIONS: Record<Role, string> = {
  busser: 'Percentage of total net sales. The standard rate is the number of bussers plus 1%.',
  runner: 'Percentage of cocktail food sales, plus $0.30 per signature tea item.',
  bartender: 'Percentage of eligible liquor sales, after excluded cocktails.',
  host: 'Percentage of total net sales.',
};

/** Service-scoped configuration and accurate local-first application information. */
export const Settings = ({ state, onChange, onClose }: SettingsProps) => {
  const [newOutlet, setNewOutlet] = useState('');
  const outlets = outletCatalog(state);
  const canAddOutlet = !!newOutlet.trim() && newOutlet.trim().length <= 80 && outlets.length < 100 && !outlets.some(name => outletKey(name) === outletKey(newOutlet));
  const busserCount = state.support.filter(person => person.role === 'busser').length;

  const updateRate = (role: Role, value: string) => onChange(current => withSupportRate(current, role, value));
  const resetRate = (role: Role) => onChange(current => withoutSupportRate(current, role));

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

      <section className="settings-section" aria-labelledby="tipout-config-heading">
        <div className="settings-section-heading">
          <SlidersHorizontal size={19} aria-hidden="true" />
          <h3 id="tipout-config-heading">Tipout configuration</h3>
        </div>
        <p className="settings-intro">
          Adjust percentages for this service. Editing or resetting a rate returns that role to calculated payouts. Totals and final settlement recalculate immediately.
          These settings are saved with this service and included in backups. New Service restores the standard rates.
        </p>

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
                percentage={activeSupportRate(state, role)}
                defaultPercentage={standardSupportRate(role, busserCount)}
                hasOverride={state.supportRateOverrides[role] !== undefined}
                onPercentageChange={value => updateRate(role, value)}
                onResetPercentage={() => resetRate(role)}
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
        <p className="settings-intro">Select from these names in Support. Names stay fixed for consistent history and carry forward to new services.</p>
        <ul className="settings-outlet-list">
          {outlets.map(name => <li key={outletKey(name)}>{name}</li>)}
        </ul>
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
