import { useId } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { checkoutTotals } from '@/lib/analytics';
import { usd } from '@/lib/money';
import { SettlementLine } from './SettlementLine';

interface ServerSettlementCardProps {
  server: ServerSettlement;
  assignments: ReadonlyArray<SupportAssignment>;
  incoming: ReadonlyArray<Transfer>;
  outgoing: ReadonlyArray<Transfer>;
  nameFor: (id: string) => string;
  showHours: boolean;
  expanded: boolean;
  onToggle: () => void;
}

/** Compact server checkout summary with full print-safe, itemized receipt. */
export function ServerSettlementCard({
  server, assignments, incoming, outgoing, nameFor, showHours, expanded, onToggle,
}: ServerSettlementCardProps) {
  const totals = checkoutTotals(server);
  const detailsId = useId();

  return (
    <Card className="paper settlement-server-card">
      <CardHeader>
        <div className="settlement-server-identity">
          <CardTitle>{server.name}</CardTitle>
          <div className="settlement-server-figures" aria-label="Reported tips and support paid">
            <span><small>Card tips</small><strong>{usd(server.reportedCents)}</strong></span>
            <span><small>Support paid</small><strong>{usd(server.supportPaidCents)}</strong></span>
          </div>
        </div>
        <div className="settlement-server-summary">
          <div><small>Final take-home</small><strong>{usd(server.takeHomeCents)}</strong></div>
          <Button
            variant="outline"
            size="sm"
            aria-expanded={expanded}
            aria-controls={detailsId}
            aria-label={`${expanded ? 'Hide' : 'Show'} ${server.name} settlement details`}
            onClick={onToggle}
          >
            {expanded ? 'Close' : 'Details'}
            <ChevronDown size={15} className={expanded ? 'settlement-chevron is-open' : 'settlement-chevron'} aria-hidden="true" />
          </Button>
        </div>
      </CardHeader>
      <CardContent id={detailsId} className="settlement-server-details" data-open={expanded}>
        <div className="summary-lines">
          <SettlementLine label="Reported credit-card tips" amountCents={server.reportedCents} />
          {incoming.map(transfer => (
            <SettlementLine
              key={`in-${transfer.fromId}-${transfer.toId}`}
              label={<><ArrowDownLeft size={15} aria-hidden="true" /> Receive from {nameFor(transfer.fromId)}</>}
              amountCents={transfer.cents}
              prefix="+"
            />
          ))}
          {assignments.map(assignment => (
            <SettlementLine
              key={assignment.employeeId}
              label={<>Pay {assignment.employeeName} <small>({assignment.role})</small></>}
              amountCents={assignment.cents}
              prefix="−"
            />
          ))}
          {outgoing.map(transfer => (
            <SettlementLine
              key={`out-${transfer.fromId}-${transfer.toId}`}
              label={<><ArrowUpRight size={15} aria-hidden="true" /> Transfer to {nameFor(transfer.toId)}</>}
              amountCents={transfer.cents}
              prefix="−"
            />
          ))}
          <SettlementLine label="Total support tipouts" amountCents={server.supportPaidCents} />
          <SettlementLine label="Total outgoing tipouts" amountCents={totals.outgoingCents} />
          <SettlementLine label="Report take-home (excludes incoming)" amountCents={totals.reportTakeHomeCents} />
          <SettlementLine label="Final take-home" amountCents={server.takeHomeCents} emphasis />
        </div>
        {showHours && <p className="fineprint">Allocated using {server.hours} hours.</p>}
      </CardContent>
    </Card>
  );
}
