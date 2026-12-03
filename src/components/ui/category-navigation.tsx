import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './button';
import { adjacentCategories } from '@/lib/category-navigation';

interface CategoryNavigationProps<T extends string> {
  categories: readonly T[];
  active: T;
  labels: Record<T, string>;
  onSelect: (category: T) => void;
}

/** Compact footer navigation for a single-category mobile workspace. */
export function CategoryNavigation<T extends string>({ categories, active, labels, onSelect }: CategoryNavigationProps<T>) {
  const { previous, next } = adjacentCategories(categories, active);
  return <nav className="category-navigation no-print" aria-label="Adjacent support categories">
    <Button variant="outline" size="sm" disabled={previous === undefined}
      aria-label={previous === undefined ? 'Previous category unavailable' : 'Previous: ' + labels[previous]}
      onClick={() => { if (previous !== undefined) onSelect(previous); }}>
      <ChevronLeft size={20} aria-hidden="true" /><span>{previous === undefined ? 'Previous' : labels[previous]}</span>
    </Button>
    <Button variant="outline" size="sm" disabled={next === undefined}
      aria-label={next === undefined ? 'Next category unavailable' : 'Next: ' + labels[next]}
      onClick={() => { if (next !== undefined) onSelect(next); }}>
      <span>{next === undefined ? 'Next' : labels[next]}</span><ChevronRight size={20} aria-hidden="true" />
    </Button>
  </nav>;
}
