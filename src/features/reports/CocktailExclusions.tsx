import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { cocktailTotalCents } from '@/lib/cocktails';
import { usd } from '@/lib/money';

type ExclusionField = 'excludedSales' | 'excludedQuantities';

interface CocktailExclusionsProps {
  server: ServerReport;
  drinks: DrinkPreset[];
  serverIndex: number;
  onEdit: (drinkId: string, value: string, field: ExclusionField) => void;
}

const subtotal = (quantity: string, drink: DrinkPreset): string => {
  try {
    return usd(cocktailTotalCents(quantity, drink.price, drink.name));
  } catch {
    return 'Check price/qty';
  }
};

export const CocktailExclusions = ({
  server,
  drinks,
  serverIndex,
  onEdit,
}: CocktailExclusionsProps) => {
  const savedDollarEntries = drinks.filter(drink =>
    (server.excludedSales[drink.id] ?? '').trim() !== ''
  );

  return (
    <>
      {drinks.length > 0 && (
        <section className="sub-panel" aria-label="Excluded cocktail quantities">
          <h3>Excluded cocktails for {server.name || `Server ${serverIndex + 1}`}</h3>
          <Form
            className="cocktail-quantity-list"
            aria-label={`Cocktail quantities for server ${serverIndex + 1}`}
          >
            {drinks.map(drink => {
              const quantity = server.excludedQuantities[drink.id] ?? '';

              return (
                <div className="cocktail-quantity-row" key={drink.id}>
                  <Field
                    label={`${drink.name || 'Cocktail'} quantity`}
                    inputMode="numeric"
                    placeholder="0"
                    value={quantity}
                    hint={drink.price ? `$${drink.price} each` : 'Set a unit price above'}
                    onChange={event => onEdit(drink.id, event.target.value, 'excludedQuantities')}
                  />
                  <output className="cocktail-subtotal" aria-label={`${drink.name} excluded total`}>
                    {subtotal(quantity, drink)}
                  </output>
                </div>
              );
            })}
          </Form>
        </section>
      )}

      {savedDollarEntries.length > 0 && (
        <section className="sub-panel legacy-exclusions" aria-label="Previously saved dollar exclusions">
          <h3>Previously saved dollar exclusions</h3>
          <p>
            These amounts are still included. Clear an amount when replacing it with a quantity
            above to prevent double counting.
          </p>
          <Form className="form-grid" aria-label={`Saved dollar exclusions for server ${serverIndex + 1}`}>
            {savedDollarEntries.map(drink => (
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
        </section>
      )}
    </>
  );
};
