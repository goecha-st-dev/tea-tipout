import { Plus, Trash2 } from 'lucide-react';
import { cocktailFieldId } from '@/lib/validation-targets';
import { Button } from '@/components/ui/button';
import { Field, MoneyField } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { cents, usd } from '@/lib/money';

interface CocktailCatalogProps {
  drinks: DrinkPreset[];
  onEdit: (id: string, values: Partial<Pick<DrinkPreset, 'name' | 'price'>>) => void;
  onRemove: (drink: DrinkPreset) => void;
  onAdd: () => void;
}

/** Shared setup is a compact form, not another card inside the accordion. */
export const CocktailCatalog = ({
  drinks, onEdit, onRemove, onAdd,
}: CocktailCatalogProps) => (
  <section className="cocktail-catalog" aria-label="Excluded cocktail definitions">
    <p className="catalog-intro">Set excluded drink names and prices once. Enter quantities on each server report.</p>
    <Form className="preset-grid" aria-label="Excluded cocktail names and unit prices">
      {drinks.map((drink, index) => (
        <div className="preset-row" key={drink.id}>
          <Field
            id={cocktailFieldId(drink.id,'name')}
            label={`Drink ${index + 1}`}
            value={drink.name}
            onChange={event => onEdit(drink.id, { name: event.target.value })}
          />
          <MoneyField
            id={cocktailFieldId(drink.id,'price')}
            label="Unit price"
            value={drink.price}
            onValueChange={value => onEdit(drink.id, { price: value })}
          />
          <Button
            variant="ghost"
            aria-label={`Remove ${drink.name || 'cocktail'}`}
            onClick={() => onRemove(drink)}
          >
            <Trash2 size={16} aria-hidden="true" />
          </Button>
        </div>
      ))}
    </Form>
    <Button variant="outline" size="sm" onClick={onAdd}>
      <Plus size={15} aria-hidden="true" /> Add cocktail
    </Button>
  </section>
);

/** Read-only catalog preview. Uses the live service definitions, not the defaults. */
export const CocktailCatalogSummary = ({ drinks }: { drinks: readonly DrinkPreset[] }) => {
  const priceLabel = (price: string) => {
    if (!price.trim()) return 'Set price';
    try { return usd(cents(price)); } catch { return 'Check price'; }
  };
  return (
    <div className="cocktail-catalog-preview">
      {drinks.length ? (
        <div className="cocktail-preview-grid">
          {drinks.slice(0, 4).map(drink => (
            <div className="cocktail-preview-item" key={drink.id}>
              <span>{drink.name.trim() || 'Unnamed drink'}</span>
              <strong>{priceLabel(drink.price)}</strong>
            </div>
          ))}
        </div>
      ) : <p>No excluded cocktails. Tap Edit to add one.</p>}
      {drinks.length > 4 && <p>+{drinks.length - 4} more · Edit to view all</p>}
    </div>
  );
};
