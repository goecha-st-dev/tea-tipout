import { RotateCcw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface WorkflowHeaderProps {
  onLoadExample: () => void;
  onNewService: () => void;
}

export const WorkflowHeader = ({ onLoadExample, onNewService }: WorkflowHeaderProps) => (
  <header className="site-header no-print">
    <div className="brand">
      <div className="brand-mark"><Sparkles size={20} /></div>
      <div>
        <span className="eyebrow">Tea Service · MVP</span>
        <h1>Tipout Studio</h1>
      </div>
    </div>
    <div className="header-actions">
      <Button variant="outline" size="sm" onClick={onLoadExample}>Load example</Button>
      <Button variant="ghost" size="sm" onClick={onNewService}>
        <RotateCcw size={15} /> New service
      </Button>
    </div>
  </header>
);
