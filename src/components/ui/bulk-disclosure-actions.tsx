import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { Button } from './button';
import { allDisclosuresExpanded, anyDisclosureExpanded } from '@/lib/disclosure-state';
import './bulk-disclosure-actions.css';

interface BulkDisclosureProps<T extends string> {
  label: string;
  ids: readonly T[];
  expanded: ReadonlySet<T>;
  onExpandAll: () => void;
  onCloseAll: () => void;
}

/** The same controls for roster sections, POS reports and checkout details. */
export function BulkDisclosureActions<T extends string>({ label, ids, expanded, onExpandAll, onCloseAll }: BulkDisclosureProps<T>) {
  return (
    <div className="bulk-disclosure-actions no-print" role="group" aria-label={label}>
      <Button variant="ghost" size="sm" aria-label={`Expand all · ${label}`} disabled={!ids.length || allDisclosuresExpanded(ids, expanded)} onClick={onExpandAll}>
        <ChevronsUpDown size={16} aria-hidden="true" /> Expand all
      </Button>
      <Button variant="ghost" size="sm" aria-label={`Collapse all · ${label}`} disabled={!anyDisclosureExpanded(ids, expanded)} onClick={onCloseAll}>
        <ChevronsDownUp size={16} aria-hidden="true" /> Collapse all
      </Button>
    </div>
  );
}
