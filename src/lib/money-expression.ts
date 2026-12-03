import { cents, numberOf } from './money.ts';

/** Sum POS line totals or quantity × unit price without eval or floating-point currency. */
export function sumMoneyExpression(expression: string): number {
  const text = expression.trim();
  if (!text || text.length > 2000) throw new Error('Enter item amounts.');
  const terms = text.split('+');
  if (terms.length > 100) throw new Error('Too many items.');
  let total = 0;
  for (const term of terms) {
    const match = /^(?:(\d+)\s*[xX*×]\s*)?\$?\s*(\d+(?:\.\d{1,2})?)$/.exec(term.trim());
    if (!match) throw new Error('Use amounts like 12.50 + 2 x 8.00.');
    const quantity = match[1] ? numberOf(match[1], 'Item quantity') : 1;
    total += quantity * cents(match[2]!, 'Item price');
    if (!Number.isSafeInteger(total) || total > 100_000_000) throw new Error('Total is too large.');
  }
  return total;
}
