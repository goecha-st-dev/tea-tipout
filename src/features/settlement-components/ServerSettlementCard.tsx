import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible';
import { ArrowLeftRight, Users } from 'lucide-react';
import { WorkspaceDisclosureToggle } from '@/components/ui/workspace-disclosure';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Metric } from '@/components/ui/metric';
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
            <CardTitle className="settlement-print-title">{server.name}</CardTitle>
            <WorkspaceDisclosureToggle className="settlement-receipt-trigger no-print"
              title={server.name} open={expanded} toggleText="Details"
              label={`${expanded ? 'Hide' : 'Show'} ${server.name} settlement details`} />
          </div>
          <div className="settlement-server-figures" aria-label="Server sales, card tips and support tipout">
            <Metric label="Net sales" value={usd(server.salesCents)} />
            <Metric label="Card tips" value={usd(server.reportedCents)} />
            <Metric label="Support tipout" value={usd(server.supportPaidCents)} />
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
            <table className="workspace-table workspace-table--content-fit" aria-label="Support tipout payments">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Role</th>
                  <th scope="col">Outlet</th>
                  <th scope="col" className="workspace-table-amount">Amount</th>
                </tr>
              </thead>
              <tbody>
                {assignments.length === 0 && <tr><td colSpan={4} className="settlement-receipt-empty">No support payments assigned.</td></tr>}
                {assignments.map(assignment => (
                  <tr key={assignment.employeeId}>
                    <th scope="row"><span className="workspace-table-name">{assignment.employeeName}</span></th>
                    <td className="workspace-table-role">{assignment.role === 'bartender' ? 'Bar' : assignment.role}</td>
                    <td><span className="workspace-table-outlet">{assignment.role === 'bartender' ? outletFor(assignment.employeeId) || 'Not selected' : '—'}</span></td>
                    <td className="workspace-table-amount">−{usd(assignment.cents)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" colSpan={3}>Total support tipouts</th>
                  <td className="workspace-table-amount">{usd(server.supportPaidCents)}</td>
                </tr>
              </tfoot>
            </table>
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
