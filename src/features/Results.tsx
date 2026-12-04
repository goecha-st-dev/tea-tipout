import { useState } from 'react';
import { Printer, Share2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { ValidationList } from '@/components/ui/validation';
import { checkoutTotals } from '@/lib/analytics';
import { SaveCelebration } from '@/components/ui/save-celebration';
import { usd } from '@/lib/money';
import { allDisclosuresExpanded, nestedDisclosureScope, toggleDisclosure } from '@/lib/disclosure-state';
import { BulkDisclosureActions } from '@/components/ui/bulk-disclosure-actions';
import { Button } from '@/components/ui/button';
import { WorkspaceGrid, WorkspaceGridItem } from '@/components/ui/workspace-grid';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ServiceTotals } from './settlement-components/ServiceTotals';
import { ServerSettlementCard } from './settlement-components/ServerSettlementCard';
import { SettlementLine } from './settlement-components/SettlementLine';
import { SupportPayoutChecklist } from './settlement-components/SupportPayoutChecklist';
import { WorkspaceDisclosure } from '@/components/ui/workspace-disclosure';
import './settlement-components/service-totals.css';

interface Props {
  state: ServiceState;
  result: Settlement;
  onChange: (state: ServiceState) => void;
  onFinalize: () => Promise<boolean>;
  onExport: () => void;
  onFix: (location: ValidationLocation) => void;
}

/** Open all settlement details on arrival; user toggles remain independent until the next visit. */
export function Results({ state, result, onChange, onFinalize, onExport, onFix }: Props) {
  const [expandedServerIds, setExpandedServerIds] = useState<ReadonlySet<string>>(() => new Set(result.servers.map(server => server.id)));
  const sectionIds = ['checkouts', 'transfers', 'payouts', 'daily'] as const;
  const [expandedSections, setExpandedSections] = useState<ReadonlySet<string>>(() => new Set(sectionIds));
  const toggleSection = (id: string) => setExpandedSections(current => toggleDisclosure(current, id));
  const [saved, setSaved] = useState<{ state: ServiceState; sequence: number } | null>(null);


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
            <ValidationList issues={result.issues} onFix={onFix} />
          </CardContent>
        </Card>
        <WorkspaceDisclosure
          title="Daily support breakdown"
          description="Tea counts · excluded cocktails · support reconciliation"
          open={expandedSections.has('daily')}
          onToggle={() => toggleSection('daily')}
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
  const detailScope = nestedDisclosureScope<string, string>(sectionIds, expandedSections, 'checkouts', serverIds, expandedServerIds);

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
          <Button onClick={async () => { if (await onFinalize()) setSaved(current => ({ state, sequence: (current?.sequence ?? 0) + 1 })); }}>Save settlement</Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Print / PDF
          </Button>
          <Button variant="outline" onClick={onExport}>
            <Share2 size={16} aria-hidden="true" /> Share / Export
          </Button>
        </div>
      </div>
      {saved?.state === state && <SaveCelebration key={saved.sequence} />}
      <p className="settlement-instruction no-print">
        Complete incoming transfers before assigned support payments if a server needs the funds. The app does not move money.
      </p>

      <section className="settlement-details-group" aria-label="Settlement details">
      <div className="settlement-section-controls no-print">
        <h2>Settlement details</h2>
        <BulkDisclosureActions label="Settlement sections and server receipts" ids={detailScope.ids} expanded={detailScope.expanded}
          onExpandAll={() => { setExpandedSections(new Set(sectionIds)); setExpandedServerIds(new Set(serverIds)); }}
          onCloseAll={() => { setExpandedSections(new Set()); setExpandedServerIds(new Set()); }} />
      </div>
      <WorkspaceDisclosure title="Support tipout breakdown" description={`${result.servers.length} servers · ${usd(result.totals.supportCents)} total support tipout`}
        className="settlement-checkouts" open={expandedSections.has('checkouts')} onToggle={() => toggleSection('checkouts')}
        action={expandedSections.has('checkouts') && <BulkDisclosureActions label="Support tipout breakdown by server" ids={serverIds} expanded={expandedServerIds}
          onExpandAll={() => setExpandedServerIds(new Set(serverIds))}
          onCloseAll={() => setExpandedServerIds(new Set())} />}>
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
                outgoing={result.transfers.filter(transfer => transfer.fromId === server.id)}
                nameFor={nameFor}
                showHours={state.serverSplit === 'hours'}
                expanded={expandedServerIds.has(server.id)}
                onToggle={() => setExpandedServerIds(current => toggleDisclosure(current, server.id))}
              />
            </WorkspaceGridItem>
          ))}
        </WorkspaceGrid>
      </WorkspaceDisclosure>

      <WorkspaceDisclosure
        title="Server totals & transfers"
        description="Incoming payments and actual take-home"
        open={expandedSections.has('transfers')}
        onToggle={() => toggleSection('transfers')}
      >
        <div className="settlement-payout-grid server-transfer-summary">
          {result.servers.map(server => (
            <div className="server-transfer-total" key={server.id}>
              <strong>{server.name}</strong>
              <div className="summary-lines">
                <SettlementLine label="Report take-home" amountCents={checkoutTotals(server).reportTakeHomeCents} />
                {result.transfers.filter(transfer => transfer.toId === server.id).map(transfer => (
                  <SettlementLine key={transfer.fromId} label={`Receive from ${nameFor(transfer.fromId)}`} amountCents={transfer.cents} prefix="+" />
                ))}
                <SettlementLine label="Actual settlement" amountCents={server.takeHomeCents} emphasis />
              </div>
            </div>
          ))}
        </div>
        <div className="summary-lines"><SettlementLine label="Total actual server settlement" amountCents={result.totals.serverPoolCents} emphasis /></div>
      </WorkspaceDisclosure>

      <WorkspaceDisclosure
        title="Support payout checklist"
        description={`${new Set(result.assignments.map(a => a.employeeId)).size} support · ${result.assignments.length} payments · ${usd(result.totals.supportCents)} total`}
        open={expandedSections.has('payouts')}
        onToggle={() => toggleSection('payouts')}
      >
        <SupportPayoutChecklist assignments={result.assignments} />
        <div className="settlement-payout-total summary-lines">
          <SettlementLine label="Total support paid" amountCents={result.totals.supportCents} emphasis />
        </div>
      </WorkspaceDisclosure>

      <WorkspaceDisclosure
        title="Full daily report"
        description="Tea, cocktail and support totals"
        open={expandedSections.has('daily')}
        onToggle={() => toggleSection('daily')}
      >
        {dailyReport}
      </WorkspaceDisclosure>
      </section>
    </div>
  );
}
