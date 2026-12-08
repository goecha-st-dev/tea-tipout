import { confirmAction } from '@/lib/confirmation';
import type { Dispatch, SetStateAction, ReactNode } from 'react';
import { Trash2, Utensils } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { EditableWorkspaceGrid, type EditableGridColumn } from '@/components/ui/workspace-grid';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { LocationErrors } from '@/components/ui/validation';
import { supportFieldId } from '@/lib/validation-targets';
import { entryId } from '@/components/ui/entry-focus';
import { removeRosterSupport } from '@/lib/attendance';
import { usd } from '@/lib/money';
import { runnerEligibility, runnerHours } from '@/lib/runner-pools';
import { updateSupportEmployee, withRunnerPoolEmployee, withRunnerTeaHours, withSplitByHours, runnerTeaByHours } from '@/lib/service-updates';
import { activeSupportRate, formattedRate, signatureRunnerSalesCents } from '@/lib/support-rates';
import { EmployeeAddControl } from '../InlineEmployeePicker';
import type { SupportPayoutMode } from '@/lib/support-payout-edits';
import { SupportPayoutField, SupportPayoutModeControl, SupportPoolSummary } from './SupportPayoutField';
import { SupportRateEditor } from './SupportRateEditor';
import './runner-pool-card.css';

