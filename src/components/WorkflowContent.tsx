import type { Dispatch, SetStateAction } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HistoryPanel, Reports, Results, Settings, Staff } from '@/features';
import { ExportPanel } from '@/features/ExportPanel';

interface WorkflowContentProps {
  tab: WorkflowTab;
  settingsOpen: boolean;
  exportOpen: boolean;
  state: ServiceState;
  result: Settlement;
  history: SavedSettlement[];
  onChange: Dispatch<SetStateAction<ServiceState>>;
  onAdvance: (next: WorkflowTab) => void;
  onCloseSettings: () => void;
  onCloseExport: () => void;
  onOpenExport: () => void;
  onFinalize: () => boolean;
  onOpenHistory: (selected: ServiceState) => void;
  onDeleteHistory: (id: string) => void;
}

/** View routing only. The service hook owns state and financial actions. */
export const WorkflowContent = ({
  tab, settingsOpen, exportOpen, state, result, history,
  onChange, onAdvance, onCloseSettings, onCloseExport, onOpenExport, onFinalize,
  onOpenHistory, onDeleteHistory,
}: WorkflowContentProps) => {
  if (exportOpen) {
    return <ExportPanel state={state} result={result} history={history} onClose={onCloseExport} />;
  }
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
      return <Results state={state} result={result} onChange={onChange} onFinalize={onFinalize} onExport={onOpenExport} />;
    case 'history':
      return <HistoryPanel items={history} onOpen={onOpenHistory} onDelete={onDeleteHistory} />;
  }
};
