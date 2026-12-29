import { usd } from './money.ts';

/** Preview the minimum reconciled payout for a one-cent spread; preserve meaningful ranges. */
export const serverTakeHomePreview = (result: Pick<Settlement, 'errors' | 'servers'>): string => {
  if (result.errors.length) return 'Check entries';
  if (!result.servers.length) return '—';
  const amounts = result.servers.map(server => server.takeHomeCents);
  const min = Math.min(...amounts), max = Math.max(...amounts);
  return max - min <= 1 ? usd(min) : `${usd(min)} – ${usd(max)}`;
};
