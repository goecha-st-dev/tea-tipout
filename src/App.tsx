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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const scrollToTop = () => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
  };
  const advanceTo = (next: WorkflowTab) => {
    setSettingsOpen(false);
    setExportOpen(false);
    setTab(next);
    window.requestAnimationFrame(scrollToTop);
  };
  const replaceService = (next: ServiceState) => {
    if (service.replace(next)) {
      setTab('reports');
      setSettingsOpen(false);
      setExportOpen(false);
    }
  };
  const importBackup = async (file?: File) => {
    const imported = await service.importBackup(file);
    if (imported) {
      setTab('reports');
      setSettingsOpen(false);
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
            setSettingsOpen(false);
            setExportOpen(true);
            window.requestAnimationFrame(scrollToTop);
          }}
          onImport={() => importRef.current?.click()}
          onSettings={() => {
            setExportOpen(false);
            setSettingsOpen(true);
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
        selected={settingsOpen || exportOpen ? undefined : tab}
        onSelect={next => {
          setSettingsOpen(false);
          setExportOpen(false);
          setTab(next);
        }}
      />
      <section className="app-content" aria-label={exportOpen ? 'Share and export' : settingsOpen ? 'Settings' : 'Workflow content'}>
        <WorkflowContent
          tab={tab}
          settingsOpen={settingsOpen}
          exportOpen={exportOpen}
          state={service.state}
          result={service.result}
          history={service.history}
          onChange={service.setState}
          onAdvance={advanceTo}
          onCloseSettings={() => setSettingsOpen(false)}
          onCloseExport={() => setExportOpen(false)}
          onOpenExport={() => {
            setSettingsOpen(false);
            setExportOpen(true);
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
