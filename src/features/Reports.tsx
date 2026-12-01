import { Plus, ReceiptText, Trash2, Wine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { REPORT_FIELDS } from '@/config/ui';
import { newId, newServer } from '@/lib/defaults';

interface ReportsProps {
  state: ServiceState;
  onChange: (value: ServiceState) => void;
}

export const Reports = ({ state, onChange }: ReportsProps) => {
  const editServerField = (
    id: string,
    key: Exclude<keyof ServerReport, 'id' | 'excludedSales'>,
    value: string
  ) => {
    onChange({
      ...state,
      servers: state.servers.map((server) =>
        server.id === id ? { ...server, [key]: value } : server
      ),
    });
  };

  const editExcluded = (id: string, drinkId: string, amount: string) => {
    onChange({
      ...state,
      servers: state.servers.map((server) =>
        server.id === id
          ? { ...server, excludedSales: { ...server.excludedSales, [drinkId]: amount } }
          : server
      ),
    });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle><Wine className="inline-icon" /> Excluded tea-made cocktails</CardTitle>
            <p>Deduct these sales before calculating the 5% bartender pool. Add other excluded cocktails when needed.</p>
          </div>
        </CardHeader>
        <CardContent>
          <Form className="preset-grid" aria-label="Excluded cocktail names">
            {state.drinks.map((drink, index) => (
              <div className="preset-row" key={drink.id}>
                <Field
                  label={`Cocktail ${index + 1}`}
                  value={drink.name}
                  onChange={(event) => onChange({
                    ...state,
                    drinks: state.drinks.map((item) =>
                      item.id === drink.id ? { ...item, name: event.target.value } : item
                    ),
                  })}
                />
                <Button
                  variant="ghost"
                  aria-label={`Remove ${drink.name}`}
                  onClick={() => onChange({
                    ...state,
                    drinks: state.drinks.filter((item) => item.id !== drink.id),
                  })}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            ))}
          </Form>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onChange({
              ...state,
              drinks: [...state.drinks, { id: newId(), name: 'New cocktail' }],
            })}
          >
            <Plus size={15} /> Add cocktail
          </Button>
        </CardContent>
      </Card>

      {state.servers.map((server, index) => (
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
                servers: state.servers.filter((item) => item.id !== server.id),
              })}
            >
              <Trash2 size={17} />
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
                  onChange={(event) => editServerField(server.id, key, event.target.value)}
                />
              ))}
            </Form>
            {state.drinks.length > 0 && (
              <div className="sub-panel">
                <h3>Excluded cocktail sales for {server.name || `Server ${index + 1}`}</h3>
                <Form className="form-grid" aria-label={`Excluded cocktail sales for server ${index + 1}`}>
                  {state.drinks.map((drink) => (
                    <Field
                      key={drink.id}
                      label={drink.name || 'Cocktail'}
                      adornment="$"
                      value={server.excludedSales[drink.id] || ''}
                      inputMode="decimal"
                      placeholder="0.00"
                      onChange={(event) => editExcluded(server.id, drink.id, event.target.value)}
                    />
                  ))}
                </Form>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
      <Button
        variant="outline"
        onClick={() => onChange({
          ...state,
          servers: [...state.servers, newServer(`Server ${state.servers.length + 1}`)],
        })}
      >
        <Plus size={16} /> Add server
      </Button>
    </div>
  );
};
