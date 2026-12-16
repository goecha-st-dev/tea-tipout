import { useState } from 'react';
import { ArrowLeft, Calculator, Clock, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CalculatorPanel } from '@/components/ui/phone-calculator';
import { HourlyEditor } from './settlement-components/ServerHoursCalculator';
import './tools-panel.css';

interface Props {
  state: ServiceState;
  onChange: (state: ServiceState) => void;
  onReturn: () => void;
}

export function ToolsPanel({ state, onChange, onReturn }: Props) {
  const [tool, setTool] = useState<'calculator' | 'hourly' | null>(null);
  return <section className="tools-workspace no-print" aria-label="Tools">
    <div className="tools-heading">
      <h2 id="tools-heading-title">{tool === 'hourly' ? 'Hourly server tipout' : tool === 'calculator' ? 'Calculator' : 'Tools'}</h2>
      <Button variant="outline" size="sm" onClick={onReturn}>
        <ArrowLeft size={16} aria-hidden="true" /> Back
      </Button>
    </div>
    {tool === null && <div className="tools-list">
      <Button variant="outline" onClick={() => setTool('calculator')}><Calculator size={21} aria-hidden="true" /> Calculator <ChevronRight size={16} aria-hidden="true" /></Button>
      <Button variant="outline" onClick={() => setTool('hourly')}><Clock size={21} aria-hidden="true" /> Hourly server tipout <ChevronRight size={16} aria-hidden="true" /></Button>
    </div>}
    {tool === 'calculator' && <CalculatorPanel titleId="tools-heading-title" hideHeading onCopied={onReturn} />}
    {tool === 'hourly' && (state.servers.length ? <HourlyEditor state={state} onChange={onChange} onClose={onReturn} /> : <p>Add servers first.</p>)}
  </section>;
}
