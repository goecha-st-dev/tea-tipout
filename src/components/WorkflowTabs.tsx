import { History } from 'lucide-react';
import { WORKFLOW_STEPS } from '@/config/ui';
import { Button } from '@/components/ui/button';

interface WorkflowTabsProps {
  selected: WorkflowTab;
  onSelect: (tab: WorkflowTab) => void;
}

export const WorkflowTabs = ({ selected, onSelect }: WorkflowTabsProps) => (
  <nav className="tabs no-print" aria-label="Workflow">
    {WORKFLOW_STEPS.map(({ id, label }) => (
      <Button
        key={id}
        variant="ghost"
        size="sm"
        className={selected === id ? 'selected' : undefined}
        onClick={() => onSelect(id)}
        aria-current={selected === id ? 'step' : undefined}
      >
        {id === 'history' && <History size={14} aria-hidden="true" />}
        {label}
      </Button>
    ))}
  </nav>
);
