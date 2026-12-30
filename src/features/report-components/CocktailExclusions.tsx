import { LocationErrors } from '@/components/ui/validation';
import { exclusionFieldId } from '@/lib/validation-targets';
import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { cocktailTotalCents } from '@/lib/cocktails';
import { cents, usd } from '@/lib/money';

type ExclusionField = 'excludedSales' | 'excludedQuantities';

interface CocktailExclusionsProps {
  server: ServerReport;
  drinks: DrinkPreset[];
  serverIndex: number;
  onEdit: (drinkId: string, value: string, field: ExclusionField) => void;
  onClearSavedExclusions: () => void;
}

const subtotal = (quantity: string, drink: DrinkPreset): string => {
  try {
    return usd(cocktailTotalCents(quantity, drink.price, drink.name));
  } catch {
    return 'Check quantity/price';
  }
};

export const CocktailExclusions = ({
  server,
  drinks,
  serverIndex,
  onEdit,
  onClearSavedExclusions,
}: CocktailExclusionsProps) => {
  const savedEntries = drinks.filter(drink =>
    (server.excludedSales[drink.id] ?? '').trim() !== ''
  );

  let totalExcludedCents = 0;
  let validExclusions = true;
  for (const drink of drinks) {
    try {
      totalExcludedCents += cocktailTotalCents(
        server.excludedQuantities[drink.id] ?? '0',
        drink.price,
        drink.name
      ) + cents(server.excludedSales[drink.id] ?? '', `${drink.name} saved exclusion`);
    } catch {
      validExclusions = false;
    }
  }

  return (
    <section className="sub-panel cocktail-exclusions" aria-label="Excluded cocktail quantities">
      <div className="cocktail-exclusions-heading">
        <div>
          <h3>Excluded cocktails</h3>
        </div>
        <div className="cocktail-exclusions-total">
          <span>Total excluded</span>
          <output aria-live="polite">
            {validExclusions ? usd(totalExcludedCents) : 'Check entries'}
          </output>
        </div>
      </div>

      <Form
        className="cocktail-quantity-list"
        aria-label={`Excluded cocktail quantities for server ${serverIndex + 1}`}
      >
        <div className="cocktail-quantity-header" aria-hidden="true"><span>Name</span><span>Qty</span><span>Total</span></div>
        {drinks.map(drink => {
          const entered = server.excludedQuantities[drink.id] ?? '0';
          return (
            <div key={drink.id} className="cocktail-quantity-item">
              <div className="cocktail-quantity-name">
                <strong>{drink.name || 'Unnamed cocktail'}</strong>
                <small data-unit-price={drink.price ? true : undefined}>{drink.price ? `${drink.price} each` : 'Set price above'}</small>
              </div>
              <Field
                id={exclusionFieldId(server.id,drink.id)}
                label="Qty"
                aria-label={`${drink.name || 'Unnamed cocktail'} quantity`}
                inputMode="numeric"
                placeholder="0"
                value={entered}
                onFocus={event => event.currentTarget.select()}
                onChange={event => onEdit(drink.id, event.target.value, 'excludedQuantities')}
                onBlur={event => {
                  if (event.target.value.trim() === '') {
                    onEdit(drink.id, '0', 'excludedQuantities');
                  }
                }}
              />
              <output aria-label={`${drink.name || 'Unnamed cocktail'} subtotal`} className="cocktail-line-total">
                {subtotal(entered, drink)}
              </output>
            </div>
          );
        })}
      </Form>

      {savedEntries.length > 0 && (
        <div className="cocktail-legacy-note" role="note" id={`legacy-exclusions-${server.id}`} tabIndex={-1}>
          <LocationErrors id={`legacy-exclusions-${server.id}`} />
          <span>Older dollar exclusions are included in the total.</span>
          <button
            type="button"
            className="cocktail-legacy-clear"
            onClick={onClearSavedExclusions}
          >
            Clear old amounts
          </button>
        </div>
      )}
    </section>
  );
};
