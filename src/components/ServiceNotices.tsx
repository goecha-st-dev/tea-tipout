import { Button } from '@/components/ui/button';

interface ServiceNoticesProps {
  draftLocked: boolean;
  historyLocked: boolean;
  storageFailed: boolean;
  duplicateNames?: string[];
  errorCount: number;
  hasServers: boolean;
  onDownloadDamaged: (kind: 'draft' | 'history') => void;
  onDiscardDamaged: (kind: 'draft' | 'history') => void;
  onViewErrors: () => void;
}

/** Shared data-integrity and validation messages; no storage logic here. */
export const ServiceNotices = ({
  draftLocked, historyLocked, storageFailed, duplicateNames = [], errorCount, hasServers,
  onDownloadDamaged, onDiscardDamaged, onViewErrors,
}: ServiceNoticesProps) => (
  <>
    {draftLocked && (
      <div className="notice" role="alert">
        <p>Saved draft could not be read. Its original data is preserved and autosave is paused.</p>
        <Button variant="outline" size="sm" onClick={() => onDownloadDamaged('draft')}>Download unreadable draft</Button>
        <Button variant="ghost" size="sm" onClick={() => onDiscardDamaged('draft')}>Start a new draft</Button>
      </div>
    )}
    {historyLocked && (
      <div className="notice" role="alert">
        <p>Saved settlement history could not be read. It has not been overwritten.</p>
        <Button variant="outline" size="sm" onClick={() => onDownloadDamaged('history')}>Download unreadable history</Button>
        <Button variant="ghost" size="sm" onClick={() => onDiscardDamaged('history')}>Reset saved history</Button>
      </div>
    )}
    {storageFailed && (
      <div className="notice" role="alert">
        Browser storage failed or is unavailable. Export a backup before closing this page.
      </div>
    )}
    {duplicateNames.length > 0 && (
      <div className="notice no-print" role="status">
        <strong>Possible duplicate {duplicateNames.length === 1 ? 'name' : 'names'}: {duplicateNames.join(', ')}.</strong>
        {' '}Check the roster. Same-name employees are allowed.
      </div>
    )}
    {errorCount > 0 && hasServers && (
      <div className="notice no-print" role="status">
        {errorCount} input issue{errorCount === 1 ? '' : 's'} to resolve before settlement.
        <Button variant="ghost" size="sm" className="text-button" onClick={onViewErrors}>
          View details
        </Button>
      </div>
    )}
  </>
);
