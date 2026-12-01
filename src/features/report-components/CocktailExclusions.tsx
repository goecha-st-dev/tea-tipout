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

  let liquorCents: number | null = null;
  try {
    liquorCents = cents(server.liquorSales, 'Liquor sales');
  } catch {
    // The settlement calculator reports invalid inputs.
  }
  const eligibleCents = liquorCents !== null && validExclusions
    ? liquorCents - totalExcludedCents
    : null;
  const barTipoutCents = eligibleCents !== null && eligibleCents >= 0
    ? Math.floor((eligibleCents * 5 + 50) / 100)
    : null;

  return (
    <section className="sub-panel cocktail-exclusions" aria-label="Excluded cocktails and bartender tipout">
      <div className="cocktail-exclusions-heading">
        <div>
          <h3>Excluded cocktail quantities</h3>
          <p>All cocktails appear automatically. Enter a quantity for each item sold.</p>
        </div>
        <div className="cocktail-exclusions-total">
          <span>Total excluded</span>
          <output aria-live="polite">
            {validExclusions ? usd(totalExcludedCents) : 'Check entries'}
          </output>
        </div>
      </div>

      <Form
        className="cocktail-quantity-grid"
        aria-label={`Excluded cocktail quantities for server ${serverIndex + 1}`}
      >
        {drinks.map(drink => {
          const entered = server.excludedQuantities[drink.id] ?? '0';
          return (
            <div key={drink.id} className="cocktail-quantity-card">
              <div className="cocktail-quantity-card-header">
                <span className="cocktail-quantity-name">{drink.name || 'Unnamed cocktail'}</span>
                <output aria-label={`${drink.name} subtotal`} className="cocktail-line-total">
                  {subtotal(entered, drink)}
                </output>
              </div>
              <Field
                label="Total Qty"
                inputMode="numeric"
                placeholder="0"
                value={entered}
                hint={drink.price ? `Unit price: $${drink.price}` : 'Set price in the cocktail list above'}
                onFocus={event => event.currentTarget.select()}
                onChange={event => onEdit(drink.id, event.target.value, 'excludedQuantities')}
                onBlur={event => {
                  if (event.target.value.trim() === '') {
                    onEdit(drink.id, '0', 'excludedQuantities');
                  }
                }}
              />
            </div>
          );
        })}
      </Form>

      <div className="bar-tipout-summary" aria-label="Bartender tipout breakdown">
        <div className="bar-tipout-title">
          <h4>Bar tipout</h4>
          <small>5% of liquor sales after cocktail exclusions</small>
        </div>
        <div className="bar-tipout-lines">
          <div><span>Liquor sales</span><strong>{liquorCents !== null ? usd(liquorCents) : 'Check amount'}</strong></div>
          <div><span>Less excluded cocktails</span><strong>{validExclusions ? `−${usd(totalExcludedCents)}` : 'Check entries'}</strong></div>
          <div><span>Eligible liquor sales</span><strong>{eligibleCents !== null && eligibleCents >= 0 ? usd(eligibleCents) : 'Check entries'}</strong></div>
          <div className="bar-tipout-total"><span>Bar tipout (5%)</span><strong>{barTipoutCents !== null ? usd(barTipoutCents) : 'Check entries'}</strong></div>
        </div>
      </div>

      {savedEntries.length > 0 && (
        <details className="cocktail-saved-legacy">
          <summary>Previously saved dollar exclusions included ({savedEntries.length})</summary>
          <p>These are included in the excluded total. Clear an old amount if you replace it with a quantity, to avoid double counting.</p>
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
