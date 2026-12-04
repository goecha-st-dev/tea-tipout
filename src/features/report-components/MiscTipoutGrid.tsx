import { confirmAction } from '@/lib/confirmation';
import { miscFieldId } from '@/lib/validation-targets';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { addAndFocus, entryId } from '@/components/ui/entry-focus';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { Choice, Field, MoneyField } from '@/components/ui/field';
import { newId, newMiscTipout } from '@/lib/defaults';
import { miscShares, matchingMisc, miscSuggestions, editMiscTipout, joinMiscSplit, leaveMiscSplit, removeMiscTipout } from '@/lib/misc-tipouts';
import { duplicateDisplayNames } from '@/lib/employee-names';
import { usd } from '@/lib/money';
import './misc-tipout-grid.css';

export const MiscTipoutGrid = ({ state, onChange, salesCents }: {
  state: ServiceState; onChange: Dispatch<SetStateAction<ServiceState>>; salesCents: number;
}) => {
  const [splitTargets, setSplitTargets] = useState<Record<string, string>>({});
  const labels = duplicateDisplayNames(state);
  const items = state.miscTipouts ?? [];
  const shares = miscShares(items, salesCents, state.supportRoundingVersion === 1);
  const edit = (id: string, change: Partial<MiscTipout>) => onChange(current => ({
    ...current, miscTipouts: editMiscTipout(current.miscTipouts ?? [], id, change),
  }));
  return <div className="misc-tipout-grid">
    {items.map(item => {
      const share = shares.get(item.id);
      const total = !share || share.error ? '—' : usd(share.cents);
      const matches = items.filter(other => matchingMisc(item, other));
      const target = matches.find(other => other.id === splitTargets[item.id]) ?? matches[0];
      const grouped = !!item.splitGroupId;
      const roleSuggestions = miscSuggestions(items, item, 'roleLabel');
      const descriptionSuggestions = miscSuggestions(items, item, 'description');
      return <div className="misc-tipout-row" key={item.id}>
        <div className="misc-tipout-identity">
          <Field id={entryId('misc', item.id)} label="Recipient name" value={item.name} onChange={event => edit(item.id, { name: event.target.value })} />
          <Choice label="Calculation" value={item.mode} onChange={event => edit(item.id, { mode: event.target.value as MiscTipoutMode })}>
            <option value="fixed">Fixed amount</option><option value="percentage">% of net sales</option><option value="quantity">Qty × amount</option>
          </Choice>
          <Button variant="ghost" size="sm" aria-label="Remove miscellaneous recipient" onClick={async () => {
            if (await confirmAction(grouped ? 'Remove this recipient? The shared payout will be divided among the remaining recipients.' : 'Remove this miscellaneous payout?')) onChange(current => ({ ...current, miscTipouts: removeMiscTipout(current.miscTipouts ?? [], item.id) }));
          }}><Trash2 size={16} aria-hidden="true" /></Button>
        </div>
        {labels.has(item.id) && <small className="roster-duplicate">{labels.get(item.id)} · Possible duplicate</small>}
        <Field label="Role (optional)" placeholder="e.g. Setup" maxLength={80} value={item.roleLabel ?? ''}
          onChange={event => edit(item.id, { roleLabel: event.target.value })} />
        {roleSuggestions.length > 0 && <div className="misc-suggestions" aria-label="Existing roles">{roleSuggestions.map(value =>
          <Button key={value} size="sm" variant="outline" onClick={() => edit(item.id, { roleLabel: value })}>{value}</Button>)}</div>}
        <Field className="misc-tipout-description" label="Description (optional)" placeholder="e.g. Extra setup assistance" maxLength={200}
          value={item.description ?? ''} onChange={event => edit(item.id, { description: event.target.value })} />
        {descriptionSuggestions.length > 0 && <div className="misc-suggestions" aria-label="Existing descriptions">{descriptionSuggestions.map(value =>
          <Button key={value} size="sm" variant="outline" onClick={() => edit(item.id, { description: value })}>{value}</Button>)}</div>}
        {(matches.length > 0 || grouped) && <div className="misc-match-note">
          {!grouped && matches.length > 1 && <Choice label="Matching recipient" value={target?.id ?? ''} onChange={event => setSplitTargets(current => ({ ...current, [item.id]: event.target.value }))}>
            {matches.map(other => <option key={other.id} value={other.id}>{other.name || 'Unnamed recipient'}{other.roleLabel ? ' · ' + other.roleLabel : ''}</option>)}
          </Choice>}
          <CheckboxField label="Split matching payouts" checked={grouped} onChange={async event => {
            if (event.target.checked) {
              if (!target) return;
              const otherShare = shares.get(target.id);
              const pool = otherShare && !otherShare.error ? usd(otherShare.poolCents) : 'the existing amount';
              if (!await confirmAction(`Share ${target.name || 'this recipient'}'s ${pool} payout equally? This replaces this entry's own calculation with one shared pool.`)) return;
              const groupId = newId();
              onChange(current => ({ ...current, miscTipouts: joinMiscSplit(current.miscTipouts ?? [], item.id, target.id, groupId) }));
            } else {
              if (!await confirmAction('Stop sharing this payout? Enter an independent amount afterward. The original pool stays with the remaining recipients.')) return;
              onChange(current => ({ ...current, miscTipouts: leaveMiscSplit(current.miscTipouts ?? [], item.id) }));
            }
          }} />
          <small>{grouped
            ? share?.error ? 'Review shared calculation.' : `${usd(share!.poolCents)} total · ${share!.count} recipients. Calculation edits apply to the group.`
            : `Off: individual payout. On: share one pool with ${target?.name || 'the matching recipient'}.`}</small>
        </div>}
        <div className="misc-tipout-values">
          {item.mode === 'fixed' && <MoneyField id={miscFieldId(item.id,'amount')} label={grouped ? "Shared total amount" : "Amount"} value={item.amount} onValueChange={amount => edit(item.id, { amount })} />}
          {item.mode === 'percentage' && <Field id={miscFieldId(item.id,'percentage')} label={grouped ? "Shared tipout % of net sales" : "Tipout % of net sales"} inputMode="decimal" value={item.percentage} onChange={event => edit(item.id, { percentage: event.target.value })} />}
          {item.mode === 'quantity' && <><Field id={miscFieldId(item.id,'quantity')} label={grouped ? "Shared quantity" : "Quantity"} inputMode="numeric" value={item.quantity} onChange={event => edit(item.id, { quantity: event.target.value })} /><MoneyField id={miscFieldId(item.id,'unitAmount')} label="Amount per item" value={item.unitAmount} onValueChange={unitAmount => edit(item.id, { unitAmount })} /></>}
          <div className="misc-tipout-total"><small>{grouped ? 'Individual share' : 'Payout'}</small><strong>{total}</strong></div>
        </div>
      </div>;
    })}
    <Button variant="outline" size="sm" disabled={(state.miscTipouts?.length ?? 0) >= 50} onClick={() => {
      const item = newMiscTipout();
      addAndFocus(() => onChange(current => ({ ...current, miscTipouts: [...(current.miscTipouts ?? []), item] })), entryId('misc', item.id));
    }}><Plus size={16} aria-hidden="true" /> Add misc</Button>
  </div>;
};
