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
import { runnerEligibility, runnerHours, upgradeRunnerPools } from '@/lib/runner-pools';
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
      <div><small>{state.runnerPoolsV2?'Tea & caviar items':'Signature tea items'}</small><strong>{t.runnerTeaQty} items</strong></div>
      <div><small>Tea tipout · $0.30 each</small><strong>{usd(t.runnerTeaPoolCents)}</strong></div>
      <div className="runner-pool-total"><span>Total calculated pool</span><strong>{usd(t.runnerPoolCents)}</strong></div>
    </div>
    {!state.runnerPoolsV2 && <div className="runner-legacy-note"><strong>Older service rules</strong><small>Update to independent hours and include separately reported caviar. This can change calculated payouts.</small><Button size="sm" onClick={()=>{if(window.confirm('Use independent runner pools and include caviar? Review calculated payouts after updating.')) onChange(upgradeRunnerPools);}}>Use new runner rules</Button></div>}
    <SupportRateEditor role="runner" percentage={percentage} defaultPercentage="5" hasOverride={hasOverride} compact liveRate
      onPercentageChange={onPercentageChange} onApplyPercentage={onApplyPercentage} onResetPercentage={onResetPercentage}/>
    <h3>Split method</h3>
    {(['tea','food'] as const).map(pool=><div className="runner-pool-method" key={pool}>
      <strong>{pool==='tea'?'Tea':'Cocktail food'}</strong>
      <div role="group" aria-label={pool+' split method'}>{[false,true].map(hours=><Button key={String(hours)} size="sm" variant={(pool==='tea'?teaHours:foodHours)===hours?'default':'outline'} aria-pressed={(pool==='tea'?teaHours:foodHours)===hours} onClick={()=>onChange(current=>pool==='tea'?withRunnerTeaHours(current,hours):withSplitByHours(current,'runner',hours))}>{hours?'By hours':'Equal'}</Button>)}</div>
    </div>)}
    <h3>Food runner assignments</h3>
    {people.map(person=>{
      const calculated=result.employees.find(item=>item.id===person.id);
      return <div className="runner-pool-person" key={person.id}>
        <div className="runner-pool-name"><Field id={entryId('support',person.id)} label="Name" value={person.name} onChange={event=>onChange(current=>updateSupportEmployee(current,person.id,{name:event.target.value}))}/><Button size="sm" variant="ghost" aria-label={'Remove '+(person.name||'runner')} onClick={()=>{if(window.confirm('Remove this runner?')) onChange(current=>removeRosterSupport(current,person.id));}}><Trash2 size={18}/></Button></div>
        <div id={supportFieldId(person.id,'eligibility')} tabIndex={-1} className="runner-pool-eligibility">
          {(['tea','food'] as const).map(pool=>{
            const checked=runnerEligibility(person,pool);
            const hours=pool==='tea'?teaHours:foodHours;
            return <div className="runner-pool-work" key={pool}>
              <CheckboxField label={pool==='tea'?'Tea':'Cocktail food'} checked={checked} disabled={!state.runnerPoolsV2} onChange={event=>editPool(person.id,pool==='tea'?{runnerTeaEligible:event.target.checked}:{runnerFoodEligible:event.target.checked})}/>
              {checked&&hours&&<Field id={supportFieldId(person.id,state.runnerPoolsV2?pool+'Hours':pool==='tea'||!teaHours?'hours':'legacyFoodHours')} label={pool==='tea'?'Tea hours':'Food hours'} inputMode="decimal" value={runnerHours(person,pool)} onChange={event=>state.runnerPoolsV2?editPool(person.id,pool==='tea'?{runnerTeaHours:event.target.value}:{runnerFoodHours:event.target.value}):editPool(person.id,{eligibleHours:event.target.value})}/>}
              {state.runnerPoolsV2&&<strong>{usd(pool==='tea'?calculated?.runnerTeaCents??0:calculated?.runnerFoodCents??0)}</strong>}
            </div>;
          })}
        </div>
        <LocationErrors id={supportFieldId(person.id,'eligibility')}/>
        {!state.runnerPoolsV2&&<CheckboxField label="Tea only" checked={person.runnerTeaOnly??false} onChange={event=>editPool(person.id,{runnerTeaOnly:event.target.checked})}/>}
        <MoneyField id={supportFieldId(person.id,'payout')} label="Total payout" value={person.override} calculatedValue={inputDollars(calculated?.actualCents??0)} onValueChange={value=>onChange(current=>updateSupportEmployee(current,person.id,{override:value}))}/>
        {person.override.trim()&&<small>Manual total · calculated pool shares shown above.</small>}
      </div>;
    })}
    <Button variant="outline" onClick={()=>{const person=newSupport('runner');addAndFocus(()=>onChange(current=>addSupportEmployee(current,person)),entryId('support',person.id));}}><Plus size={16}/> Add food runner</Button>
    <div className="support-payout-footer"><strong>Total payout</strong><strong>{usd(actual)}</strong></div>
    {footerNavigation}
  </section>;
}
