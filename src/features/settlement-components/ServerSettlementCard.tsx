import { Users } from 'lucide-react';
import { WorkspaceDisclosureRoot, WorkspaceDisclosureToggle, WorkspaceDisclosurePanel } from '@/components/ui/workspace-disclosure';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Metric } from '@/components/ui/metric';
import { checkoutTotals, tipToSalesRatio } from '@/lib/analytics';
import { reportedGuestCount } from '@/lib/guest-count';
import { usd } from '@/lib/money';
import { SettlementLine } from './SettlementLine';

interface ServerSettlementCardProps {
  server: ServerSettlement;
  report?: Pick<ServerReport, 'reportedGuestCount' | 'netSales' | 'reportedTips'>;
  assignments: ReadonlyArray<SupportAssignment>;
  outgoing: ReadonlyArray<Transfer>;
  incoming: ReadonlyArray<Transfer>;
  nameFor: (id: string) => string;
  outletFor: (id: string) => string | undefined;
  showHours: boolean;
  settlementOnly?: boolean;
  expanded: boolean;
  onToggle: () => void;
}

/** Compact server checkout summary with full print-safe, itemized receipt. */
export function ServerSettlementCard({
  server, report, assignments, outgoing, incoming, nameFor, outletFor, showHours, settlementOnly, expanded, onToggle,
}: ServerSettlementCardProps) {
  const totals = checkoutTotals(server);
  const guests = reportedGuestCount(report?.reportedGuestCount);
  const grossRate = report?.netSales.trim() && report.reportedTips.trim()
    ? tipToSalesRatio(report.reportedTips, report.netSales) : '—';

  return (
    <WorkspaceDisclosureRoot className="server-settlement-disclosure" open={expanded} onToggle={onToggle}>
    <Card className="paper settlement-server-card">
      <CardHeader>
        <div className="settlement-server-identity">
          <div className="settlement-server-title-row">
            <CardTitle className="settlement-print-title">{server.name}</CardTitle>
            <WorkspaceDisclosureToggle className="settlement-receipt-trigger no-print"
              title={server.name} open={expanded} toggleText="Details"
              label={`${expanded ? 'Hide' : 'Show'} ${server.name} settlement details`} />
          </div>
          {settlementOnly ? <small className="fineprint">Settlement only · no POS report</small> : <div className="settlement-server-figures" aria-label="Server guests, sales, card tips and total outgoing tipouts">
            <Metric label="Guests" value={guests === null ? '—' : guests.toLocaleString('en-US')} />
            <Metric label="Net sales" value={usd(server.salesCents)} />
            <Metric label="Card tips" value={usd(server.reportedCents)} valueSuffix={grossRate.endsWith('%') ? grossRate.replace(/\.0%$/, '%') : undefined} />
            <Metric label="Total tipout" value={usd(totals.outgoingCents)} />
          </div>}
        </div>
        {!expanded && <div className="settlement-server-summary">
          <div><small>Actual take-home</small><strong>{usd(server.takeHomeCents)}</strong></div>
        </div>}
      </CardHeader>
      <WorkspaceDisclosurePanel printSafe className="ui-card-content settlement-server-details" data-receipt-open={expanded}>
        <div className="summary-lines">
          <SettlementLine label="Reported credit-card tips" amountCents={server.reportedCents} />
          <section className="settlement-receipt-group" aria-label="Outgoing tipouts">
            <h4><Users size={16} aria-hidden="true" /> Tipout breakdown</h4>
            <table className="workspace-table workspace-table--content-fit" aria-label="Outgoing tipout payments">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Role</th>
                  <th scope="col">Outlet</th>
                  <th scope="col" className="workspace-table-amount">Amount</th>
                </tr>
              </thead>
              <tbody>
                {assignments.length === 0 && outgoing.length === 0 && <tr><td colSpan={4} className="settlement-receipt-empty">No outgoing payments assigned.</td></tr>}
                {assignments.map(assignment => (
                  <tr key={`support-${assignment.employeeId}`}>
                    <th scope="row"><span className="workspace-table-name">{assignment.employeeName}</span></th>
                    <td className="workspace-table-role">{assignment.role === 'bartender' ? 'Bar' : assignment.role}</td>
                    <td><span className="workspace-table-outlet">{assignment.role === 'bartender' ? outletFor(assignment.employeeId) || 'Not selected' : '—'}</span></td>
                    <td className="workspace-table-amount">−{usd(assignment.cents)}</td>
                  </tr>
                ))}
                {outgoing.map(transfer => (
                  <tr key={`server-${transfer.fromId}-${transfer.toId}`}>
                    <th scope="row"><span className="workspace-table-name">{nameFor(transfer.toId)}</span></th>
                    <td className="workspace-table-role">Server</td>
                    <td><span className="workspace-table-outlet">—</span></td>
                    <td className="workspace-table-amount">−{usd(transfer.cents)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" colSpan={3}>Total outgoing tipouts</th>
                  <td className="workspace-table-amount">{usd(totals.outgoingCents)}</td>
                </tr>
              </tfoot>
            </table>
          </section>
          <div className="summary-lines settlement-receipt-payments" aria-label="Server take-home">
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
        </div>
        {showHours && <p className="fineprint">Allocated using {server.hours} hours.</p>}
      </WorkspaceDisclosurePanel>
    </Card>
    </WorkspaceDisclosureRoot>
  );
}
