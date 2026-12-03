import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HistoryPanel, Reports, Results, Settings, Staff } from '@/features';

interface WorkflowContentProps {
  tab: WorkflowTab;
  settingsOpen: boolean;
  state: ServiceState;
  result: Settlement;
  history: SavedSettlement[];
  onChange: (next: ServiceState) => void;
  onAdvance: (next: WorkflowTab) => void;
  onCloseSettings: () => void;
  onFinalize: () => void;
  onOpenHistory: (selected: ServiceState) => void;
  onDeleteHistory: (id: string) => void;
}

/** View routing only. The service hook owns state and financial actions. */
export const WorkflowContent = ({
  tab, settingsOpen, state, result, history,
  onChange, onAdvance, onCloseSettings, onFinalize,
  onOpenHistory, onDeleteHistory,
}: WorkflowContentProps) => {
  if (settingsOpen) {
    return <Settings state={state} onChange={onChange} onClose={onCloseSettings} />;
  }

  switch (tab) {
    case 'reports':
      return (
        <>
          <Reports state={state} onChange={onChange} />
          {state.servers.length > 0 && (
            <div className="next-row">
              <Button onClick={() => onAdvance('staff')}>
                Next: Support & split <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </div>
          )}
        </>
      );
    case 'staff':
      return (
        <>
          <Staff state={state} onChange={onChange} result={result} />
          <div className="next-row">
            <Button onClick={() => onAdvance('settlement')}>
              View settlement <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
        </>
      );
    case 'settlement':
      return <Results state={state} result={result} onChange={onChange} onFinalize={onFinalize} />;
    case 'history':
      return <HistoryPanel items={history} onOpen={onOpenHistory} onDelete={onDeleteHistory} />;
  }
};
