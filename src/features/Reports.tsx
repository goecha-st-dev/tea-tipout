import { useState, type Dispatch, type SetStateAction } from 'react';
import { Martini, Pencil, ReceiptText, UsersRound } from 'lucide-react';
import { flushSync } from 'react-dom';
import { CategoryTabs, CategoryNavigation } from '@/components/ui/category-navigation';
import { Button } from '@/components/ui/button';
import { Choice } from '@/components/ui/field';
import { WorkspaceDisclosure } from '@/components/ui/workspace-disclosure';
import { BulkDisclosureActions } from '@/components/ui/bulk-disclosure-actions';
import { toggleDisclosure } from '@/lib/disclosure-state';
import { LocationErrors, useValidationJump } from '@/components/ui/validation';
import { confirmAction } from '@/lib/confirmation';
import { toast } from 'sonner';
import { clearServerReport } from '@/lib/service-updates';
import { WorkspaceGrid, WorkspaceGridItem } from '@/components/ui/workspace-grid';
import { addAndFocus, entryId } from '@/components/ui/entry-focus';
import { newId, newServer } from '@/lib/defaults';
import { EmployeeAddControl } from './InlineEmployeePicker';
import { ServerNamePicker } from './ServerNamePicker';
import { reportFieldId } from '@/lib/validation-targets';
import { roleAbsent } from '@/lib/attendance';
import { activeSupportRate } from '@/lib/support-rates';
import { CocktailCatalog, ServerReportCard } from './report-components';
import { CocktailCatalogSummary } from './report-components/CocktailCatalog';
import { EmployeesWorkedToday } from './report-components/EmployeesWorkedToday';
import './report-components/report-components.css';

interface ReportsProps {
  state: ServiceState;
  onChange: Dispatch<SetStateAction<ServiceState>>;
  validationRequest?: ValidationLocation | null;
}

const reportSections = ['employees', 'cocktails', 'reports'] as const;
type ReportSection = typeof reportSections[number];
const sectionLabels: Record<ReportSection, string> = { employees: 'Employees', cocktails: 'Cocktails', reports: 'Reports' };
const sectionIcons = { employees: UsersRound, cocktails: Martini, reports: ReceiptText };

