import { useKeyboardViewport } from '@/hooks/useKeyboardViewport';
import { BadgeCheck, ClipboardList, History, UsersRound, Undo2 } from 'lucide-react';
import { WORKFLOW_STEPS } from '@/config/ui';
import { Button } from '@/components/ui/button';

interface WorkflowTabsProps {
  selected?: WorkflowTab;
  onSelect: (tab: WorkflowTab) => void;
  canUndo: boolean;
  onUndo: () => void;
}

const ICONS = {
  reports: ClipboardList,
  staff: UsersRound,
  settlement: BadgeCheck,
  history: History,
} as const;

const MOBILE_LABELS: Record<WorkflowTab, string> = {
  reports: 'Reports',
  staff: 'Support',
  settlement: 'Settle',
  history: 'History',
};

export const WorkflowTabs = ({ selected, onSelect, canUndo, onUndo }: WorkflowTabsProps) => {
  const keyboardOpen = useKeyboardViewport();
  return (
  <nav className="tabs no-print" aria-label="Workflow" data-keyboard-open={keyboardOpen}>
    {WORKFLOW_STEPS.map(({ id, label }) => {
      const Icon = ICONS[id];

      return (
        <Button
          key={id}
          variant="ghost"
          size="sm"
          className={selected === id ? 'selected' : undefined}
          onClick={() => onSelect(id)}
          aria-current={selected === id ? 'step' : undefined}
        >
          <Icon size={18} aria-hidden="true" />
          <span className="workflow-label-desktop">{label}</span>
          <span className="workflow-label-mobile">{MOBILE_LABELS[id]}</span>
        </Button>
      );
    })}
    <Button variant="ghost" size="sm" className="workflow-undo" disabled={!canUndo} onClick={onUndo}
      aria-label="Undo last service edit" title="Undo last service edit">
      <Undo2 size={18} aria-hidden="true" />
      <span>Undo</span>
    </Button>
  </nav>
  );
};
