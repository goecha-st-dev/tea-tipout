import { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { entryId } from '@/components/ui/entry-focus';
import { supportFieldId } from '@/lib/validation-targets';
import type { EditableGridColumn } from '@/components/ui/workspace-grid';
import { Field, MoneyField } from '@/components/ui/field';
import { inputDollars, usd } from '@/lib/money';
import type { SupportPayoutMode } from '@/lib/support-payout-edits';

/** Live pool and percentage from the same settlement result as the editor. */
export function SupportPoolSummary({poolCents,rate,rateLabel}: {poolCents:number;rate:string;rateLabel:string}) {
  return <div className="support-payout-footer" aria-live="polite" aria-atomic="true">
    <span>Total tip pool</span>
    <div className="support-footer-rate">
      <strong>{usd(poolCents)}</strong>
      <small>{rate === '—' ? 'Rate unavailable' : `${rateLabel}: ${rate}`}</small>
    </div>
  </div>;
}

interface ModeProps {
  mode: SupportPayoutMode;
  onChange: (mode: SupportPayoutMode) => void;
  equalPay?: boolean;
  canRedistribute: boolean;
  reserveCents: number;
  realRoundingRecipients?: boolean;
  wholeDollars?: boolean;
}

export function SupportPayoutModeControl({mode,onChange,equalPay,canRedistribute,reserveCents,realRoundingRecipients,wholeDollars}:ModeProps) {
  return <div className="support-payout-mode">
    <strong className="payout-mode-label">Payout adjustments</strong>
    <div className="support-payout-mode-options" role="group" aria-label="Payout adjustment mode">
      <button type="button" className={mode === 'fixed-pool' && !equalPay ? 'is-selected' : ''}
        aria-pressed={mode === 'fixed-pool' && !equalPay} disabled={equalPay || !canRedistribute}
        onClick={()=>onChange('fixed-pool')}>Keep pool</button>
      <button type="button" className={mode === 'change-total' || equalPay ? 'is-selected' : ''}
        aria-pressed={mode === 'change-total' || !!equalPay} onClick={()=>onChange('change-total')}>Change total</button>
    </div>
    <small className="payout-mode-explanation">{equalPay ? (realRoundingRecipients ? 'Equal pay: edits update every recipient. Indivisible cents stay with servers.' : 'Equal pay: edits update every recipient.')
      : mode === 'fixed-pool' ? (wholeDollars ? 'Exact pool and % stay fixed; rounded total may change.' : 'Total and % stay fixed.')
      : (wholeDollars ? 'Exact total and % update, then round up.' : 'Total and % update.')}</small>
    {reserveCents > 0 && <small>{usd(reserveCents)} retained in the support rounding pool.</small>}
  </div>;
}

interface PayoutFieldProps {
  id: string;
  label: string;
  className?: string;
  amountCents: number;
  onCommit: (value: string) => void;
}

/** Edit a complete amount before committing, so intermediate keypad digits never redistribute money. */
export function SupportPayoutField({id,label,className,amountCents,onCommit}:PayoutFieldProps) {
  const [draft,setDraft] = useState<string|null>(null);
  const pending = useRef<string|null>(null);
  const change = (value:string) => { pending.current=value; setDraft(value); };
  const finish = () => {
    const value = pending.current;
    pending.current=null;
    setDraft(null);
    if(value !== null && value !== '') onCommit(value);
  };
  return <MoneyField id={id} label={label} className={className}
    value={draft ?? inputDollars(amountCents)} onValueChange={change}
    enterKeyHint="done" onBlur={finish}
    onKeyDown={event=>{
      if(event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
      if(event.key === 'Escape') { event.preventDefault(); pending.current=null; event.currentTarget.blur(); }
    }}/>;
}


/** Common employee cells. Role-specific columns and details are supplied by the caller. */
export function supportEmployeeColumns({fallback,amountFor,onName,onPayout,onRemove,extra=[],afterPayout=[]}: {
  fallback:string;
  amountFor:(id:string)=>number;
  onName:(id:string,value:string)=>void;
  onPayout:(id:string,value:string)=>void;
  onRemove:(id:string)=>void;
  extra?: readonly EditableGridColumn<SupportEmployee>[];
  afterPayout?: readonly EditableGridColumn<SupportEmployee>[];
}): EditableGridColumn<SupportEmployee>[] {
  return [
    {key:'name',label:'Name',width:'minmax(0,1fr)',render:person=>
      <Field id={entryId('support',person.id)} label={`Name for ${person.name || fallback}`} value={person.name}
        onChange={event=>onName(person.id,event.target.value)}/>},
    ...extra,
    {key:'payout',label:'Payout',width:afterPayout.length ? '5.75rem' : 'minmax(5.9rem,.95fr)',align:'end',render:person=>
      <SupportPayoutField id={supportFieldId(person.id,'payout')} label={`Total payout for ${person.name || fallback}`}
        amountCents={amountFor(person.id)} onCommit={value=>onPayout(person.id,value)}/>},
    ...afterPayout,
    {key:'remove',label:'',width:'44px',align:'center',render:person=>
      <Button className="editable-grid-remove" variant="ghost" size="sm" aria-label={`Remove ${person.name || fallback}`}
        onClick={()=>onRemove(person.id)}><Trash2 size={16} aria-hidden="true"/></Button>},
  ];
}

/** Service-wide cash policy uses the same two-option styling as payout edits. */
export function SupportCashModeControl({mode,onChange,adjustmentCents}: {
  mode: SupportCashMode; onChange: (mode: SupportCashMode) => void; adjustmentCents: number;
}) {
  return <div className="support-cash-mode">
    <div className="support-payout-mode-options" role="group" aria-label="Support payout rounding">
      <Button variant="outline" className={mode === 'whole' ? 'is-selected' : ''}
        aria-pressed={mode === 'whole'} onClick={()=>onChange('whole')}>Whole dollars</Button>
      <Button variant="outline" className={mode === 'exact' ? 'is-selected' : ''}
        aria-pressed={mode === 'exact'} onClick={()=>onChange('exact')}>Exact total</Button>
    </div>
    {mode === 'whole' && <small className="support-cash-adjustment" aria-live="polite">Rounded up{adjustmentCents > 0 ? ' · +' + usd(adjustmentCents) : ''}</small>}
  </div>;
}
