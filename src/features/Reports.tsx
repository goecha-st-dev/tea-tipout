import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { newId, newServer } from '@/lib/defaults';
import { activeSupportRate } from '@/lib/support-rates';
import { CocktailCatalog, ServerReportCard } from './report-components';
import './report-components/report-components.css';

interface ReportsProps {
  state: ServiceState;
  onChange: (value: ServiceState) => void;
}

export const Reports = ({ state, onChange }: ReportsProps) => {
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

  return (
    <div className="space-y-4">
      <CocktailCatalog
        drinks={state.drinks}
        onEdit={editCocktail}
        onRemove={removeCocktail}
        onAdd={() => onChange({
          ...state,
          drinks: [...state.drinks, { id: newId(), name: '', price: '' }],
        })}
      />

      {state.servers.map((server, index) => (
        <ServerReportCard
          key={server.id}
          server={server}
          index={index}
          drinks={state.drinks}
          canRemove={state.servers.length > 1}
          splitByHours={state.serverSplit === 'hours'}
          runnerRate={activeSupportRate(state, 'runner')}
          bartenderRate={activeSupportRate(state, 'bartender')}
          onRemove={() => onChange({
            ...state,
            servers: state.servers.filter(item => item.id !== server.id),
          })}
          onFieldChange={(field, value) => editServer(server.id, { [field]: value })}
          onClearSavedExclusions={() => {
            if (window.confirm('Clear all previously saved dollar exclusions for this server? Cocktail quantities and prices will not change.')) {
              editServer(server.id, { excludedSales: {} });
            }
          }}
          onExcludedChange={(drinkId, value, field) => editExcluded(server.id, drinkId, value, field)}
        />
      ))}

      <Button
        variant="outline"
        className="server-add-button"
        onClick={() => onChange({
          ...state,
          servers: [...state.servers, newServer()],
        })}
      >
        <Plus size={16} aria-hidden="true" /> Add server
      </Button>
    </div>
  );
};
