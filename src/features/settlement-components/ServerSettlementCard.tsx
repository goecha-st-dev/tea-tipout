import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { checkoutTotals } from '@/lib/analytics';
import { SettlementLine } from './SettlementLine';

interface ServerSettlementCardProps {
  server: ServerSettlement;
  assignments: ReadonlyArray<SupportAssignment>;
  incoming: ReadonlyArray<Transfer>;
  outgoing: ReadonlyArray<Transfer>;
  nameFor: (id: string) => string;
  showHours: boolean;
}

export function ServerSettlementCard({
  server, assignments, incoming, outgoing, nameFor, showHours,
}: ServerSettlementCardProps) {
  const totals = checkoutTotals(server);

  return (
    <Card className="paper">
      <CardHeader>
        <div>
          <span className="eyebrow">Individual server report</span>
          <CardTitle>{server.name}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="summary-lines">
          <SettlementLine label="Reported credit-card tips" amountCents={server.reportedCents} />
          {incoming.map(transfer => (
            <SettlementLine
              key={`in-${transfer.fromId}-${transfer.toId}`}
              label={<><ArrowDownLeft size={15} /> Receive from {nameFor(transfer.fromId)}</>}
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
              label={<><ArrowUpRight size={15} /> Transfer to {nameFor(transfer.toId)}</>}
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
