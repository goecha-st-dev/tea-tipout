import { toast } from 'sonner';
import { useRef, useState } from 'react';
import { ArrowUp, BarChart3 } from 'lucide-react';
import { WorkspaceDisclosure } from '@/components/ui/workspace-disclosure';
import { serverTakeHomePreview } from '@/lib/server-take-home';
import {
  Layout, ServiceNotices, ServiceTotalsOverview,
  WorkflowContent, WorkflowHeader, WorkflowTabs,
} from '@/components';
import { ValidationContext } from '@/components/ui/validation';
import { Button } from '@/components/ui/button';
import { useTipoutService } from '@/hooks/useTipoutService';
import { newServiceState } from '@/lib/defaults';
import { ToolsPanel } from '@/features/ToolsPanel';
import { HomeScreen } from '@/features/HomeScreen';

/** App composes the layout and navigation. Data and domain work live elsewhere. */
const App = () => {
  const service = useTipoutService();
  const [home, setHome] = useState(true);
  const [hasStarted, setHasStarted] = useState(false);
  const [tab, setTab] = useState<WorkflowTab>('reports');
  const [utilityView, setUtilityView] = useState<'settings' | 'export' | 'tools' | null>(null);
  const [validationRequest, setValidationRequest] = useState<ValidationLocation | null>(null);
  const fixIssue = (location: ValidationLocation) => { setUtilityView(null); setTab(location.tab); setValidationRequest({ ...location }); };
  const importRef = useRef<HTMLInputElement>(null);
  const lastField = useRef<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null>(null);
  const returnScroll = useRef(0);
  const returnField = useRef<typeof lastField.current>(null);
  const openTools = () => {
    if (utilityView === 'tools') return;
    returnField.current = utilityView ? null : lastField.current;
    returnScroll.current = window.scrollY;
    setUtilityView('tools');
    window.requestAnimationFrame(() => window.scrollTo({top:0,behavior:'instant'}));
  };
  const returnFromTools = () => {
    setUtilityView(null);
    const field = returnField.current;
    window.requestAnimationFrame(() => {
      if (field?.isConnected && field.getClientRects().length && !field.disabled) {
        field.focus({preventScroll:true});
        field.scrollIntoView({block:'center',behavior:'instant'});
      } else window.scrollTo({top:returnScroll.current,behavior:'instant'});
    });
  };

  const scrollToTop = () => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
  };
  const advanceTo = (next: WorkflowTab) => {
    setUtilityView(null);
    setValidationRequest(null);
    setTab(next);
    window.requestAnimationFrame(scrollToTop);
  };
  const replaceService = async (next: ServiceState) => {
    if (await service.replace(next)) {
      setHome(false);
      setHasStarted(true);
      setTab('reports');
      setUtilityView(null);
    }
  };
  const importBackup = async (file?: File) => {
    const imported = await service.importBackup(file);
    if (imported) {
      setHome(false);
      setHasStarted(true);
      setTab('reports');
      setUtilityView(null);
    }
    if (importRef.current) importRef.current.value = '';
  };

  const backupInput = (
    <input
        ref={importRef}
        type="file"
        className="sr-only"
        aria-label="Import JSON backup"
        accept="application/json,.json"
        onChange={event => { void importBackup(event.target.files?.[0]); }}
      />
  );
  const notices = (
    <ServiceNotices
      draftLocked={service.draftLocked}
      historyLocked={service.historyLocked}
      storageFailed={service.storageFailed}
      issues={home ? [] : service.result.issues}
      hasServers={service.state.servers.length > 0}
      onDownloadDamaged={service.downloadDamaged}
      onDiscardDamaged={service.discardDamaged}
      onFix={fixIssue}
    />
  );
  const canResume = !service.draftLocked && (service.hasSavedDraft || hasStarted);
  const resume = (next: WorkflowTab = 'reports') => {
    setHome(false); setHasStarted(true); advanceTo(next);
  };
  if (home) return (
    <Layout header={null} variant="home">
      {backupInput}
      {notices}
      <HomeScreen
        date={service.state.date}
        canResume={canResume}
        canOpenHistory={service.history.length > 0 || service.canUndo}
        onResume={() => resume()}
        onNewService={() => {
          if (service.draftLocked) { toast.error('Resolve the unreadable draft above first.'); return; }
          if (canResume) replaceService(newServiceState());
          else { service.resetDraft(newServiceState()); resume(); }
        }}
        onImport={() => importRef.current?.click()}
        onHistory={() => resume('history')}
      />
    </Layout>
  );
  return (
    <Layout
      header={
        <WorkflowHeader
          serviceDate={service.state.date}
          onDateChange={date => service.setState(current => ({ ...current, date }))}
          onNewService={() => replaceService(newServiceState())}
          onHome={() => { setHome(true); setUtilityView(null); scrollToTop(); }}
          onExport={() => {
            setUtilityView('export');
            window.requestAnimationFrame(scrollToTop);
          }}
          onImport={() => importRef.current?.click()}
          onSettings={() => {
            setUtilityView('settings');
            window.requestAnimationFrame(scrollToTop);
          }}
        />
      }
      footer={
        <div className="centered-actions back-to-top-actions">
          <Button type="button" variant="ghost" onClick={scrollToTop}>
            <ArrowUp size={16} aria-hidden="true" /> Back to top
          </Button>
        </div>
      }
    >
      {tab === 'staff' && !utilityView ? (
        <WorkspaceDisclosure className="support-service-overview no-print" title="Service totals" icon={BarChart3}
          description={`${service.result.servers.length} servers`} defaultOpen={false}
          summary={<span className="support-take-home-preview" aria-live="polite" aria-atomic="true"><small>Take-home / server</small><strong>{serverTakeHomePreview(service.result)}</strong></span>}>
          <ServiceTotalsOverview result={service.result} reports={service.state.servers} />
        </WorkspaceDisclosure>
      ) : <ServiceTotalsOverview result={service.result} reports={service.state.servers} />}
      {notices}
      {backupInput}
      <WorkflowTabs
        selected={utilityView ? undefined : tab}
        toolsOpen={utilityView === 'tools'}
        onTools={openTools}
        canUndo={service.canUndo}
        onUndo={service.undo}
        onSelect={next => {
          setUtilityView(null);
          setValidationRequest(null);
          setTab(next);
          window.requestAnimationFrame(() => {
            const target = next === 'staff' || next === 'reports' ? document.querySelector('.compact-workspace') : null;
            if (target && window.matchMedia('(max-width: 760px)').matches) target.scrollIntoView({ block: 'start', behavior: 'instant' });
            else window.scrollTo({ top: 0, behavior: 'instant' });
          });
        }}
      />
      <section className="app-content compact-workspace" aria-label={utilityView === 'export' ? 'Share and export' : utilityView === 'settings' ? 'Settings' : 'Workflow content'}>
        <ValidationContext.Provider value={service.result.issues}>
        {utilityView === 'tools' && <ToolsPanel state={service.state} onApply={next => { service.setState(next); advanceTo('settlement'); }} onReturn={returnFromTools} />}
        <div hidden={utilityView === 'tools'} onFocusCapture={event => {
          const field = event.target;
          if (!utilityView && (field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) && field.dataset.entryField === 'true') lastField.current = field;
        }}>
        <WorkflowContent
          tab={tab}
          settingsOpen={utilityView === 'settings'}
          exportOpen={utilityView === 'export'}
          state={service.state}
          result={service.result}
          history={service.history}
          onChange={service.setState}
          onAdvance={advanceTo}
          onCloseSettings={() => setUtilityView(null)}
          onCloseExport={() => setUtilityView(null)}
          onOpenExport={() => {
            setUtilityView('export');
            window.requestAnimationFrame(scrollToTop);
          }}
          validationRequest={validationRequest}
          onFix={fixIssue}
          onFinalize={service.finalize}
          onOpenHistory={next => replaceService(structuredClone(next))}
          onDeleteHistory={service.deleteHistory}
        />
        </div>
        </ValidationContext.Provider>
      </section>
    </Layout>
  );
};

export default App;
