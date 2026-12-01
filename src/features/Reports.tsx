import { Plus, ReceiptText, Trash2, Wine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { REPORT_FIELDS } from '@/config/ui';
import { cocktailTotalCents } from '@/lib/cocktails';
import { newId, newServer } from '@/lib/defaults';
import { usd } from '@/lib/money';

interface ReportsProps {
  state: ServiceState;
  onChange: (value: ServiceState) => void;
}

const displayCocktailTotal = (quantity: string, drink: DrinkPreset): string => {
  try {
    return usd(cocktailTotalCents(quantity, drink.price, drink.name));
  } catch {
    return 'Check price/qty';
  }
};

export const Reports = ({ state, onChange }: ReportsProps) => {
  const editServerField = (
    id: string,
    key: Exclude<keyof ServerReport, 'id' | 'excludedSales' | 'excludedQuantities'>,
    value: string
  ) => {
    onChange({
      ...state,
      servers: state.servers.map(server =>
        server.id === id ? { ...server, [key]: value } : server
      ),
    });
  };

  const editExcluded = (
    serverId: string,
    drinkId: string,
    value: string,
    key: 'excludedQuantities' | 'excludedSales'
  ) => {
    onChange({
      ...state,
      servers: state.servers.map(server =>
        server.id === serverId
          ? { ...server, [key]: { ...server[key], [drinkId]: value } }
          : server
      ),
    });
  };

  const removeDrink = (drink: DrinkPreset) => {
    const used = state.servers.some(server =>
      (server.excludedQuantities[drink.id] ?? '').trim() !== '' ||
      (server.excludedSales[drink.id] ?? '').trim() !== ''
    );
    if (used && !window.confirm(
      `Remove ${drink.name} and its saved exclusions from all server calculations?`
    )) return;

    onChange({ ...state, drinks: state.drinks.filter(item => item.id !== drink.id) });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle><Wine className="inline-icon" /> Excluded tea-made cocktails</CardTitle>
            <p>Set a unit price for each cocktail here. Server reports only need quantities.</p>
          </div>
        </CardHeader>
        <CardContent>
          <Form className="preset-grid" aria-label="Cocktail names and shared prices">
            {state.drinks.map((drink, index) => (
              <div className="preset-row" key={drink.id}>
                <Field
                  label={`Cocktail ${index + 1}`}
                  value={drink.name}
                  onChange={event => onChange({
                    ...state,
                    drinks: state.drinks.map(item =>
                      item.id === drink.id ? { ...item, name: event.target.value } : item
                    ),
                  })}
                />
                <Field
                  label="Unit price"
                  adornment="$"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={drink.price}
                  onChange={event => onChange({
                    ...state,
                    drinks: state.drinks.map(item =>
                      item.id === drink.id ? { ...item, price: event.target.value } : item
                    ),
                  })}
                />
                <Button
                  variant="ghost"
                  aria-label={`Remove ${drink.name}`}
                  onClick={() => removeDrink(drink)}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </div>
            ))}
          </Form>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onChange({
              ...state,
              drinks: [...state.drinks, { id: newId(), name: '', price: '' }],
            })}
          >
            <Plus size={15} aria-hidden="true" /> Add cocktail
          </Button>
        </CardContent>
      </Card>

      {state.servers.map((server, index) => {
        const savedDollarEntries = state.drinks.filter(drink =>
          (server.excludedSales[drink.id] ?? '').trim() !== ''
        );

        return (
          <Card key={server.id}>
            <CardHeader>
              <div>
                <CardTitle><ReceiptText className="inline-icon" /> Server {index + 1} report</CardTitle>
                <p>Enter amounts from this server's POS report. Exclude cash tips.</p>
              </div>
              <Button
                variant="ghost"
                aria-label={`Remove ${server.name}`}
                disabled={state.servers.length <= 1}
                onClick={() => onChange({
                  ...state,
                  servers: state.servers.filter(item => item.id !== server.id),
                })}
              >
                <Trash2 size={17} aria-hidden="true" />
              </Button>
            </CardHeader>
            <CardContent>
              <Form className="form-grid" aria-label={`Server ${index + 1} POS report`}>
                {REPORT_FIELDS.map(({ key, label, ...fieldProps }) => (
                  <Field
                    key={key}
                    label={label}
                    value={server[key]}
                    {...fieldProps}
                    onChange={event => editServerField(server.id, key, event.target.value)}
                  />
                ))}
              </Form>

              {state.drinks.length > 0 && (
                <div className="sub-panel">
                  <h3>Excluded cocktail quantities for {server.name || `Server ${index + 1}`}</h3>
                  <Form className="cocktail-quantity-list" aria-label={`Cocktail quantities for server ${index + 1}`}>
                    {state.drinks.map(drink => {
                      const quantity = server.excludedQuantities[drink.id] ?? '';
                      return (
                        <div className="cocktail-quantity-row" key={drink.id}>
                          <Field
                            label={`${drink.name || 'Cocktail'} quantity`}
                            inputMode="numeric"
                            placeholder="0"
                            value={quantity}
                            hint={drink.price ? `$${drink.price} each` : 'Set a unit price above'}
                            onChange={event => editExcluded(server.id, drink.id, event.target.value, 'excludedQuantities')}
                          />
                          <output className="cocktail-subtotal" aria-label={`${drink.name} excluded total`}>
                            {displayCocktailTotal(quantity, drink)}
                          </output>
                        </div>
                      );
                    })}
                  </Form>
                </div>
              )}

              {savedDollarEntries.length > 0 && (
                <div className="sub-panel legacy-exclusions" role="note">
                  <h3>Previously saved dollar exclusions</h3>
                  <p>These amounts are still included. Clear each one when replacing it with a quantity above to avoid double counting.</p>
                  <Form className="form-grid" aria-label={`Previously saved exclusions for server ${index + 1}`}>
                    {savedDollarEntries.map(drink => (
                      <Field
                        key={drink.id}
                        label={drink.name}
                        adornment="$"
                        inputMode="decimal"
                        value={server.excludedSales[drink.id]}
                        onChange={event => editExcluded(server.id, drink.id, event.target.value, 'excludedSales')}
                      />
                    ))}
                  </Form>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      <Button
        variant="outline"
        onClick={() => onChange({
          ...state,
          servers: [...state.servers, newServer(`Server ${state.servers.length + 1}`)],
        })}
      >
        <Plus size={16} aria-hidden="true" /> Add server
      </Button>
    </div>
  );
};
