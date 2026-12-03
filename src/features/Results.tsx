import { useState } from 'react';
import { Printer, FileDown, AlertCircle, CheckCircle2 } from 'lucide-react';
import { usd } from '@/lib/money';
import { Button } from '@/components/ui/button';
import { WorkspaceGrid, WorkspaceGridItem } from '@/components/ui/workspace-grid';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { downloadText, settlementCsv } from '@/lib/storage';
import { ServiceTotals } from './settlement-components/ServiceTotals';
import { ServerSettlementCard } from './settlement-components/ServerSettlementCard';
import { SettlementLine } from './settlement-components/SettlementLine';
import { SettlementDisclosure } from './settlement-components/SettlementDisclosure';
import './settlement-components/service-totals.css';

interface Props {
  state: ServiceState;
  result: Settlement;
  onChange: (state: ServiceState) => void;
  onFinalize: () => void;
}

/** The screen starts with compact actionable summaries; full detail is always printable. */
export function Results({ state, result, onChange, onFinalize }: Props) {
  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
  const [showPayouts, setShowPayouts] = useState(false);
  const [showDailyReport, setShowDailyReport] = useState(false);

  const dailyReport = (
    <div className="settlement-detail-report">
      <ServiceTotals state={state} result={result} onChange={onChange} />
    </div>
  );

  if (result.errors.length) {
    return (
      <div className="settlement-workspace">
        <Card className="settlement-error-card">
          <CardHeader><CardTitle><AlertCircle className="inline-icon" /> Resolve report errors</CardTitle></CardHeader>
          <CardContent>
            <p>Fix these entries before finalizing or exporting.</p>
            <ul className="errors">{result.errors.map((error, index) => <li key={index}>{error}</li>)}</ul>
          </CardContent>
        </Card>
        <SettlementDisclosure
          title="Daily support breakdown"
          description="Tea counts · excluded cocktails · support reconciliation"
          open={showDailyReport}
          onToggle={() => setShowDailyReport(open => !open)}
        >
          {dailyReport}
        </SettlementDisclosure>
      </div>
    );
  }

  const names = new Map(result.servers.map(server => [server.id, server.name]));
  const nameFor = (id: string) => names.get(id) ?? 'Server';
  const byServer = <T extends { serverId: string }>(items: readonly T[], id: string) =>
    items.filter(item => item.serverId === id);

  return (
    <div className="settlement-workspace">
      <div className="settlement-toolbar no-print">
        <div className="settlement-status">
          <CheckCircle2 size={19} aria-hidden="true" />
          <div>
            <strong>Balanced settlement</strong>
            <small>{result.servers.length} servers · {result.assignments.length} support payments</small>
          </div>
        </div>
        <div className="settlement-actions">
          <Button onClick={onFinalize}>Save settlement</Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Print / PDF
          </Button>
          <Button variant="outline" onClick={() =>
            downloadText(`tea-tipout-${state.date}.csv`, settlementCsv(state, result), 'text/csv')
          }>
            <FileDown size={16} aria-hidden="true" /> Export CSV
          </Button>
        </div>
      </div>
      <p className="settlement-instruction no-print">
        Complete incoming transfers before assigned support payments if a server needs the funds. The app does not move money.
      </p>

      <section aria-label="Individual server checkouts">
        <div className="settlement-grid-heading">
          <h2>Server checkouts</h2>
          <small>Tap a server for itemized payments</small>
        </div>
        <WorkspaceGrid columns="three" className="settlement-server-grid">
          {result.servers.map(server => (
            <WorkspaceGridItem
              className="settlement-server-item"
              expanded={selectedServerId === server.id}
              key={server.id}
            >
              <ServerSettlementCard
                server={server}
                assignments={byServer(result.assignments, server.id)}
                incoming={result.transfers.filter(transfer => transfer.toId === server.id)}
                outgoing={result.transfers.filter(transfer => transfer.fromId === server.id)}
                nameFor={nameFor}
                showHours={state.serverSplit === 'hours'}
                expanded={selectedServerId === server.id}
                onToggle={() => setSelectedServerId(current => current === server.id ? null : server.id)}
              />
            </WorkspaceGridItem>
          ))}
        </WorkspaceGrid>
      </section>

      <SettlementDisclosure
        title="Support payout checklist"
        description={`${result.assignments.length} assigned payments · ${usd(result.totals.supportCents)} total`}
        open={showPayouts}
        onToggle={() => setShowPayouts(open => !open)}
      >
        <div className="settlement-payout-grid">
          {result.assignments.map(assignment => (
            <div key={`${assignment.employeeId}-${assignment.serverId}`} className="settlement-payout">
              <div>
                <strong>{assignment.employeeName}</strong>
                <small>{assignment.role} · paid by {assignment.serverName}</small>
              </div>
              <strong>{usd(assignment.cents)}</strong>
            </div>
          ))}
        </div>
        <div className="settlement-payout-total summary-lines">
          <SettlementLine label="Total support paid" amountCents={result.totals.supportCents} emphasis />
        </div>
      </SettlementDisclosure>

      <SettlementDisclosure
        title="Full daily report"
        description="Tea counts · excluded cocktails · calculated and actual support"
        open={showDailyReport}
        onToggle={() => setShowDailyReport(open => !open)}
      >
        {dailyReport}
      </SettlementDisclosure>
    </div>
  );
}
