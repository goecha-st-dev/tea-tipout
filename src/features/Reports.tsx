import { useState, type Dispatch, type SetStateAction } from 'react';
import { ChevronDown, Martini, Plus } from 'lucide-react';
import { BulkDisclosureActions } from '@/components/ui/bulk-disclosure-actions';
import { toggleDisclosure } from '@/lib/disclosure-state';
import { LocationErrors, useValidationJump } from '@/components/ui/validation';
import { Button } from '@/components/ui/button';
import { ConfirmationToast } from '@/components/ui/confirmation-toast';
import { clearServerReport } from '@/lib/service-updates';
import { WorkspaceGrid, WorkspaceGridItem } from '@/components/ui/workspace-grid';
import { addAndFocus, entryId } from '@/components/ui/entry-focus';
import { newId, newServer } from '@/lib/defaults';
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
  const [clearId, setClearId] = useState<string | null>(null);
  const clearTarget = state.servers.find(server => server.id === clearId);
  const [expandedServerIds, setExpandedServerIds] = useState<ReadonlySet<string>>(() => new Set());
  useValidationJump(validationRequest,'reports',location => {
    if (location.serverId) setExpandedServerIds(current => new Set([...current,location.serverId!]));
    if (location.catalog) { const catalog = document.getElementById('cocktail-catalog'); if (catalog instanceof HTMLDetailsElement) catalog.open = true; }
  });
  const serverIds = state.servers.map(server => server.id);

  const editCocktail = (id: string, values: Partial<Pick<DrinkPreset, 'name' | 'price'>>) => {
    onChange({
      ...state,
      drinks: state.drinks.map(drink => drink.id === id ? { ...drink, ...values } : drink),
    });
  };

  const removeCocktail = (drink: DrinkPreset) => {
    const hasEntries = state.servers.some(server =>
      (server.excludedQuantities[drink.id] ?? '').trim() !== '' ||
      (server.excludedSales[drink.id] ?? '').trim() !== ''
    );

    if (hasEntries && !window.confirm(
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

  const removeServer = (serverId: string) => {
    const remaining = state.servers.filter(server => server.id !== serverId);
    setExpandedServerIds(current => new Set([...current].filter(id => id !== serverId)));
    onChange({ ...state, servers: remaining });
  };

  const selectServer = (serverId: string) => {
    setExpandedServerIds(current => toggleDisclosure(current, serverId));
  };

  const advanceServer = (serverId: string) => {
    addAndFocus(() => setExpandedServerIds(current => new Set([...current, serverId])), entryId('report', serverId));
  };

  const addServer = (area: 'roster' | 'report' = 'report') => {
    const server = newServer();
    addAndFocus(() => {
      if (area === 'report') setExpandedServerIds(current => new Set([...current, server.id]));
      onChange(current => ({ ...current, servers: [...current.servers, server] }));
    }, entryId(area, server.id));
  };

  return (
    <div className="space-y-4">
      <EmployeesWorkedToday state={state} onChange={onChange} onAddServer={() => addServer('roster')} />
      {state.servers.length > 0 && (
        <details id="cocktail-catalog" className="cocktail-catalog-details">
          <summary>
            <div className="cocktail-catalog-summary-heading">
              <div className="cocktail-catalog-summary-title">
                <Martini size={23} strokeWidth={1.8} aria-hidden="true" />
                <div>
                  <strong>Excluded cocktails</strong>
                  <small>Shared drink list · {state.drinks.length} {state.drinks.length === 1 ? 'drink' : 'drinks'}</small>
                </div>
              </div>
              <span className="cocktail-catalog-edit">
                <span className="cocktail-edit-closed">Edit</span>
                <span className="cocktail-edit-open">Close</span>
                <ChevronDown size={18} aria-hidden="true" />
              </span>
            </div>
            <CocktailCatalogSummary drinks={state.drinks} />
          </summary>
          <CocktailCatalog
            drinks={state.drinks}
            onEdit={editCocktail}
            onRemove={removeCocktail}
            onAdd={() => {
              const drink = { id: newId(), name: '', price: '' };
              addAndFocus(() => onChange(current => ({ ...current, drinks: [...current.drinks, drink] })), entryId('cocktail', drink.id));
            }}
          />
        </details>
      )}

      <section id="server-report-list" tabIndex={-1} aria-label="Server reports">
        <LocationErrors id="server-report-list" />
        <div className="server-board-heading">
          <div>
            <h2>Server reports</h2>
          </div>
          <div className="server-board-controls">
            {state.servers.length > 0 && (
              <span className="server-board-count">{state.servers.length} {state.servers.length === 1 ? 'server' : 'servers'}</span>
            )}
            {state.servers.length > 0 && (
              <Button size="sm" variant="outline" className="server-add-button" onClick={() => addServer()}>
                <Plus size={17} aria-hidden="true" /> Add server
              </Button>
            )}
          </div>
        </div>
        {state.servers.length > 0 && <div className="server-report-bulk">
          <BulkDisclosureActions label="Server reports" ids={serverIds} expanded={expandedServerIds}
            onExpandAll={() => setExpandedServerIds(new Set(serverIds))}
            onCloseAll={() => setExpandedServerIds(new Set())} />
        </div>}
        {state.servers.length === 0 && (
          <div className="server-board-empty">
            <p>No server reports yet.</p>
            <Button onClick={() => addServer()} className="server-add-button">
              <Plus size={18} aria-hidden="true" /> Add server
            </Button>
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
                onClearReport={() => setClearId(server.id)}
                onFieldChange={(field, value) => editServer(server.id, { [field]: value })}
                onClearSavedExclusions={() => {
                  if (window.confirm('Clear all previously saved dollar exclusions for this server? Cocktail quantities and prices will not change.')) {
                    editServer(server.id, { excludedSales: {} });
                  }
                }}
                onExcludedChange={(drinkId, value, field) => editExcluded(server.id, drinkId, value, field)}
              />
            </WorkspaceGridItem>
          ))}
        </WorkspaceGrid>
      </section>
      {clearTarget && <ConfirmationToast
        title={`Clear ${clearTarget.name.trim() || 'this server'}'s report?`}
        message="Are you sure? All report entries, hours and cocktail exclusions will be cleared. The employee stays on today’s roster."
        confirmLabel="Clear report"
        onCancel={() => setClearId(null)}
        onConfirm={() => {
          onChange(current => clearServerReport(current, clearTarget.id));
          setClearId(null);
        }} />}
    </div>
  );
};
