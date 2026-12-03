import type { ReactNode } from 'react';
import { usd } from '@/lib/money';

interface SettlementLineProps {
  label: ReactNode;
  amountCents: number;
  prefix?: string;
  emphasis?: boolean;
}

/** Shared monetary display for the pool, server, and support checkout. */
export function SettlementLine({
  label, amountCents, prefix = '', emphasis = false,
}: SettlementLineProps) {
  return (
    <div className={emphasis ? 'sum-emphasis' : undefined}>
      <span>{label}</span>
      <strong>{prefix}{usd(amountCents)}</strong>
    </div>
  );
}
