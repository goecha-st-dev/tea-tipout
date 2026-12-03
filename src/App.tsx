import { useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import {
  Layout, ServiceNotices, ServiceTotalsOverview,
  WorkflowContent, WorkflowHeader, WorkflowTabs,
} from '@/components';
import { Button } from '@/components/ui/button';
import { useTipoutService } from '@/hooks/useTipoutService';
import { initialState } from '@/lib/defaults';

/** App composes the layout and navigation. Data and domain work live elsewhere. */
const App = () => {
  const service = useTipoutService();
  const [tab, setTab] = useState<WorkflowTab>('reports');
  const [utilityView, setUtilityView] = useState<'settings' | 'export' | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const scrollToTop = () => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
  };
  const advanceTo = (next: WorkflowTab) => {
    setUtilityView(null);
    setTab(next);
    window.requestAnimationFrame(scrollToTop);
  };
  const replaceService = (next: ServiceState) => {
    if (service.replace(next)) {
      setTab('reports');
      setUtilityView(null);
    }
  };
  const importBackup = async (file?: File) => {
    const imported = await service.importBackup(file);
    if (imported) {
      setTab('reports');
      setUtilityView(null);
    }
    if (importRef.current) importRef.current.value = '';
  };

  return (
    <Layout
      header={
        <WorkflowHeader
          serviceDate={service.state.date}
          onDateChange={date => service.setState(current => ({ ...current, date }))}
          onNewService={() => replaceService(initialState())}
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
        <div className="flex justify-center py-4">
          <Button type="button" variant="ghost" onClick={scrollToTop}>
            <ArrowUp size={16} aria-hidden="true" /> Back to top
          </Button>
        </div>
      }
    >
      <ServiceTotalsOverview totals={service.result.totals} />
      <ServiceNotices
        draftLocked={service.draftLocked}
        historyLocked={service.historyLocked}
        storageFailed={service.storageFailed}
        errorCount={service.result.errors.length}
        hasServers={service.state.servers.length > 0}
        onDownloadDamaged={service.downloadDamaged}
        onDiscardDamaged={service.discardDamaged}
        onViewErrors={() => advanceTo('settlement')}
      />
      <input
        ref={importRef}
        type="file"
        className="sr-only"
        aria-label="Import JSON backup"
        accept="application/json,.json"
        onChange={event => { void importBackup(event.target.files?.[0]); }}
      />
      <WorkflowTabs
        selected={utilityView ? undefined : tab}
        onSelect={next => {
          setUtilityView(null);
          setTab(next);
        }}
      />
      <section className="app-content" aria-label={utilityView === 'export' ? 'Share and export' : utilityView === 'settings' ? 'Settings' : 'Workflow content'}>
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
          onFinalize={service.finalize}
          onOpenHistory={next => replaceService(structuredClone(next))}
          onDeleteHistory={service.deleteHistory}
        />
      </section>
    </Layout>
  );
};

export default App;
