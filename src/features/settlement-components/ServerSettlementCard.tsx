import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible';
import { ArrowLeftRight, Users } from 'lucide-react';
import { WorkspaceDisclosureToggle } from '@/components/ui/workspace-disclosure';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { checkoutTotals } from '@/lib/analytics';
import { usd } from '@/lib/money';
import { SettlementLine } from './SettlementLine';

interface ServerSettlementCardProps {
  server: ServerSettlement;
  assignments: ReadonlyArray<SupportAssignment>;
  outgoing: ReadonlyArray<Transfer>;
  incoming: ReadonlyArray<Transfer>;
  nameFor: (id: string) => string;
  outletFor: (id: string) => string | undefined;
  showHours: boolean;
  expanded: boolean;
  onToggle: () => void;
}

/** Compact server checkout summary with full print-safe, itemized receipt. */
export function ServerSettlementCard({
  server, assignments, outgoing, incoming, nameFor, outletFor, showHours, expanded, onToggle,
}: ServerSettlementCardProps) {
  const totals = checkoutTotals(server);

  return (
    <Collapsible className="server-settlement-disclosure" open={expanded} onOpenChange={next => { if (next !== expanded) onToggle(); }}>
    <Card className="paper settlement-server-card">
      <CardHeader>
        <div className="settlement-server-identity">
          <div className="settlement-server-title-row">
            <CardTitle className="settlement-print-title">{server.name} · Sales {usd(server.salesCents)}</CardTitle>
            <WorkspaceDisclosureToggle className="settlement-receipt-trigger no-print"
              title={server.name} inlineDetail={`Sales ${usd(server.salesCents)}`} open={expanded} toggleText="Details"
              label={`${expanded ? 'Hide' : 'Show'} ${server.name} settlement details; net sales ${usd(server.salesCents)}`} />
          </div>
          <div className="settlement-server-figures" aria-label="Reported tips and support tipout">
            <span><small>Card tips</small><strong>{usd(server.reportedCents)}</strong></span>
            <span><small>Support tipout</small><strong>{usd(server.supportPaidCents)}</strong></span>
          </div>
        </div>
        {!expanded && <div className="settlement-server-summary">
          <div><small>Actual take-home</small><strong>{usd(server.takeHomeCents)}</strong></div>
        </div>}
      </CardHeader>
      <CollapsibleContent keepMounted hidden={false} className="ui-card-content settlement-server-details" data-receipt-open={expanded}>
        <div className="summary-lines">
          <SettlementLine label="Reported credit-card tips" amountCents={server.reportedCents} />
          <section className="settlement-receipt-group" aria-label="Support tipout breakdown">
            <h4><Users size={16} aria-hidden="true" /> Support tipout breakdown</h4>
            <div className="summary-lines settlement-receipt-payments">
              {assignments.length === 0 && <p className="settlement-receipt-empty">No support payments assigned.</p>}
              {assignments.map(assignment => (
                <SettlementLine
                  key={assignment.employeeId}
                  label={<>Pay {assignment.employeeName} <small>({assignment.role}{assignment.role === 'bartender' ? ` · Outlet: ${outletFor(assignment.employeeId) || 'Not selected'}` : ''})</small></>}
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
          <section className="settlement-receipt-group settlement-transfer-group" aria-label="Server totals and transfers">
            <h4><ArrowLeftRight size={16} aria-hidden="true" /> Server totals &amp; transfers</h4>
            <div className="summary-lines settlement-receipt-payments">
              {outgoing.map(transfer => (
                <SettlementLine
                  key={`out-${transfer.fromId}-${transfer.toId}`}
                  label={`Transfer to ${nameFor(transfer.toId)}`}
                  amountCents={transfer.cents}
                  prefix="−"
                />
              ))}
              <SettlementLine label="Total outgoing tipouts" amountCents={totals.outgoingCents} />
              {incoming.length > 0 && <>
                {incoming.length > 1 && <p className="fineprint">Split incoming payment: no single-payer allocation was found under the current settlement rules.</p>}
                <SettlementLine label="Report take-home (before incoming)" amountCents={totals.reportTakeHomeCents} />
                {incoming.map(transfer => (
                  <SettlementLine
                    key={`in-${transfer.fromId}-${transfer.toId}`}
                    label={`Receive from ${nameFor(transfer.fromId)}`}
                    amountCents={transfer.cents}
                    prefix="+"
                  />
                ))}
              </>}
              <SettlementLine label="Actual take-home" amountCents={server.takeHomeCents} emphasis />
            </div>
          </section>
        </div>
        {showHours && <p className="fineprint">Allocated using {server.hours} hours.</p>}
      </CollapsibleContent>
    </Card>
    </Collapsible>
  );
}
