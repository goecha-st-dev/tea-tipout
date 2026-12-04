import { useState, type Dispatch, type SetStateAction } from 'react';
import { Martini, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { WorkspaceDisclosure } from '@/components/ui/workspace-disclosure';
import { BulkDisclosureActions } from '@/components/ui/bulk-disclosure-actions';
import { toggleDisclosure } from '@/lib/disclosure-state';
import { LocationErrors, useValidationJump } from '@/components/ui/validation';
import { confirmAction } from '@/lib/confirmation';
import { toast } from 'sonner';
import { clearServerReport } from '@/lib/service-updates';
import { WorkspaceGrid, WorkspaceGridItem } from '@/components/ui/workspace-grid';
import { addAndFocus, entryId } from '@/components/ui/entry-focus';
import { newId } from '@/lib/defaults';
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

export const Reports = ({ state, onChange, validationRequest }: ReportsProps) => {
  const [catalogMode, setCatalogMode] = useState<'closed' | 'view' | 'edit'>('closed');
  const [expandedServerIds, setExpandedServerIds] = useState<ReadonlySet<string>>(() => new Set());
  useValidationJump(validationRequest,'reports',location => {
    if (location.serverId) setExpandedServerIds(current => new Set([...current,location.serverId!]));
    if (location.catalog) setCatalogMode('edit');
  });
  const serverIds = state.servers.map(server => server.id);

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
  };

  const selectServer = (serverId: string) => {
    setExpandedServerIds(current => toggleDisclosure(current, serverId));
  };

  const advanceServer = (serverId: string) => {
    // Advance to the first POS amount, never the interactive employee name.
    addAndFocus(() => setExpandedServerIds(current => new Set([...current, serverId])), reportFieldId(serverId, 'reportedTips'));
  };


  return (
    <div className="space-y-4">
      <EmployeesWorkedToday state={state} onChange={onChange} />
      {state.servers.length > 0 && (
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
      )}

      <section id="server-report-list" className="server-report-group" tabIndex={-1} aria-label="Server reports">
        <LocationErrors id="server-report-list" />
        <div className="server-board-heading">
          <div>
            <h2>Server reports</h2>
            <p>{state.servers.length} {state.servers.length === 1 ? 'server' : 'servers'}</p>
          </div>
          <div className="server-board-controls">
            {state.servers.length > 0 && (
              <EmployeeAddControl state={state} role="server" onChange={onChange} />
            )}
          </div>
          {state.servers.length > 0 && <BulkDisclosureActions label="Server reports" ids={serverIds} expanded={expandedServerIds}
            onExpandAll={() => setExpandedServerIds(new Set(serverIds))}
            onCloseAll={() => setExpandedServerIds(new Set())} />}
        </div>
        {state.servers.length === 0 && (
          <div className="server-board-empty">
            <p>No server reports yet.</p>
            <EmployeeAddControl state={state} role="server" onChange={onChange} />
          </div>
        )}
        <WorkspaceGrid columns="three" className="server-board">
          {state.servers.map((server, index) => (
            <WorkspaceGridItem
              key={server.id}
              id={`server-report-${server.id}`}
              expanded={expandedServerIds.has(server.id)}
              className={expandedServerIds.has(server.id) ? 'server-board-item is-active' : 'server-board-item'}
            >
              <ServerReportCard
                server={server}
                index={index}
                nameField={<ServerNamePicker id={reportFieldId(server.id, 'name')} state={state} serverId={server.id} index={index} onChange={onChange} compact />}
                drinks={state.drinks}
                expanded={expandedServerIds.has(server.id)}
                onToggle={() => selectServer(server.id)}
                onNext={state.servers[index + 1]
                  ? () => advanceServer(state.servers[index + 1]!.id)
                  : undefined}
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
            </WorkspaceGridItem>
          ))}
        </WorkspaceGrid>
      </section>

    </div>
  );
};
