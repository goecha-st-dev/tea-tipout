type Operator = '+' | '-' | '×' | '÷';
export interface CalculatorState {
  display: string;
  accumulator: number | null;
  operator: Operator | null;
  fresh: boolean;
}
export const initialCalculator: CalculatorState = { display:'0', accumulator:null, operator:null, fresh:true };
const format = (value:number) => Number.isFinite(value) ? String(Number(value.toPrecision(12))) : 'Error';
const calculate = (left:number,right:number,operator:Operator):number => {
  switch(operator) {
    case '+': return left+right;
    case '-': return left-right;
    case '×': return left*right;
    case '÷': return right===0 ? NaN : left/right;
  }
};
const errorState = ():CalculatorState => ({...initialCalculator,display:'Error'});

/** Standalone arithmetic only: no dynamic evaluation and no service data writes. */
export function calculatorKey(state:CalculatorState,key:string):CalculatorState {
  if(key==='C') return {...initialCalculator};
  if(state.display==='Error') state={...initialCalculator};
  const display=state.display;
  if(/^\d$/.test(key)) {
    const next=state.fresh||display==='0' ? key : display==='-0' ? '-'+key : display+key;
    return next.replace(/[-.]/g,'').length>12 ? state : {...state,display:next,fresh:false};
  }
  if(key==='.') {
    if(state.fresh) return {...state,display:'0.',fresh:false};
    return display.includes('.') ? state : {...state,display:display+'.'};
  }
  if(key==='±') return {...state,display:display.startsWith('-') ? display.slice(1) : '-'+display,fresh:false};
  if(key==='⌫') {
    if(state.fresh) return state;
    const next=display.slice(0,-1);
    return {...state,display:next===''||next==='-' ? '0' : next};
  }
  if(key==='%') {
    const current=Number(display);
    const value=state.accumulator!==null&&(state.operator==='+'||state.operator==='-')
      ? state.accumulator*current/100 : current/100;
    const next=format(value);
    return next==='Error' ? errorState() : {...state,display:next,fresh:false};
  }
  if(key==='=' || ['+','-','×','÷'].includes(key)) {
    if(key==='=' && (state.accumulator===null||state.operator===null||state.fresh)) return state;
    const current=Number(display);
    const value=state.accumulator!==null&&state.operator!==null&&!state.fresh
      ? calculate(state.accumulator,current,state.operator) : current;
    const next=format(value);
    if(next==='Error') return errorState();
    return key==='='
      ? {display:next,accumulator:null,operator:null,fresh:true}
      : {display:next,accumulator:Number(next),operator:key as Operator,fresh:true};
  }
  return state;
}
