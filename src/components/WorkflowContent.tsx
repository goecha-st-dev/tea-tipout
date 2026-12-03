import { confirmAction } from '@/lib/confirmation';
import { toast } from 'sonner';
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
  onFinalize: () => Promise<boolean>;
  validationRequest: ValidationLocation | null;
  onFix: (location: ValidationLocation) => void;
  onOpenHistory: (selected: ServiceState) => void;
  onDeleteHistory: (id: string) => void;
}

/** View routing only. The service hook owns state and financial actions. */
export const WorkflowContent = ({
  tab, settingsOpen, exportOpen, state, result, history,
  onChange, onAdvance, onCloseSettings, onCloseExport, onOpenExport, onFinalize,
  onOpenHistory, onDeleteHistory, validationRequest, onFix,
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
          <Reports state={state} onChange={onChange} validationRequest={validationRequest} />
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
          <Staff state={state} onChange={onChange} result={result} validationRequest={validationRequest} />
          <div className="next-row">
            <Button onClick={() => onAdvance('settlement')}>
              View settlement <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
        </>
      );
    case 'settlement':
      return (
        <>
          {state.tipoutAllocationVersion !== 2 && state.servers.length > 0 && (
            <div className="next-row print:hidden">
              <Button variant="outline" onClick={async () => {
                if (await confirmAction('Optimize these tipout sheets? Payers may change, but payout amounts stay the same. Only continue if this service has not been paid.', { title: 'Optimize tipout sheets?', confirmLabel: 'Optimize' })) {
                  onChange(current => ({ ...current, tipoutAllocationVersion: 2 }));
                  toast.info('Tipout sheets updated');
                }
              }}>Optimize tipout sheets</Button>
            </div>
          )}
          <Results state={state} result={result} onChange={onChange} onFinalize={onFinalize} onExport={onOpenExport} onFix={onFix} />
        </>
      );
    case 'history':
      return <HistoryPanel items={history} onOpen={onOpenHistory} onDelete={onDeleteHistory} />;
  }
};
