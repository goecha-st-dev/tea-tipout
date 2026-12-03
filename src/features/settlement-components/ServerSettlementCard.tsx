import { useId } from 'react';
import { ArrowUpRight, ChevronDown, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { checkoutTotals } from '@/lib/analytics';
import { usd } from '@/lib/money';
import { SettlementLine } from './SettlementLine';

interface ServerSettlementCardProps {
  server: ServerSettlement;
  assignments: ReadonlyArray<SupportAssignment>;
  outgoing: ReadonlyArray<Transfer>;
  nameFor: (id: string) => string;
  showHours: boolean;
  expanded: boolean;
  onToggle: () => void;
}

/** Compact server checkout summary with full print-safe, itemized receipt. */
export function ServerSettlementCard({
  server, assignments, outgoing, nameFor, showHours, expanded, onToggle,
}: ServerSettlementCardProps) {
  const totals = checkoutTotals(server);
  const detailsId = useId();

  return (
    <Card className="paper settlement-server-card">
      <CardHeader>
        <div className="settlement-server-identity">
          <div className="settlement-server-title-row">
            <CardTitle>{server.name}</CardTitle>
            <Button variant="ghost" size="sm" className="settlement-details-toggle no-print"
              aria-expanded={expanded} aria-controls={detailsId}
              aria-label={`${expanded ? 'Hide' : 'Show'} ${server.name} settlement details`}
              onClick={onToggle}>
              {expanded ? 'Close' : 'Details'}
              <ChevronDown size={15} className={expanded ? 'settlement-chevron is-open' : 'settlement-chevron'} aria-hidden="true" />
            </Button>
          </div>
          <div className="settlement-server-figures" aria-label="Reported tips and support tipout">
            <span><small>Card tips</small><strong>{usd(server.reportedCents)}</strong></span>
            <span><small>Support tipout</small><strong>{usd(server.supportPaidCents)}</strong></span>
          </div>
        </div>
        <div className="settlement-server-summary">
          <div><small>Report take-home</small><strong>{usd(totals.reportTakeHomeCents)}</strong></div>
        </div>
      </CardHeader>
      <CardContent id={detailsId} className="settlement-server-details" data-open={expanded}>
        <div className="summary-lines">
          <SettlementLine label="Reported credit-card tips" amountCents={server.reportedCents} />
          <section className="settlement-receipt-group" aria-label="Support tipout breakdown">
            <h4><Users size={16} aria-hidden="true" /> Support tipout breakdown</h4>
            <div className="summary-lines settlement-receipt-payments">
              {assignments.length === 0 && <p className="settlement-receipt-empty">No support payments assigned.</p>}
              {assignments.map(assignment => (
                <SettlementLine
                  key={assignment.employeeId}
                  label={<>Pay {assignment.employeeName} <small>({assignment.role})</small></>}
                  amountCents={assignment.cents}
                  prefix="−"
                />
              ))}
              <div className="settlement-receipt-subtotal">
                <span>Total support tipouts</span>
                <strong>{usd(server.supportPaidCents)}</strong>
              </div>
            </div>
          </section>
          {outgoing.length > 0 && (
            <section className="settlement-receipt-group settlement-transfer-group" aria-label="Server-to-server transfers">
              <h4><ArrowUpRight size={16} aria-hidden="true" /> Server transfers</h4>
              <div className="summary-lines settlement-receipt-payments">
                {outgoing.map(transfer => (
                  <SettlementLine
                    key={`out-${transfer.fromId}-${transfer.toId}`}
                    label={`Transfer to ${nameFor(transfer.toId)}`}
                    amountCents={transfer.cents}
                    prefix="−"
                  />
                ))}
              </div>
            </section>
          )}
          <SettlementLine label="Total outgoing tipouts" amountCents={totals.outgoingCents} />
          <SettlementLine label="Report take-home (excludes incoming)" amountCents={totals.reportTakeHomeCents} emphasis />
        </div>
        {showHours && <p className="fineprint">Allocated using {server.hours} hours.</p>}
      </CardContent>
    </Card>
  );
}
