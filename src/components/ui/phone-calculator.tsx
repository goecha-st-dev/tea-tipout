import { useState, type RefObject } from 'react';
import { Calculator, X, Copy, Delete } from 'lucide-react';
import { Button } from './button';
import { calculatorKey, initialCalculator } from '@/lib/calculator';
import { toast } from 'sonner';
import './phone-calculator.css';

const keys = ['C','±','%','÷','7','8','9','×','4','5','6','-','1','2','3','+','0','.','='];
const names:Record<string,string> = {'C':'Clear','±':'Change sign','%':'Percent','÷':'Divide','×':'Multiply','-':'Subtract','+':'Add','.':'Decimal point','=':'Equals'};

export function PhoneCalculator({ dialogRef }: { dialogRef: RefObject<HTMLDialogElement | null> }) {
  const [state,setState]=useState(initialCalculator);
  const press=(key:string)=>setState(current=>calculatorKey(current,key));
  const copy=async()=>{
    try {
      if (!navigator.clipboard || state.display==='Error') throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(state.display);
      toast.success('Calculator result copied');
    } catch { toast.error('Unable to copy calculator result.'); }
  };
  return <dialog ref={dialogRef} className="phone-calculator-dialog no-print" aria-labelledby="phone-calculator-title"
    onKeyDown={event=>{
      const key=event.key==='*'?'×':event.key==='/'?'÷':event.key==='Backspace'?'⌫':event.key==='Delete'?'C':event.key;
      if(keys.includes(key)||key==='⌫'||(key==='Enter'&&!(event.target instanceof HTMLButtonElement))){
        event.preventDefault();press(key==='Enter'?'=':key);
      }
    }}>
    <div className="phone-calculator-heading">
      <Calculator size={24} aria-hidden="true" />
      <h2 id="phone-calculator-title">Calculator</h2>
      <Button variant="ghost" size="sm" aria-label="Close calculator" onClick={() => dialogRef.current?.close()}><X size={20} aria-hidden="true" /></Button>
    </div>
    <div className="calculator-display">
      <small>{state.operator ? state.accumulator+' '+state.operator : 'Result'}</small>
      <output aria-live="polite" aria-atomic="true">{state.display}</output>
    </div>
    <div className="calculator-utilities">
      <Button variant="outline" size="sm" disabled={state.display==='Error'} onClick={()=>void copy()}><Copy size={16} aria-hidden="true"/> Copy</Button>
      <Button variant="outline" size="sm" aria-label="Backspace" onClick={()=>press('⌫')}><Delete size={19} aria-hidden="true"/></Button>
    </div>
    <div className="calculator-keys" role="group" aria-label="Calculator keypad">
      {keys.map(key=><button key={key} type="button" className={'calculator-key'+(key==='0'?' calculator-zero':'')+(['+','-','×','÷','='].includes(key)?' calculator-operator':'')}
        aria-label={names[key]??key} aria-pressed={['+','-','×','÷'].includes(key)?state.operator===key:undefined} onClick={()=>press(key)}>{key}</button>)}
    </div>
  </dialog>;
}