export const Reports = ({ state, onChange, validationRequest }: ReportsProps) => {
  const [catalogMode, setCatalogMode] = useState<'closed' | 'view' | 'edit'>('closed');
  const [section, setSection] = useState<ReportSection>('employees');
  const [selectedServerId, setSelectedServerId] = useState(() => state.servers[0]?.id ?? '');
  const [expandedServerIds, setExpandedServerIds] = useState<ReadonlySet<string>>(() => new Set(state.servers.slice(0, 1).map(server => server.id)));
  useValidationJump(validationRequest,'reports',location => {
    if (location.catalog) {
      setSection('cocktails');
      setCatalogMode('edit');
    } else {
      setSection('reports');
      if (location.serverId) {
        setSelectedServerId(location.serverId);
        setExpandedServerIds(current => new Set([...current, location.serverId!]));
      }
    }
  });
  const serverIds = state.servers.map(server => server.id);
  const activeServerId = serverIds.includes(selectedServerId) ? selectedServerId : serverIds[0] ?? '';
  const serverLabels = Object.fromEntries(state.servers.map((server, index) => [server.id, server.name.trim() || `Server ${index + 1}`]));
  const sectionPanelId = (item: ReportSection) => `report-panel-${item}`;
  const selectSection = (item: ReportSection) => {
    setSection(item);
    if (item === 'cocktails') setCatalogMode(current => current === 'closed' ? 'view' : current);
    if (item === 'reports' && activeServerId) setExpandedServerIds(current => new Set([...current, activeServerId]));
  };
  const selectReport = (id: string) => {
    setSelectedServerId(id);
    setExpandedServerIds(current => new Set([...current, id]));
  };
  const navigateSection = (item: ReportSection) => {
    flushSync(() => selectSection(item));
    const panel = document.getElementById(sectionPanelId(item));
    panel?.focus({ preventScroll: true });
    panel?.scrollIntoView({ block: 'start', behavior: 'auto' });
  };
  const navigateReport = (id: string) => {
    flushSync(() => selectReport(id));
    const panel = document.getElementById(`server-report-${id}`);
    panel?.focus({ preventScroll: true });
    panel?.scrollIntoView({ block: 'start', behavior: 'auto' });
  };
  const addReportServer = () => {
    const server = newServer();
    onChange(current => ({ ...current, servers: [...current.servers, server] }));
    selectReport(server.id);
  };

  const editCocktail = (id: string, values: Partial<Pick<DrinkPreset, 'name' | 'price'>>) => {
    onChange({
      ...state,
      drinks: state.drinks.map(drink => drink.id === id ? { ...drink, ...values } : drink),
    });
  };

  const removeCocktail = async (drink: DrinkPreset) => {
    const hasEntries = state.servers.some(server =>
      (server.excludedQuantities[drink.id] ?? '').trim() !== '' ||
      (server.excludedSales[drink.id] ?? '').trim() !== ''
    );

    if (hasEntries && !await confirmAction(
      `Remove ${drink.name} and its saved exclusions from all server calculations?`
    )) return;

    onChange({ ...state, drinks: state.drinks.filter(item => item.id !== drink.id) });
  };

  const editServer = (serverId: string, changes: Partial<ServerReport>) => {
    onChange({
      ...state,
      servers: state.servers.map(server =>
        server.id === serverId ? { ...server, ...changes } : server
      ),
    });
  };

  const editExcluded = (
    serverId: string,
    drinkId: string,
    value: string,
    field: 'excludedSales' | 'excludedQuantities'
  ) => {
    onChange({
      ...state,
      servers: state.servers.map(server =>
        server.id === serverId
          ? { ...server, [field]: { ...server[field], [drinkId]: value } }
          : server
      ),
    });
  };

  const removeServer = async (serverId: string) => {
    if (!await confirmAction('Remove this server and their current report? You can undo this change.', { title: 'Remove server?', confirmLabel: 'Remove server' })) return;
    const remaining = state.servers.filter(server => server.id !== serverId);
    setExpandedServerIds(current => new Set([...current].filter(id => id !== serverId)));
    onChange({ ...state, servers: remaining });
    if (activeServerId === serverId) {
      const next = remaining[Math.min(state.servers.findIndex(server => server.id === serverId), remaining.length - 1)];
      if (next) selectReport(next.id);
      else setSelectedServerId('');
    }
  };

  const selectServer = (serverId: string) => {
    setExpandedServerIds(current => toggleDisclosure(current, serverId));
  };


  return (
    <div className="report-workspace">
      <h2 className="support-workspace-heading"><ReceiptText className="theme-section-icon" aria-hidden="true" />Service reports</h2>
      <CategoryTabs categories={reportSections} active={section} onSelect={selectSection}
        label="Report categories" panelId={sectionPanelId} className="report-section-tabs"
        renderCategory={item => {
          const Icon = sectionIcons[item];
          return <><Icon size={22} aria-hidden="true" /><span>{sectionLabels[item]}</span><small>{item === 'employees' ? "Today's team" : item === 'cocktails' ? 'Exclusions' : 'POS entries'}</small></>;
        }} />
      <div id={sectionPanelId('employees')} className="report-section-panel" data-report-active={section === 'employees'} tabIndex={-1}>
        <EmployeesWorkedToday state={state} onChange={onChange} />
      </div>
      <div id={sectionPanelId('cocktails')} className="report-section-panel" data-report-active={section === 'cocktails'} tabIndex={-1}>
        <WorkspaceDisclosure id="cocktail-catalog" className="cocktail-catalog-details"
          title="Excluded cocktails" icon={Martini}
          description={`Shared drink list · ${state.drinks.length} ${state.drinks.length === 1 ? 'drink' : 'drinks'}`}
          open={catalogMode !== 'closed'}
          onToggle={() => setCatalogMode(current => current === 'closed' ? 'view' : 'closed')}
          action={<Button variant="outline" size="sm" aria-label={catalogMode === 'edit' ? 'Done editing excluded cocktails' : 'Edit excluded cocktails'}
            onClick={() => setCatalogMode(current => current === 'edit' ? 'view' : 'edit')}>
            <Pencil size={15} aria-hidden="true" /> {catalogMode === 'edit' ? 'Done' : 'Edit'}
          </Button>}>
          {catalogMode !== 'edit' ? <CocktailCatalogSummary drinks={state.drinks} /> : (
          <CocktailCatalog
            drinks={state.drinks}
            onEdit={editCocktail}
            onRemove={removeCocktail}
            onAdd={() => {
              const drink = { id: newId(), name: '', price: '' };
              addAndFocus(() => onChange(current => ({ ...current, drinks: [...current.drinks, drink] })), entryId('cocktail', drink.id));
            }}
          />)}
        </WorkspaceDisclosure>
      </div>
      <div id={sectionPanelId('reports')} className="report-section-panel" data-report-active={section === 'reports'} tabIndex={-1}>
      <section id="server-report-list" className="server-report-group" tabIndex={-1} aria-label="Server reports">
        <LocationErrors id="server-report-list" />
        <div className="server-board-heading">
          <div>
            <h2><ReceiptText className="theme-section-icon" aria-hidden="true" />Server reports</h2>
            <p>{state.servers.length} {state.servers.length === 1 ? 'server' : 'servers'}</p>
          </div>
          {state.servers.length > 0 && <div className="server-board-controls">
            <EmployeeAddControl state={state} role="server" onChange={onChange} onAddServer={addReportServer} />
            <BulkDisclosureActions label="Server reports" ids={serverIds} expanded={expandedServerIds}
              onExpandAll={() => setExpandedServerIds(new Set(serverIds))}
              onCloseAll={() => setExpandedServerIds(new Set())} />
          </div>}
        </div>
        {state.servers.length > 0 && <Choice id="server-tip-distribution" label="Server tip distribution"
          value={state.serverSplit} onChange={event => {
            const mode = event.currentTarget.value === 'hours' ? 'hours' : 'equal';
            onChange(current => ({ ...current, serverSplit: mode }));
          }}>
          <option value="equal">Equal</option>
          <option value="hours">By hours</option>
        </Choice>}
        {state.serverSplit === 'hours' && state.servers.length > 0 && <p className="fineprint">Enter shift hours for every server. The remaining tips after support payouts are split proportionally; an explicit 0 hours receives no share.</p>}
        {state.servers.length === 0 && (
          <div className="server-board-empty">
            <p>No server reports yet.</p>
            <EmployeeAddControl state={state} role="server" onChange={onChange} onAddServer={addReportServer} />
          </div>
        )}
        {serverIds.length > 1 && <CategoryTabs categories={serverIds} active={activeServerId} onSelect={selectReport}
          label="Server reports by employee" panelId={id => `server-report-${id}`} className="report-server-tabs"
          renderCategory={id => <span>{serverLabels[id]}</span>} />}
        <WorkspaceGrid columns="three" className="server-board" mobileSingle>
          {state.servers.map((server, index) => (
            <WorkspaceGridItem
              key={server.id}
              id={`server-report-${server.id}`}
              expanded={expandedServerIds.has(server.id)}
              mobileActive={activeServerId === server.id}
              tabIndex={-1}
              className={expandedServerIds.has(server.id) ? 'server-board-item is-active' : 'server-board-item'}
            >
              <ServerReportCard
                server={server}
                index={index}
                nameField={<ServerNamePicker id={reportFieldId(server.id, 'name')} state={state} serverId={server.id} index={index} onChange={onChange} compact />}
                drinks={state.drinks}
                expanded={expandedServerIds.has(server.id)}
                onToggle={() => selectServer(server.id)}
                splitByHours={state.serverSplit === 'hours'}
                runnerAbsent={roleAbsent(state, 'runner')}
                bartenderAbsent={roleAbsent(state, 'bartender')}
                runnerRate={activeSupportRate(state, 'runner')}
                includeCaviar
                bartenderRate={activeSupportRate(state, 'bartender')}
                onRemove={() => removeServer(server.id)}
                onClearReport={async () => {
                  if (!await confirmAction('All report entries, hours and cocktail exclusions will be cleared. The employee stays on today’s roster.', { title: `Clear ${server.name.trim() || 'this server'}'s report?`, confirmLabel: 'Clear report' })) return;
                  onChange(current => clearServerReport(current, server.id));
                  toast.info('Server report cleared', { description: 'Use Undo if needed.' });
                }}
                onFieldChange={(field, value) => editServer(server.id, { [field]: value })}
                onClearSavedExclusions={async () => {
                  if (await confirmAction('Clear all previously saved dollar exclusions for this server? Cocktail quantities and prices will not change.')) {
                    editServer(server.id, { excludedSales: {} });
                  }
                }}
                onExcludedChange={(drinkId, value, field) => editExcluded(server.id, drinkId, value, field)}
              />
              {serverIds.length > 1 && <CategoryNavigation categories={serverIds} active={server.id} labels={serverLabels}
                onSelect={navigateReport} label="Adjacent server reports" />}
            </WorkspaceGridItem>
          ))}
        </WorkspaceGrid>
      </section>
      </div>
      <CategoryNavigation categories={reportSections} active={section} labels={sectionLabels} onSelect={navigateSection} label="Adjacent report sections" />
    </div>
  );
};
