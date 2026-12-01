import { cents, numberOf } from './money.ts';

/** Quantity times a shared unit price, calculated in integer cents. */
export const cocktailTotalCents = (quantity: string, price: string, label: string): number => {
  const count = numberOf(quantity, `${label} quantity`);
  if (count === 0) return 0;
  if (!price.trim()) {
    throw new Error(`${label}: enter a unit price before entering a quantity.`);
  }
  return count * cents(price, `${label} unit price`);
};
