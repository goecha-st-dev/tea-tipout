import { usd } from './money.ts';

/** Display actual reconciled payouts, including cent differences and hourly splits. */
export const serverTakeHomePreview = (result: Pick<Settlement, 'errors' | 'servers'>): string => {
  if (result.errors.length) return 'Check entries';
  if (!result.servers.length) return '—';
  const amounts = result.servers.map(server => server.takeHomeCents);
  const min = Math.min(...amounts), max = Math.max(...amounts);
  return min === max ? usd(min) : `${usd(min)} – ${usd(max)}`;
};
