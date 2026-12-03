import { Printer, FileDown, AlertCircle, CheckCircle2 } from 'lucide-react';
import { usd } from '@/lib/money';
import { supportToServerTipsRatio } from '@/lib/analytics';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { downloadText, settlementCsv } from '@/lib/storage';
import { ServiceTotals } from './settlement-components/ServiceTotals';
import { ServerSettlementCard } from './settlement-components/ServerSettlementCard';
import { SettlementLine } from './settlement-components/SettlementLine';
import './settlement-components/service-totals.css';
interface Props { state: ServiceState; result: Settlement; onChange: (state: ServiceState) => void; onFinalize: () => void }
export function Results({ state, result, onChange, onFinalize }: Props) {
  if (result.errors.length) {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle><AlertCircle className="inline-icon"/> Resolve report errors first</CardTitle></CardHeader>
          <CardContent>
            <p>The settlement cannot be finalized or exported until these issues are resolved.</p>
            <ul className="errors">{result.errors.map((error, i) => <li key={i}>{error}</li>)}</ul>
          </CardContent>
        </Card>
        <ServiceTotals state={state} result={result} onChange={onChange} />
      </div>
    );
  }
  const names = new Map(result.servers.map(server => [server.id, server.name]));
  const nameFor = (id: string) => names.get(id) ?? 'Server';
  const byServer = <T extends { serverId: string }>(items: readonly T[], id: string) =>
    items.filter(item => item.serverId === id);

  return <div className="space-y-4">
    <Card className="no-print"><CardHeader><div><CardTitle><CheckCircle2 className="inline-icon"/> Balanced settlement</CardTitle><p>Support payouts are assigned to at most two servers per recipient. Transfers balance take-home amounts.</p></div></CardHeader>
      <CardContent><div className="action-row"><Button onClick={onFinalize}>Save finalized settlement</Button>
        <Button variant="outline" onClick={() => window.print()}><Printer size={15}/> Print / PDF</Button>
        <Button variant="outline" onClick={() => downloadText(`tea-tipout-${state.date}.csv`, settlementCsv(state, result), 'text/csv')}><FileDown size={15}/> Export CSV</Button></div>
        <p className="fineprint">Pay transfers before support tipouts if a server needs an incoming transfer to cover an assigned payout. The app does not move money.</p></CardContent>
    </Card>
    <Card><CardHeader><CardTitle>Pool summary · {state.date}</CardTitle></CardHeader><CardContent>
      <div className="summary-lines">
        <SettlementLine label="Total net sales (all servers)" amountCents={result.totals.salesCents} />
        <SettlementLine label="Total credit-card tips" amountCents={result.totals.tipsCents} />
        <SettlementLine label="Actual support tipouts" amountCents={result.totals.supportCents} prefix="−" />
        <div><span>Support as % of reported server tips</span><strong>{supportToServerTipsRatio(result.totals.supportCents, result.totals.tipsCents)}</strong></div>
        <SettlementLine label="Server take-home pool" amountCents={result.totals.serverPoolCents} emphasis />
      </div></CardContent></Card>
    <div className="report-grid">
      {result.servers.map(server => (
        <ServerSettlementCard
          key={server.id}
          server={server}
          assignments={byServer(result.assignments, server.id)}
          incoming={result.transfers.filter(transfer => transfer.toId === server.id)}
          outgoing={result.transfers.filter(transfer => transfer.fromId === server.id)}
          nameFor={nameFor}
          showHours={state.serverSplit === 'hours'}
        />
      ))}
    </div>
    <Card><CardHeader><CardTitle>Support payout checklist</CardTitle></CardHeader><CardContent><div className="summary-lines">
      {result.assignments.map(a => <div key={`${a.employeeId}-${a.serverId}`}><span>{a.employeeName} <small>({a.role}, paid by {a.serverName})</small></span><strong>{usd(a.cents)}</strong></div>)}
      <div className="sum-emphasis"><span>Total support paid</span><strong>{usd(result.totals.supportCents)}</strong></div>
    </div></CardContent></Card>
    <ServiceTotals state={state} result={result} onChange={onChange} />
  </div>;
}
