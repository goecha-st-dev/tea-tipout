import { History } from 'lucide-react';

interface WorkflowTabsProps {
  selected: WorkflowTab;
  onSelect: (tab: WorkflowTab) => void;
}

const TABS: Array<{ id: WorkflowTab; label: string }> = [
  { id: 'reports', label: '1. Reports' },
  { id: 'staff', label: '2. Support & split' },
  { id: 'settlement', label: '3. Settle' },
  { id: 'history', label: 'History' },
];

export const WorkflowTabs = ({ selected, onSelect }: WorkflowTabsProps) => (
  <nav className="tabs no-print" aria-label="Workflow">
    {TABS.map(({ id, label }) => (
      <button
        key={id}
        type="button"
        className={selected === id ? 'selected' : ''}
        onClick={() => onSelect(id)}
        aria-current={selected === id ? 'step' : undefined}
      >
        {id === 'history' && <History size={14} />} {label}
      </button>
    ))}
  </nav>
);
