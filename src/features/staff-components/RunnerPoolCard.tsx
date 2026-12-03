import { confirmAction } from '@/lib/confirmation';
import type { Dispatch, SetStateAction, ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, MoneyField } from '@/components/ui/field';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { LocationErrors } from '@/components/ui/validation';
import { supportFieldId } from '@/lib/validation-targets';
import { addAndFocus, entryId } from '@/components/ui/entry-focus';
import { newSupport } from '@/lib/defaults';
import { removeRosterSupport } from '@/lib/attendance';
import { inputDollars, usd } from '@/lib/money';
import { runnerEligibility, runnerHours } from '@/lib/runner-pools';
import { addSupportEmployee, updateSupportEmployee, withRunnerPoolEmployee, withRunnerTeaHours, withSplitByHours, runnerTeaByHours } from '@/lib/service-updates';
import { activeSupportRate, formattedRate } from '@/lib/support-rates';
import { SupportRateEditor } from './SupportRateEditor';
import './runner-pool-card.css';

interface Props {
  state:ServiceState; result:Settlement; onChange:Dispatch<SetStateAction<ServiceState>>;
  percentage:string; hasOverride:boolean; onPercentageChange:(v:string)=>void;
  onApplyPercentage:(v:string)=>void; onResetPercentage:()=>void; footerNavigation:ReactNode;
}
export function RunnerPoolCard({state,result,onChange,percentage,hasOverride,onPercentageChange,onApplyPercentage,onResetPercentage,footerNavigation}:Props) {
  const t=result.totals;
  const people=state.support.filter(person=>person.role==='runner');
  const actual=result.employees.filter(person=>person.role==='runner').reduce((sum,person)=>sum+person.actualCents,0);
  const teaHours=runnerTeaByHours(state), foodHours=state.supportSplitByHours.runner;
  const editPool=(id:string,changes:Partial<SupportEmployee>)=>onChange(current=>withRunnerPoolEmployee(current,id,changes));
  return <section className="support-role-card runner-pool-card" aria-labelledby="support-title-runner">
    <h2 className="support-title" id="support-title-runner" tabIndex={-1}>Food runners</h2>
    <LocationErrors id="support-title-runner"/>
    <div className="runner-pool-summary">
      <div><small>Cocktail food sales</small><strong>{usd(t.foodCents)}</strong></div>
      <div><small>Cocktail tipout · {formattedRate(activeSupportRate(state,'runner'))}</small><strong>{usd(t.runnerFoodPoolCents)}</strong></div>
      <div><small>Tea & caviar items</small><strong>{t.runnerTeaQty} items</strong></div>
      <div><small>Tea tipout · $0.30 each</small><strong>{usd(t.runnerTeaPoolCents)}</strong></div>
      <div className="runner-pool-total"><span>Total calculated pool</span><strong>{usd(t.runnerPoolCents)}</strong></div>
    </div>
    <SupportRateEditor role="runner" percentage={percentage} defaultPercentage="5" hasOverride={hasOverride} compact liveRate
      onPercentageChange={onPercentageChange} onApplyPercentage={onApplyPercentage} onResetPercentage={onResetPercentage}/>
    <h3>Split tipouts</h3>
    <div className="runner-pool-method">
      <CheckboxField label="Tea by hours" checked={teaHours} onChange={event=>onChange(current=>withRunnerTeaHours(current,event.target.checked))}/>
      <CheckboxField label="Cocktail by hours" checked={foodHours} onChange={event=>onChange(current=>withSplitByHours(current,'runner',event.target.checked))}/>
    </div>
    <small className="runner-split-hint">Unchecked = equal split among selected runners.</small>
    <h3>Food runner assignments</h3>
    {people.map(person=>{
      const calculated=result.employees.find(item=>item.id===person.id);
      return <div className="runner-pool-person" key={person.id}>
        <div className="runner-pool-name"><Field id={entryId('support',person.id)} label="Name" value={person.name} onChange={event=>onChange(current=>updateSupportEmployee(current,person.id,{name:event.target.value}))}/><Button size="sm" variant="ghost" aria-label={'Remove '+(person.name||'runner')} onClick={async()=>{if(await confirmAction('Remove this runner?', { title: 'Remove runner?', confirmLabel: 'Remove runner' })) onChange(current=>removeRosterSupport(current,person.id));}}><Trash2 size={18}/></Button></div>
        <div id={supportFieldId(person.id,'eligibility')} tabIndex={-1} className="runner-pool-eligibility">
          {(['tea','food'] as const).map(pool=>{
            const checked=runnerEligibility(person,pool);
            const hours=pool==='tea'?teaHours:foodHours;
            return <div className="runner-pool-work" key={pool}>
              <CheckboxField label={pool==='tea'?'Tea':'Cocktail food'} checked={checked} onChange={event=>editPool(person.id,pool==='tea'?{runnerTeaEligible:event.target.checked}:{runnerFoodEligible:event.target.checked})}/>
              {checked&&hours&&<Field id={supportFieldId(person.id,pool+'Hours')} label={pool==='tea'?'Tea hours':'Food hours'} inputMode="decimal" value={runnerHours(person,pool)} onChange={event=>editPool(person.id,pool==='tea'?{runnerTeaHours:event.target.value}:{runnerFoodHours:event.target.value})}/>}
              <strong>{usd(pool==='tea'?calculated?.runnerTeaCents??0:calculated?.runnerFoodCents??0)}</strong>
            </div>;
          })}
        </div>
        <LocationErrors id={supportFieldId(person.id,'eligibility')}/>
        <MoneyField id={supportFieldId(person.id,'payout')} label="Total payout" value={person.override} calculatedValue={inputDollars(calculated?.actualCents??0)} onValueChange={value=>onChange(current=>updateSupportEmployee(current,person.id,{override:value}))}/>
        {person.override.trim()&&<small>Manual total · calculated pool shares shown above.</small>}
      </div>;
    })}
    <Button variant="outline" onClick={()=>{const person=newSupport('runner');addAndFocus(()=>onChange(current=>addSupportEmployee(current,person)),entryId('support',person.id));}}><Plus size={16}/> Add food runner</Button>
    <div className="support-payout-footer"><strong>Total payout</strong><strong>{usd(actual)}</strong></div>
    {footerNavigation}
  </section>;
}