interface Props {
  payoutMode:SupportPayoutMode; onPayoutModeChange:(mode:SupportPayoutMode)=>void; canRedistribute:boolean; reserveCents:number; onPayoutCommit:(id:string,value:string)=>void;
  effectivePercentage:string;
  state:ServiceState; result:Settlement; onChange:Dispatch<SetStateAction<ServiceState>>;
  percentage:string; hasOverride:boolean; onPercentageChange:(v:string)=>void;
  onApplyPercentage:(v:string)=>void; onResetPercentage:()=>void; footerNavigation:ReactNode;
}
export function RunnerPoolCard({state,result,onChange,payoutMode,onPayoutModeChange,canRedistribute,reserveCents,onPayoutCommit,effectivePercentage,percentage,hasOverride,onPercentageChange,onApplyPercentage,onResetPercentage,footerNavigation}:Props) {
  const t=result.totals;
  const people=state.support.filter(person=>person.role==='runner');
  const actual=result.employees.filter(person=>person.role==='runner').reduce((sum,person)=>sum+person.actualCents,0);
  const teaHours=runnerTeaByHours(state), foodHours=state.supportSplitByHours.runner;
  const editPool=(id:string,changes:Partial<SupportEmployee>)=>onChange(current=>withRunnerPoolEmployee(current,id,changes));
  const calculatedById = new Map(result.employees.map(person=>[person.id,person]));
  const columns: EditableGridColumn<SupportEmployee>[] = [
    { key:'name',label:'Name',width:'minmax(0,1fr)',render:person=><Field id={entryId('support',person.id)} label={`Name for ${person.name || 'runner'}`} value={person.name} onChange={event=>onChange(current=>updateSupportEmployee(current,person.id,{name:event.target.value}))}/> },
    { key:'payout',label:'Payout',width:'minmax(5.9rem,.95fr)',align:'end',render:person=><SupportPayoutField id={supportFieldId(person.id,'payout')} label={`Total payout for ${person.name || 'runner'}`} amountCents={calculatedById.get(person.id)?.actualCents??0} onCommit={value=>onPayoutCommit(person.id,value)}/> },
    { key:'remove',label:'',width:'44px',align:'center',render:person=><Button className="editable-grid-remove" size="sm" variant="ghost" aria-label={'Remove '+(person.name||'runner')} onClick={async()=>{if(await confirmAction('Remove this runner?', { title: 'Remove runner?', confirmLabel: 'Remove runner' })) onChange(current=>removeRosterSupport(current,person.id));}}><Trash2 size={16} aria-hidden="true"/></Button> },
  ];
  return <section className="support-role-card runner-pool-card" aria-labelledby="support-title-runner">
    <div className="support-live-header">
      <h2 className="support-title" id="support-title-runner" tabIndex={-1}><Utensils className="theme-section-icon" aria-hidden="true" />Food runners</h2>
      <SupportPoolSummary poolCents={actual+reserveCents} rate={effectivePercentage} rateLabel="Cocktail rate"/>
    </div>
    <LocationErrors id="support-title-runner"/>
    <details className="runner-calculation-details">
      <summary><span>Tea <strong>{usd(t.runnerTeaPoolCents)}</strong> · Food <strong>{usd(t.runnerFoodPoolCents)}</strong></span><span>Details</span></summary>
      <div className="runner-pool-summary">
      <div><small>Cocktail food sales</small><strong>{usd(t.foodCents)}</strong></div>
      <div><small>Calculated cocktail tipout · {formattedRate(activeSupportRate(state,'runner'))}</small><strong>{usd(t.runnerFoodPoolCents)}</strong></div>
      <div><small>Tea &amp; caviar · {t.runnerTeaQty} × $30</small><strong>{usd(signatureRunnerSalesCents(t.runnerTeaQty))}</strong></div>
      <div><small>Tea item tipout · 3%</small><strong>{usd(t.runnerTeaPoolCents)}</strong></div>
      <div className="runner-pool-total"><span>Total calculated pool</span><strong>{usd(t.runnerPoolCents)}</strong></div>
      </div>
    </details>
    <SupportRateEditor role="runner" percentage={percentage} defaultPercentage="5" hasOverride={hasOverride} compact liveRate
      onPercentageChange={onPercentageChange} onApplyPercentage={onApplyPercentage} onResetPercentage={onResetPercentage}/>
    <div className="runner-pool-method">
      <CheckboxField label="Tea by hours" checked={teaHours} onChange={event=>onChange(current=>withRunnerTeaHours(current,event.target.checked))}/>
      <CheckboxField label="Food by hours" checked={foodHours} onChange={event=>onChange(current=>withSplitByHours(current,'runner',event.target.checked))}/>
    </div>
    {people.length > 0 && <SupportPayoutModeControl mode={payoutMode} onChange={onPayoutModeChange}
      equalPay={state.supportKeepEqual?.runner} canRedistribute={canRedistribute} reserveCents={reserveCents} />}
    <EditableWorkspaceGrid items={people} columns={columns} label="Food runner payouts" rowLabel={person=>`Payout details for ${person.name || 'runner'}`}
      renderDetails={person=>{
        const calculated=calculatedById.get(person.id);
        return <div className="runner-pool-details">
        <div id={supportFieldId(person.id,'eligibility')} tabIndex={-1} className="runner-pool-eligibility">
          {(['tea','food'] as const).map(pool=>{
            const checked=runnerEligibility(person,pool);
            const hours=pool==='tea'?teaHours:foodHours;
            return <div className="runner-pool-work" data-hour-entry={checked&&hours} key={pool}>
              <CheckboxField label={pool==='tea'?'Tea':'Food'} aria-label={`${pool==='tea'?'Tea':'Cocktail food'} for ${person.name || 'runner'}`} checked={checked} onChange={event=>editPool(person.id,pool==='tea'?{runnerTeaEligible:event.target.checked}:{runnerFoodEligible:event.target.checked})}/>
              {checked&&hours&&<Field id={supportFieldId(person.id,pool+'Hours')} label={pool==='tea'?'Tea hours':'Food hours'} adornment="h" inputMode="decimal" value={runnerHours(person,pool)} onChange={event=>editPool(person.id,pool==='tea'?{runnerTeaHours:event.target.value}:{runnerFoodHours:event.target.value})}/>}
              <strong>{usd(pool==='tea'?calculated?.runnerTeaCents??0:calculated?.runnerFoodCents??0)}</strong>
            </div>;
          })}
        </div>
        <LocationErrors id={supportFieldId(person.id,'eligibility')}/>
        {person.override.trim()&&<small>Manual total · formula shares shown.</small>}
      </div>;
    }} />
    <EmployeeAddControl state={state} role="runner" onChange={onChange} />
    {footerNavigation}
  </section>;
}
