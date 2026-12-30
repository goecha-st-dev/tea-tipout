import { useState } from 'react';
import { Printer, Share2, AlertCircle, CheckCircle2, UsersRound, ListChecks, FileText, Layers } from 'lucide-react';
import { ValidationList } from '@/components/ui/validation';
import { serverTransferDetails } from '@/lib/analytics';
import { aggregateReportedGuests } from '@/lib/guest-count';
import { SaveCelebration } from '@/components/ui/save-celebration';
import { usd } from '@/lib/money';
import { supportCashAdjustment, withSupportCashMode } from '@/lib/support-cash-mode';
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
  const sectionIds = ['checkouts', 'payouts', 'daily'] as const;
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
            {state.supportCashMode === 'whole' && result.errors.some(error => /whole-dollar support|Rounded support tipouts/.test(error)) &&
              <Button variant="outline" onClick={() => onChange(withSupportCashMode(state, 'exact'))}>Use Exact total</Button>}
          </CardContent>
        </Card>
        <WorkspaceDisclosure
          title="Daily support breakdown" icon={FileText}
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
  const outletsById = new Map(result.employees.filter(employee => employee.role === 'bartender').map(employee => [employee.id, employee.outlet]));
  const outletFor = (id: string) => outletsById.get(id);
  const byServer = <T extends { serverId: string }>(items: readonly T[], id: string) =>
    items.filter(item => item.serverId === id);

  const reportsById = new Map(state.servers.map(report => [report.id, report]));
  const guests = aggregateReportedGuests(state.servers);
  const guestTotal = guests.total === null ? 'Guests: —' : `${guests.total.toLocaleString('en-US')} guests`;
  const serverIds = result.servers.map(server => server.id);
  const settlementOnlyIds = new Set(state.settlementOnlyServers?.map(server => server.id));
  const allExpanded = allDisclosuresExpanded(serverIds, expandedServerIds);
  const detailScope = nestedDisclosureScope<string, string>(sectionIds, expandedSections, 'checkouts', serverIds, expandedServerIds);

  return (
    <div className="settlement-workspace">
      <div className="settlement-toolbar no-print">
        <div className="settlement-actions">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Print / PDF
          </Button>
          <Button variant="outline" onClick={onExport}>
            <Share2 size={16} aria-hidden="true" /> Share / Export
          </Button>
        </div>
      </div>

      <section className="settlement-details-group" aria-label="Settlement details">
      <div className="settlement-section-controls no-print">
        <h2><Layers className="theme-section-icon" aria-hidden="true" />Settlement details</h2>
        <BulkDisclosureActions label="Settlement sections and server receipts" ids={detailScope.ids} expanded={detailScope.expanded}
          onExpandAll={() => { setExpandedSections(new Set(sectionIds)); setExpandedServerIds(new Set(serverIds)); }}
          onCloseAll={() => { setExpandedSections(new Set()); setExpandedServerIds(new Set()); }} />
      </div>
      <WorkspaceDisclosure title="Server tipout breakdown" icon={UsersRound} description={`${result.servers.length} servers · ${guestTotal} · ${usd(result.servers.reduce((sum, server) => sum + server.supportPaidCents + server.transferOutCents, 0))} total outgoing`}
        className="settlement-checkouts" open={expandedSections.has('checkouts')} onToggle={() => toggleSection('checkouts')}
        action={expandedSections.has('checkouts') && <BulkDisclosureActions label="Tipout breakdown by server" ids={serverIds} expanded={expandedServerIds}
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
                report={reportsById.get(server.id)}
                assignments={byServer(result.assignments, server.id)}
                {...serverTransferDetails(result.transfers, server.id)}
                nameFor={nameFor}
                outletFor={outletFor}
                showHours={state.serverSplit === 'hours'}
                settlementOnly={settlementOnlyIds.has(server.id)}
                expanded={expandedServerIds.has(server.id)}
                onToggle={() => setExpandedServerIds(current => toggleDisclosure(current, server.id))}
              />
            </WorkspaceGridItem>
          ))}
        </WorkspaceGrid>
        <div className="summary-lines settlement-payout-total">
          <SettlementLine label="Total actual server settlement" amountCents={result.totals.serverPoolCents} emphasis />
        </div>
      </WorkspaceDisclosure>

      <WorkspaceDisclosure
        title="Support payout checklist" icon={ListChecks}
        description={`${new Set(result.assignments.map(a => a.employeeId)).size} support · ${result.assignments.length} payments · ${usd(result.totals.supportCents)} total${state.supportCashMode === 'whole' ? ' · Rounded up +' + usd(supportCashAdjustment(result)) : ''}`}
        open={expandedSections.has('payouts')}
        onToggle={() => toggleSection('payouts')}
      >
        <SupportPayoutChecklist assignments={result.assignments} outletFor={outletFor} />
        <div className="settlement-payout-total summary-lines">
          <SettlementLine label="Total support paid" amountCents={result.totals.supportCents} emphasis />
        </div>
      </WorkspaceDisclosure>

      <WorkspaceDisclosure
        title="Full daily report" icon={FileText}
        description="Tea, cocktail and support totals"
        open={expandedSections.has('daily')}
        onToggle={() => toggleSection('daily')}
      >
        {dailyReport}
      </WorkspaceDisclosure>
      </section>
      <div className="settlement-toolbar settlement-save-footer no-print">
        <div className="settlement-status">
          <CheckCircle2 size={19} aria-hidden="true" />
          <div>
            <strong>Balanced settlement</strong>
            <small>{result.servers.length} servers · {result.assignments.length} support payments</small>
          </div>
        </div>
        {saved?.state === state && <SaveCelebration key={saved.sequence} />}
        <Button onClick={async () => { if (await onFinalize()) setSaved(current => ({ state, sequence: (current?.sequence ?? 0) + 1 })); }}>Save settlement</Button>
      </div>
    </div>
  );
}
