import { Plus, Trash2, Wine, ReceiptText } from 'lucide-react';
import { newId, newServer } from '@/lib/defaults';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';

interface Props { state: ServiceState; onChange: (value: ServiceState) => void }
export function Reports({ state, onChange }: Props) {
  const editServer = (id: string, values: Partial<ServerReport>) => onChange({ ...state, servers: state.servers.map(s => s.id === id ? { ...s, ...values } : s) });
  const editExcluded = (id: string, drink: string, amount: string) => onChange({ ...state, servers: state.servers.map(s => s.id === id ? { ...s, excludedSales: { ...s.excludedSales, [drink]: amount } } : s) });
  return <div className="space-y-4">
    <Card><CardHeader><div><CardTitle><Wine className="inline-icon"/> Excluded tea-made cocktails</CardTitle><p>Deduct these sales before calculating the 5% bartender pool. Add other excluded cocktails when needed.</p></div></CardHeader>
      <CardContent><div className="preset-grid">{state.drinks.map((drink, i) => <div className="preset-row" key={drink.id}>
        <Field label={`Cocktail ${i + 1}`} value={drink.name} onChange={e => onChange({ ...state, drinks: state.drinks.map(d => d.id === drink.id ? { ...d, name: e.target.value } : d) })}/>
        <Button variant="ghost" aria-label={`Remove ${drink.name}`} onClick={() => onChange({ ...state, drinks: state.drinks.filter(x => x.id !== drink.id) })}><Trash2 size={16}/></Button>
      </div>)}</div>
      <Button variant="outline" size="sm" onClick={() => onChange({ ...state, drinks: [...state.drinks, { id: newId(), name: 'New cocktail' }] })}><Plus size={15}/> Add cocktail</Button></CardContent>
    </Card>
    {state.servers.map((server, index) => <Card key={server.id}>
      <CardHeader><div><CardTitle><ReceiptText className="inline-icon"/> Server {index + 1} report</CardTitle><p>Enter amounts from this server's POS report. Exclude cash tips.</p></div>
      <Button variant="ghost" aria-label={`Remove ${server.name}`} disabled={state.servers.length <= 1} onClick={() => onChange({ ...state, servers: state.servers.filter(s => s.id !== server.id) })}><Trash2 size={17}/></Button></CardHeader>
      <CardContent><div className="form-grid">
        <Field label="Server name" value={server.name} onChange={e => editServer(server.id, { name: e.target.value })}/>
        <Field label="Reported card tips" value={server.reportedTips} adornment="$" inputMode="decimal" placeholder="0.00" onChange={e => editServer(server.id, { reportedTips: e.target.value })}/>
        <Field label="Net sales" value={server.netSales} adornment="$" inputMode="decimal" placeholder="0.00" onChange={e => editServer(server.id, { netSales: e.target.value })}/>
        <Field label="Total food sales" value={server.foodSales} adornment="$" inputMode="decimal" placeholder="0.00" onChange={e => editServer(server.id, { foodSales: e.target.value })}/>
        <Field label="Total liquor sales" value={server.liquorSales} adornment="$" inputMode="decimal" placeholder="0.00" onChange={e => editServer(server.id, { liquorSales: e.target.value })}/>
        <Field label="Signature tea item quantity" value={server.signatureQty} inputMode="numeric" placeholder="0" onChange={e => editServer(server.id, { signatureQty: e.target.value })}/>
        <Field label="Signature tea item sales (included in food)" value={server.signatureSales} adornment="$" inputMode="decimal" placeholder="0.00" onChange={e => editServer(server.id, { signatureSales: e.target.value })}/>
        <Field label="Server shift hours (optional split)" value={server.hours} inputMode="decimal" onChange={e => editServer(server.id, { hours: e.target.value })}/>
      </div>{state.drinks.length > 0 && <div className="sub-panel"><h3>Excluded cocktail sales for {server.name || `Server ${index + 1}`}</h3><div className="form-grid">{state.drinks.map(d => <Field key={d.id} label={d.name || 'Cocktail'} adornment="$" value={server.excludedSales[d.id] || ''} inputMode="decimal" placeholder="0.00" onChange={e => editExcluded(server.id, d.id, e.target.value)}/>)}</div></div>}</CardContent>
    </Card>)}
    <Button variant="outline" onClick={() => onChange({ ...state, servers: [...state.servers, newServer(`Server ${state.servers.length + 1}`)] })}><Plus size={16}/> Add server</Button>
  </div>;
}
