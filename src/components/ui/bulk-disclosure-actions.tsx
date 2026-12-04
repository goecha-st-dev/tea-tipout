import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { Button } from './button';
import { bulkDisclosureAvailability } from '@/lib/disclosure-state';
import './bulk-disclosure-actions.css';

interface BulkDisclosureProps<T extends string> {
  label: string;
  ids: readonly T[];
  expanded: ReadonlySet<T>;
  onExpandAll: () => void;
  onCloseAll: () => void;
}

/** Show only available bulk actions; icons share one compact, accessible surface. */
export function BulkDisclosureActions<T extends string>({ label, ids, expanded, onExpandAll, onCloseAll }: BulkDisclosureProps<T>) {
  const { canExpand, canCollapse } = bulkDisclosureAvailability(ids, expanded);
  if (!canExpand && !canCollapse) return null;
  return (
    <div className="bulk-disclosure-actions no-print" role="group" aria-label={label}>
      {canExpand && <Button key="expand" variant="ghost" size="sm" aria-label={`Expand all · ${label}`} title="Expand all" onClick={onExpandAll}>
        <ChevronsUpDown size={20} aria-hidden="true" />
      </Button>}
      {canCollapse && <Button key="collapse" variant="ghost" size="sm" aria-label={`Collapse all · ${label}`} title="Collapse all" onClick={onCloseAll}>
        <ChevronsDownUp size={20} aria-hidden="true" />
      </Button>}
    </div>
  );
}
