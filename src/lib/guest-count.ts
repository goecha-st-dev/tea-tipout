import { numberOf } from './money.ts';

/** Blank/absent is unknown; an explicitly reported zero is a known count. */
export const isReportedGuestCountInput = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  if (value === '') return true;
  if (!/^\d{1,7}$/.test(value)) return false;
  try {
    numberOf(value, 'Reported POS guests');
    return true;
  } catch {
    return false;
  }
};

export function reportedGuestCount(value: string | undefined): number | null {
  return isReportedGuestCountInput(value) && value !== ''
    ? numberOf(value, 'Reported POS guests') : null;
}

/** Only POS reports participate; payout-only staff do not supply guest counts. */
export function aggregateReportedGuests(servers: readonly Pick<ServerReport, 'reportedGuestCount'>[]) {
  let knownTotal = 0;
  let reportedServers = 0;
  for (const server of servers) {
    const count = reportedGuestCount(server.reportedGuestCount);
    if (count === null) continue;
    knownTotal += count;
    reportedServers++;
  }
  const serverCount = servers.length;
  return {
    total: serverCount > 0 && reportedServers === serverCount ? knownTotal : null,
    knownTotal, reportedServers, serverCount,
  };
}
