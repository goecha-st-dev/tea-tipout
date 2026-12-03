import { type Dispatch, type SetStateAction } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { addAndFocus, entryId } from '@/components/ui/entry-focus';
import { Button } from '@/components/ui/button';
import { Choice, Field } from '@/components/ui/field';
import { MoneySumField } from '@/components/ui/money-sum-field';
import { newMiscTipout } from '@/lib/defaults';
import { miscTipoutCents } from '@/lib/misc-tipouts';
import { duplicateDisplayNames } from '@/lib/employee-names';
import { usd } from '@/lib/money';
import './misc-tipout-grid.css';

export const MiscTipoutGrid = ({ state, onChange, salesCents }: {
  state: ServiceState; onChange: Dispatch<SetStateAction<ServiceState>>; salesCents: number;
}) => {
  const labels = duplicateDisplayNames(state);
  const edit = (id: string, change: Partial<MiscTipout>) => onChange(current => ({
    ...current, miscTipouts: (current.miscTipouts ?? []).map(item => item.id === id ? { ...item, ...change } : item),
  }));
  return <div className="misc-tipout-grid">
    {(state.miscTipouts ?? []).map(item => {
      let total: string;
      try { total = usd(miscTipoutCents(item, salesCents)); } catch { total = '—'; }
      return <div className="misc-tipout-row" key={item.id}>
        <div className="misc-tipout-identity">
          <Field id={entryId('misc', item.id)} label="Recipient name" value={item.name} onChange={event => edit(item.id, { name: event.target.value })} />
          <Choice label="Calculation" value={item.mode} onChange={event => edit(item.id, { mode: event.target.value as MiscTipoutMode })}>
            <option value="fixed">Fixed amount</option><option value="percentage">% of net sales</option><option value="quantity">Qty × amount</option>
          </Choice>
          <Button variant="ghost" size="sm" aria-label="Remove miscellaneous recipient" onClick={() => {
            if (window.confirm('Remove this miscellaneous payout?')) onChange(current => ({ ...current, miscTipouts: (current.miscTipouts ?? []).filter(row => row.id !== item.id) }));
          }}><Trash2 size={16} aria-hidden="true" /></Button>
        </div>
        {labels.has(item.id) && <small className="roster-duplicate">{labels.get(item.id)} · Possible duplicate</small>}
        <Field className="misc-tipout-description" label="Description (optional)" placeholder="e.g. Extra setup assistance" maxLength={200}
          value={item.description ?? ''} onChange={event => edit(item.id, { description: event.target.value })} />
        <div className="misc-tipout-values">
          {item.mode === 'fixed' && <MoneySumField label="Amount" value={item.amount} onValueChange={amount => edit(item.id, { amount })} />}
          {item.mode === 'percentage' && <Field label="Tipout % of net sales" inputMode="decimal" value={item.percentage} onChange={event => edit(item.id, { percentage: event.target.value })} />}
          {item.mode === 'quantity' && <><Field label="Quantity" inputMode="numeric" value={item.quantity} onChange={event => edit(item.id, { quantity: event.target.value })} /><MoneySumField label="Amount per item" value={item.unitAmount} onValueChange={unitAmount => edit(item.id, { unitAmount })} /></>}
          <div className="misc-tipout-total"><small>Payout</small><strong>{total}</strong></div>
        </div>
      </div>;
    })}
    <Button variant="outline" size="sm" disabled={(state.miscTipouts?.length ?? 0) >= 50} onClick={() => {
      const item = newMiscTipout();
      addAndFocus(() => onChange(current => ({ ...current, miscTipouts: [...(current.miscTipouts ?? []), item] })), entryId('misc', item.id));
    }}><Plus size={16} aria-hidden="true" /> Add misc</Button>
  </div>;
};
