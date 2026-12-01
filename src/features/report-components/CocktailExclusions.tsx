import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Choice, Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { cocktailTotalCents } from '@/lib/cocktails';
import { cents, usd } from '@/lib/money';

type ExclusionField = 'excludedSales' | 'excludedQuantities';

interface CocktailExclusionsProps {
  server: ServerReport;
  drinks: DrinkPreset[];
  serverIndex: number;
  onEdit: (drinkId: string, value: string, field: ExclusionField) => void;
}

const formatSubtotal = (quantity: string, drink: DrinkPreset): string => {
  try {
    return usd(cocktailTotalCents(quantity, drink.price, drink.name));
  } catch {
    return 'Check entry';
  }
};

const totalExcluded = (server: ServerReport, drinks: DrinkPreset[]): string => {
  try {
    const total = drinks.reduce((sum, drink) => {
      const fromQuantity = cocktailTotalCents(
        server.excludedQuantities[drink.id] ?? '',
        drink.price,
        drink.name
      );
      const savedAmount = cents(server.excludedSales[drink.id] ?? '', `${drink.name} saved amount`);
      return sum + fromQuantity + savedAmount;
    }, 0);
    return usd(total);
  } catch {
    return 'Check entries';
  }
};

export const CocktailExclusions = ({
  server,
  drinks,
  serverIndex,
  onEdit,
}: CocktailExclusionsProps) => {
  const [selectedId, setSelectedId] = useState('');
  const selected = drinks.find(drink => drink.id === selectedId) ?? drinks[0];
  // Keep the active quantity editor visible and show only other entered cocktails below.
  // This avoids repeating the full price list (or the active cocktail) for each server.
  const enteredDrinks = drinks.filter(drink => {
    const quantity = (server.excludedQuantities[drink.id] ?? '').trim();
    return drink.id !== selected?.id && quantity !== '' && quantity !== '0';
  });
  const savedEntries = drinks.filter(drink =>
    (server.excludedSales[drink.id] ?? '').trim() !== ''
  );

  if (!selected) return null;

  return (
    <section className="sub-panel cocktail-exclusions" aria-label="Excluded cocktail sales">
      <div className="cocktail-exclusions-heading">
        <div>
          <h3>Excluded cocktail sales</h3>
          <p>Choose a cocktail and enter the quantity. Prices come from the shared list above.</p>
        </div>
        <div className="cocktail-exclusions-total">
          <span>Total excluded</span>
          <output aria-live="polite">{totalExcluded(server, drinks)}</output>
        </div>
      </div>
      <Form className="cocktail-picker" aria-label={`Excluded cocktails for server ${serverIndex + 1}`}>
        <Choice
          label="Cocktail"
          value={selected.id}
          onChange={event => setSelectedId(event.target.value)}
        >
          {drinks.map(drink => (
            <option key={drink.id} value={drink.id}>
              {drink.name || 'Unnamed cocktail'}
            </option>
          ))}
        </Choice>
        <Field
          label="Total Qty"
          inputMode="numeric"
          placeholder="0"
          value={server.excludedQuantities[selected.id] ?? ''}
          hint={selected.price ? `Unit price: ${selected.price} each` : 'Set a unit price above'}
          onChange={event => onEdit(selected.id, event.target.value, 'excludedQuantities')}
        />
        <div className="cocktail-selected-subtotal">
          <span>Subtotal</span>
          <output aria-live="polite">
            {formatSubtotal(server.excludedQuantities[selected.id] ?? '', selected)}
          </output>
        </div>
      </Form>
      {enteredDrinks.length > 0 && (
        <div className="cocktail-entered" aria-label="Other entered cocktails">
          <h4>Other cocktails entered</h4>
          {enteredDrinks.map(drink => (
            <div key={drink.id} className="cocktail-entry-row">
              <div className="cocktail-entry-name">{drink.name || 'Unnamed cocktail'}</div>
              <Field
                label="Total Qty"
                inputMode="numeric"
                placeholder="0"
                value={server.excludedQuantities[drink.id] ?? ''}
                hint={drink.price ? `Unit price: $${drink.price} each` : 'Set a unit price above'}
                onChange={event => onEdit(drink.id, event.target.value, 'excludedQuantities')}
              />
              <div className="cocktail-entry-subtotal">
                <span>Subtotal</span>
                <output aria-live="polite">{formatSubtotal(server.excludedQuantities[drink.id] ?? '', drink)}</output>
              </div>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Clear ${drink.name} quantity`}
                onClick={() => onEdit(drink.id, '', 'excludedQuantities')}
              >
                <Trash2 size={14} aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
      )}
      {savedEntries.length > 0 && (
        <details className="cocktail-saved-legacy">
          <summary>
            Previously saved dollar exclusions included ({savedEntries.length}). Open to review or clear.
          </summary>
          <p>These are included in Total excluded. Clear an amount when you replace it with a quantity to avoid double counting.</p>
          <Form className="form-grid" aria-label={`Saved dollar exclusions for server ${serverIndex + 1}`}>
            {savedEntries.map(drink => (
              <Field
                key={drink.id}
                label={drink.name}
                adornment="$"
                inputMode="decimal"
                value={server.excludedSales[drink.id] ?? ''}
                onChange={event => onEdit(drink.id, event.target.value, 'excludedSales')}
              />
            ))}
          </Form>
        </details>
      )}
    </section>
  );
};
