import { toast } from 'sonner';
import { Choice } from './field';
import { canonicalOutlet, outletKey, validOutletName } from '@/lib/outlets';

interface OutletFieldProps {
  name: string;
  value: string;
  outlets: readonly string[];
  onValueChange: (value: string) => void;
  onAddOutlet: (name: string) => void;
  className?: string;
  compact?: boolean;
}

/** Shared outlet selector for daily attendance and support payouts.
 * Prefix option values to keep the add action distinct from any user-entered name. */
export const OutletField = ({ name, value, outlets, onValueChange, onAddOutlet, className, compact = false }: OutletFieldProps) => {
  const selected = canonicalOutlet(value);
  // Display aliases never change the canonical option value or stored outlet.
  const displayName = (outlet: string) => compact && outlet === 'Ship Tavern' ? 'Tavern' : outlet;
  const optionValue = (outlet: string) => 'outlet:' + outlet;
  return (
    <Choice className={className} label="Outlet" aria-label={`Outlet for ${name || 'bartender'}`}
      value={selected ? optionValue(selected) : ''} onChange={event => {
        const choice = event.target.value;
        if (choice !== 'add:') {
          onValueChange(choice ? choice.slice('outlet:'.length) : '');
          return;
        }
        const entered = window.prompt('New outlet name (e.g. Banquet Bar or Lobby Bar)');
        if (entered === null || !entered.trim()) return;
        if (!validOutletName(entered)) {
          toast.error('Enter an outlet name of up to 80 characters, on one line.');
          return;
        }
        const existing = outlets.find(outlet => outletKey(outlet) === outletKey(entered));
        if (existing) { onValueChange(existing); return; }
        if (outlets.length >= 100) {
          toast.error('The outlet list is full. Remove an unused outlet in Settings first.');
          return;
        }
        onAddOutlet(canonicalOutlet(entered));
      }}>
      <option value="">{compact ? 'Outlet' : 'Select outlet'}</option>
      {selected && !outlets.includes(selected) && <option value={optionValue(selected)}>{selected} (archived)</option>}
      {outlets.map(outlet => <option key={outlet} value={optionValue(outlet)}>{displayName(outlet)}</option>)}
      <option value="add:">+ Add new outlet</option>
    </Choice>
  );
};
