import { Choice } from './field';
import { canonicalOutlet } from '@/lib/outlets';

interface OutletFieldProps {
  name: string;
  value: string;
  outlets: readonly string[];
  onValueChange: (value: string) => void;
  className?: string;
}

/** Shared outlet selector for daily attendance and support payouts. */
export const OutletField = ({ name, value, outlets, onValueChange, className }: OutletFieldProps) => {
  const selected = canonicalOutlet(value);
  return (
    <Choice className={className} label={`Outlet for ${name || 'bartender'}`}
      value={selected} onChange={event => onValueChange(event.target.value)}>
      <option value="">Select outlet</option>
      {selected && !outlets.includes(selected) && <option value={selected}>{selected} (archived)</option>}
      {outlets.map(outlet => <option key={outlet} value={outlet}>{outlet}</option>)}
    </Choice>
  );
};
