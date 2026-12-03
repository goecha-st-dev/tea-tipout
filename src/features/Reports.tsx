import { useState, type Dispatch, type SetStateAction } from 'react';
import { ChevronDown, Martini, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { WorkspaceGrid, WorkspaceGridItem } from '@/components/ui/workspace-grid';
import { addAndFocus, entryId } from '@/components/ui/entry-focus';
import { newId, newServer } from '@/lib/defaults';
import { roleAbsent } from '@/lib/attendance';
import { activeSupportRate } from '@/lib/support-rates';
import { CocktailCatalog, ServerReportCard } from './report-components';
import { EmployeesWorkedToday } from './report-components/EmployeesWorkedToday';
import './report-components/report-components.css';

interface ReportsProps {
  state: ServiceState;
  onChange: Dispatch<SetStateAction<ServiceState>>;
}

export const Reports = ({ state, onChange }: ReportsProps) => {
  // One editor opens across the grid at any width. Other servers remain visible.
  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
  const activeServerId = state.servers.some(server => server.id === selectedServerId)
    ? selectedServerId
    : null;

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
    if (activeServerId === serverId) {
      setSelectedServerId(null);
    }
    onChange({ ...state, servers: remaining });
  };

  const selectServer = (serverId: string) => {
    setSelectedServerId(serverId === activeServerId ? null : serverId);
  };

  const advanceServer = (serverId: string) => {
    addAndFocus(() => setSelectedServerId(serverId), entryId('report', serverId));
  };

  const addServer = (area: 'roster' | 'report' = 'report') => {
    const server = newServer();
    addAndFocus(() => {
      if (area === 'report') setSelectedServerId(server.id);
      onChange(current => ({ ...current, servers: [...current.servers, server] }));
    }, entryId(area, server.id));
  };

  return (
    <div className="space-y-4">
      <EmployeesWorkedToday state={state} onChange={onChange} onAddServer={() => addServer('roster')} />
      {state.servers.length > 0 && (
        <details className="cocktail-catalog-details">
          <summary>
            <span>
              <strong className="cocktail-section-title">
                <Martini size={24} strokeWidth={1.65} aria-hidden="true" />
                Excluded cocktails
              </strong>
              <small>{state.drinks.length} drinks. Edit names and unit prices.</small>
            </span>
            <ChevronDown size={18} aria-hidden="true" />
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

      <section aria-label="Server reports">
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
              expanded={server.id === activeServerId}
              className={server.id === activeServerId ? 'server-board-item is-active' : 'server-board-item'}
            >
              <ServerReportCard
                server={server}
                index={index}
                drinks={state.drinks}
                expanded={server.id === activeServerId}
                onToggle={() => selectServer(server.id)}
                onNext={state.servers[index + 1]
                  ? () => advanceServer(state.servers[index + 1]!.id)
                  : undefined}
                splitByHours={state.serverSplit === 'hours'}
                runnerAbsent={roleAbsent(state, 'runner')}
                bartenderAbsent={roleAbsent(state, 'bartender')}
                runnerRate={activeSupportRate(state, 'runner')}
                bartenderRate={activeSupportRate(state, 'bartender')}
                onRemove={() => removeServer(server.id)}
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


    </div>
  );
};
