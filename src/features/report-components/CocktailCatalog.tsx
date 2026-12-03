import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';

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
            label={`Drink ${index + 1}`}
            value={drink.name}
            onChange={event => onEdit(drink.id, { name: event.target.value })}
          />
          <Field
            label="Unit price"
            adornment="$"
            inputMode="decimal"
            money
            onValueCommit={value => onEdit(drink.id, { price: value })}
            placeholder="0.00"
            value={drink.price}
            onChange={event => onEdit(drink.id, { price: event.target.value })}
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
