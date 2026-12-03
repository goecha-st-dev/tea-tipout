import { useState } from 'react';
import { Printer, Share2, AlertCircle, CheckCircle2, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { usd } from '@/lib/money';
import { allDisclosuresExpanded, toggleDisclosure } from '@/lib/disclosure-state';
import { Button } from '@/components/ui/button';
import { WorkspaceGrid, WorkspaceGridItem } from '@/components/ui/workspace-grid';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ServiceTotals } from './settlement-components/ServiceTotals';
import { ServerSettlementCard } from './settlement-components/ServerSettlementCard';
import { SettlementLine } from './settlement-components/SettlementLine';
import { WorkspaceDisclosure } from '@/components/ui/workspace-disclosure';
import './settlement-components/service-totals.css';

interface Props {
  state: ServiceState;
  result: Settlement;
  onChange: (state: ServiceState) => void;
  onFinalize: () => void;
  onExport: () => void;
}

/** The screen starts with compact actionable summaries; full detail is always printable. */
export function Results({ state, result, onChange, onFinalize, onExport }: Props) {
  const [expandedServerIds, setExpandedServerIds] = useState<ReadonlySet<string>>(() => new Set());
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
        <WorkspaceDisclosure
          title="Daily support breakdown"
          description="Tea counts · excluded cocktails · support reconciliation"
          open={showDailyReport}
          onToggle={() => setShowDailyReport(open => !open)}
        >
          {dailyReport}
        </WorkspaceDisclosure>
      </div>
    );
  }

  const names = new Map(result.servers.map(server => [server.id, server.name]));
  const nameFor = (id: string) => names.get(id) ?? 'Server';
  const byServer = <T extends { serverId: string }>(items: readonly T[], id: string) =>
    items.filter(item => item.serverId === id);

  const serverIds = result.servers.map(server => server.id);
  const allExpanded = allDisclosuresExpanded(serverIds, expandedServerIds);
  const noneExpanded = serverIds.every(id => !expandedServerIds.has(id));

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
          <Button variant="outline" onClick={onExport}>
            <Share2 size={16} aria-hidden="true" /> Share / Export
          </Button>
        </div>
      </div>
      <p className="settlement-instruction no-print">
        Complete incoming transfers before assigned support payments if a server needs the funds. The app does not move money.
      </p>

      <section aria-label="Individual server checkouts">
        <div className="settlement-grid-heading">
          <div className="settlement-grid-title">
            <h2>Server checkouts</h2>
            <small>Tap Details on any server to view its full receipt</small>
          </div>
          <div className="settlement-grid-controls no-print" role="group" aria-label="Server checkout details">
            <Button
              variant="outline"
              size="sm"
              disabled={allExpanded}
              onClick={() => setExpandedServerIds(new Set(serverIds))}
            >
              <ChevronsUpDown size={16} aria-hidden="true" /> Expand all
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={noneExpanded}
              onClick={() => setExpandedServerIds(new Set())}
            >
              <ChevronsDownUp size={16} aria-hidden="true" /> Close all
            </Button>
          </div>
        </div>
        <WorkspaceGrid
          columns={allExpanded ? 'two' : 'three'}
          mobileSingle={allExpanded}
          className="settlement-server-grid"
        >
          {result.servers.map(server => (
            <WorkspaceGridItem
              className="settlement-server-item"
              expanded={!allExpanded && expandedServerIds.has(server.id)}
              key={server.id}
            >
              <ServerSettlementCard
                server={server}
                assignments={byServer(result.assignments, server.id)}
                incoming={result.transfers.filter(transfer => transfer.toId === server.id)}
                outgoing={result.transfers.filter(transfer => transfer.fromId === server.id)}
                nameFor={nameFor}
                showHours={state.serverSplit === 'hours'}
                expanded={expandedServerIds.has(server.id)}
                onToggle={() => setExpandedServerIds(current => toggleDisclosure(current, server.id))}
              />
            </WorkspaceGridItem>
          ))}
        </WorkspaceGrid>
      </section>

      <WorkspaceDisclosure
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
      </WorkspaceDisclosure>

      <WorkspaceDisclosure
        title="Full daily report"
        description="Tea counts · excluded cocktails · calculated and actual support"
        open={showDailyReport}
        onToggle={() => setShowDailyReport(open => !open)}
      >
        {dailyReport}
      </WorkspaceDisclosure>
    </div>
  );
}
