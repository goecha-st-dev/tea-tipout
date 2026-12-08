import { useRef, useState } from 'react';
import { MoneyField } from '@/components/ui/field';
import { inputDollars, usd } from '@/lib/money';
import type { SupportPayoutMode } from '@/lib/support-payout-edits';

interface ModeProps {
  mode: SupportPayoutMode;
  onChange: (mode: SupportPayoutMode) => void;
  equalPay?: boolean;
  canRedistribute: boolean;
  reserveCents: number;
}

export function SupportPayoutModeControl({mode,onChange,equalPay,canRedistribute,reserveCents}:ModeProps) {
  return <div className="support-payout-mode">
    <strong>Payout adjustments</strong>
    <div className="support-payout-mode-options" role="group" aria-label="Payout adjustment mode">
      <button type="button" className={mode === 'fixed-pool' && !equalPay ? 'is-selected' : ''}
        aria-pressed={mode === 'fixed-pool' && !equalPay} disabled={equalPay || !canRedistribute}
        onClick={()=>onChange('fixed-pool')}>Keep pool</button>
      <button type="button" className={mode === 'change-total' || equalPay ? 'is-selected' : ''}
        aria-pressed={mode === 'change-total' || !!equalPay} onClick={()=>onChange('change-total')}>Change total</button>
    </div>
    <small>{equalPay ? 'Equal pay is on: edits update every recipient equally. Turn it off for individual adjustments.'
      : mode === 'fixed-pool' ? 'Edits redistribute the difference among other recipients; the pool stays fixed.'
      : 'Only the edited recipient changes; the pool total adjusts.'} Configured tipout % stays unchanged.</small>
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
