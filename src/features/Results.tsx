import { ArrowDownLeft, ArrowUpRight, Printer, FileDown, AlertCircle, CheckCircle2 } from 'lucide-react';
import { usd } from '@/lib/money';
import { checkoutTotals, supportToServerTipsRatio } from '@/lib/analytics';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { downloadText, settlementCsv } from '@/lib/storage';
import { ServiceTotals } from './settlement-components/ServiceTotals';
import './settlement-components/service-totals.css';
interface Props { state: ServiceState; result: Settlement; onChange: (state: ServiceState) => void; onFinalize: () => void }
const nameFor = (s: Settlement, id: string) => s.servers.find(x => x.id === id)?.name ?? 'Server';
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
  return <div className="space-y-4">
    <Card className="no-print"><CardHeader><div><CardTitle><CheckCircle2 className="inline-icon"/> Balanced settlement</CardTitle><p>Support payouts are assigned to at most two servers per recipient. Transfers balance take-home amounts.</p></div></CardHeader>
      <CardContent><div className="action-row"><Button onClick={onFinalize}>Save finalized settlement</Button>
        <Button variant="outline" onClick={() => window.print()}><Printer size={15}/> Print / PDF</Button>
        <Button variant="outline" onClick={() => downloadText(`tea-tipout-${state.date}.csv`, settlementCsv(state, result), 'text/csv')}><FileDown size={15}/> Export CSV</Button></div>
        <p className="fineprint">Pay transfers before support tipouts if a server needs an incoming transfer to cover an assigned payout. The app does not move money.</p></CardContent>
    </Card>
    <Card><CardHeader><CardTitle>Pool summary · {state.date}</CardTitle></CardHeader><CardContent>
      <div className="summary-lines">
        <div><span>Total net sales (all servers)</span><strong>{usd(result.totals.salesCents)}</strong></div>
        <div><span>Total credit-card tips</span><strong>{usd(result.totals.tipsCents)}</strong></div>
        <div><span>Actual support tipouts</span><strong>−{usd(result.totals.supportCents)}</strong></div>
        <div><span>Support as % of reported server tips</span><strong>{supportToServerTipsRatio(result.totals.supportCents, result.totals.tipsCents)}</strong></div>
        <div className="sum-emphasis"><span>Server take-home pool</span><strong>{usd(result.totals.serverPoolCents)}</strong></div>
      </div></CardContent></Card>
    <div className="report-grid">{result.servers.map(server => <Card className="paper" key={server.id}>
      <CardHeader><div><span className="eyebrow">Individual server report</span><CardTitle>{server.name}</CardTitle></div></CardHeader>
      <CardContent><div className="summary-lines">
        <div><span>Reported credit-card tips</span><strong>{usd(server.reportedCents)}</strong></div>
        {result.transfers.filter(t => t.toId === server.id).map((t, i) => <div key={`in-${i}`}><span><ArrowDownLeft size={15}/> Receive from {nameFor(result, t.fromId)}</span><strong>+{usd(t.cents)}</strong></div>)}
        {result.assignments.filter(a => a.serverId === server.id).map(a => <div key={a.employeeId}><span>Pay {a.employeeName} <small>({a.role})</small></span><strong>−{usd(a.cents)}</strong></div>)}
        {result.transfers.filter(t => t.fromId === server.id).map((t, i) => <div key={`out-${i}`}><span><ArrowUpRight size={15}/> Transfer to {nameFor(result, t.toId)}</span><strong>−{usd(t.cents)}</strong></div>)}
        <div><span>Total support tipouts</span><strong>{usd(server.supportPaidCents)}</strong></div>
        <div><span>Total outgoing tipouts</span><strong>{usd(checkoutTotals(server).outgoingCents)}</strong></div>
        <div><span>Report take-home (excludes incoming)</span><strong>{usd(checkoutTotals(server).reportTakeHomeCents)}</strong></div>
        <div className="sum-emphasis"><span>Final take-home</span><strong>{usd(server.takeHomeCents)}</strong></div>
      </div>{state.serverSplit === 'hours' && <p className="fineprint">Allocated using {server.hours} hours.</p>}</CardContent>
    </Card>)}</div>
    <Card><CardHeader><CardTitle>Support payout checklist</CardTitle></CardHeader><CardContent><div className="summary-lines">
      {result.assignments.map(a => <div key={`${a.employeeId}-${a.serverId}`}><span>{a.employeeName} <small>({a.role}, paid by {a.serverName})</small></span><strong>{usd(a.cents)}</strong></div>)}
      <div className="sum-emphasis"><span>Total support paid</span><strong>{usd(result.totals.supportCents)}</strong></div>
    </div></CardContent></Card>
    <ServiceTotals state={state} result={result} onChange={onChange} />
  </div>;
}
