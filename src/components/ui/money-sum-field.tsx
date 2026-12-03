import { useState } from 'react';
import { Calculator } from 'lucide-react';
import { Button } from './button';
import { Field, MoneyField } from './field';
import { inputDollars, usd } from '@/lib/money';
import { sumMoneyExpression } from '@/lib/money-expression';

/** A standard currency input with an optional inline POS addition calculator. */
export function MoneySumField({ label, value, onValueChange }: {
  label: string; value: string; onValueChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [expression, setExpression] = useState('');
  let total: number | undefined;
  let error: string | undefined;
  if (expression.trim()) {
    try { total = sumMoneyExpression(expression); }
    catch (e) { error = (e as Error).message; }
  }
  return (
    <div className="money-sum-field">
      <MoneyField label={label} value={value} onValueChange={onValueChange} />
      <Button className="money-sum-toggle" variant="ghost" size="sm" aria-expanded={open}
        onClick={() => { setExpression(value); setOpen(!open); }}>
        <Calculator size={15} aria-hidden="true" /> {open ? 'Close calculator' : 'Add items'}
      </Button>
      {open && (
        <div className="money-sum-editor">
          <Field label="Item amounts" value={expression} placeholder="12.50 + 2 x 8.00"
            inputMode="text" hint={error ?? 'Add amounts or quantity x price.'}
            onChange={event => setExpression(event.target.value)} aria-invalid={!!error} />
          <div className="money-sum-actions">
            <output aria-live="polite">{total === undefined ? '—' : usd(total)}</output>
            <Button size="sm" disabled={total === undefined} onClick={() => {
              if (total !== undefined) { onValueChange(inputDollars(total)); setOpen(false); }
            }}>Use total</Button>
          </div>
        </div>
      )}
    </div>
  );
}
