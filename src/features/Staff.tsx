import { Plus, Trash2 } from 'lucide-react';
import { roleName, ROLE_ORDER, newSupport } from '@/lib/defaults';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Choice } from '@/components/ui/field';
import { usd } from '@/lib/money';


interface Props { state: ServiceState; onChange: (value: ServiceState) => void; result: Settlement }
export function Staff({ state, onChange, result }: Props) {
  const edit = (id: string, values: Partial<SupportEmployee>) => onChange({ ...state, support: state.support.map(s => s.id === id ? { ...s, ...values } : s) });
  const poolByRole = {
    busser: result.totals.busserPoolCents, runner: result.totals.runnerPoolCents,
    bartender: result.totals.bartenderPoolCents, host: result.totals.hostPoolCents,
  };
  return <div className="space-y-4">
    <Card><CardHeader><div><CardTitle>Distribution settings</CardTitle><p>Server take-home is equal by default. Switch to hours only when needed.</p></div></CardHeader>
      <CardContent><div className="form-grid">
        <Choice label="Server payout split" value={state.serverSplit} onChange={e => onChange({ ...state, serverSplit: e.target.value as ServiceState['serverSplit'] })}>
          <option value="equal">Equal take-home for every server</option><option value="hours">Proportional to server hours</option>
        </Choice>
        <Field label="Churchill handoff time (reference)" type="time" value={state.handoffTime} onChange={e => onChange({ ...state, handoffTime: e.target.value })} hint="Record the actual changeover. Enter eligible hours below to calculate payouts."/>
      </div></CardContent>
    </Card>
    {ROLE_ORDER.map(role => <Card key={role}>
      <CardHeader><div><CardTitle>{roleName[role]}</CardTitle><p>{role === 'busser' ? '(Number of bussers + 1)% of net sales, split equally.' : role === 'runner' ? '$0.30 per signature item plus 5% of other food; split by eligible hours.' : role === 'bartender' ? '5% of eligible liquor sales; split by eligible hours across Tavern and Churchill.' : '1% of net sales; split by eligible hours.'}</p></div><div className="pool-value"><small>Formula pool</small><strong>{usd(poolByRole[role])}</strong></div></CardHeader>
      <CardContent>
        {state.support.filter(e => e.role === role).map(employee => {
          const calculated = result.employees.find(x => x.id === employee.id);
          return <div className="staff-row" key={employee.id}>
            <div className="staff-fields">
              <Field label="Employee" value={employee.name} onChange={e => edit(employee.id, { name: e.target.value })}/>
              <Field label="Outlet" value={employee.outlet} placeholder={role === 'bartender' ? 'Ship Tavern / Churchill' : 'Tea Service'} onChange={e => edit(employee.id, { outlet: e.target.value })}/>
              <Field label="Eligible hours" value={employee.eligibleHours} inputMode="decimal" onChange={e => edit(employee.id, { eligibleHours: e.target.value })}/>
              <Field label="Manual payout ($)" value={employee.override} inputMode="decimal" placeholder={calculated ? (calculated.suggestedCents / 100).toFixed(2) : '0.00'} hint="Blank = calculated" onChange={e => edit(employee.id, { override: e.target.value })}/>
            </div>
            <div className="staff-total"><span>Actual {calculated && employee.override.trim() ? '· overridden' : '· calculated'}</span><strong>{usd(calculated?.actualCents ?? 0)}</strong>
              <Button variant="ghost" aria-label={`Remove ${employee.name}`} onClick={() => onChange({ ...state, support: state.support.filter(x => x.id !== employee.id) })}><Trash2 size={16}/></Button></div>
          </div>;
        })}
        <Button variant="outline" size="sm" onClick={() => onChange({ ...state, support: [...state.support, newSupport(role, '', role === 'bartender' ? 'Churchill' : '')] })}><Plus size={15}/> Add {role === 'busser' ? 'busser' : role === 'runner' ? 'food runner' : role === 'bartender' ? 'bartender' : 'host'}</Button>
      </CardContent>
    </Card>)}
  </div>;
}
