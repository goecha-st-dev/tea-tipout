import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './button';
import { adjacentCategories } from '@/lib/category-navigation';

interface CategoryNavigationProps<T extends string> {
  categories: readonly T[];
  active: T;
  labels: Record<T, string>;
  onSelect: (category: T) => void;
  label?: string;
}

/** Compact footer navigation for a single-category mobile workspace. */
export function CategoryNavigation<T extends string>({ categories, active, labels, onSelect, label = 'Adjacent support categories' }: CategoryNavigationProps<T>) {
  const { previous, next } = adjacentCategories(categories, active);
  return <nav className="category-navigation no-print" aria-label={label}>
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

interface CategoryTabsProps<T extends string> {
  categories: readonly T[];
  active: T;
  onSelect: (category: T) => void;
  renderCategory: (category: T) => ReactNode;
  label: string;
  panelId: (category: T) => string;
  className?: string;
  hasMisc?: boolean;
}

/** Shared selectable category tiles for report and support workspaces. */
export function CategoryTabs<T extends string>({ categories, active, onSelect, renderCategory, label, panelId, className = '', hasMisc }: CategoryTabsProps<T>) {
  return <nav className={`support-role-tabs no-print ${className}`} data-has-misc={hasMisc} aria-label={label}>
    {categories.map(category => <button key={category} type="button"
      className={active === category ? 'support-role-tab is-selected' : 'support-role-tab'}
      aria-pressed={active === category} aria-controls={panelId(category)}
      onClick={() => onSelect(category)}>
      {renderCategory(category)}
    </button>)}
  </nav>;
}
