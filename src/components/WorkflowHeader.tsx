import { useEffect, useRef, type MouseEvent } from 'react';
import { Download, Ellipsis, FileUp, RotateCcw } from 'lucide-react';
import { BeeMotif } from '@/components/TeaMotif';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { APP_TEXT } from '@/config/ui';

interface WorkflowHeaderProps {
  serviceDate: string;
  onDateChange: (date: string) => void;
  onNewService: () => void;
  onBackup: () => void;
  onImport: () => void;
}

/** Compact service chrome. Rarely used actions live in one accessible disclosure. */
export const WorkflowHeader = ({
  serviceDate, onDateChange, onNewService, onBackup, onImport,
}: WorkflowHeaderProps) => {
  const menuRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const closeWhenOutside = (event: PointerEvent) => {
      if (menuRef.current?.open && !menuRef.current.contains(event.target as Node)) {
        menuRef.current.open = false;
      }
    };
    document.addEventListener('pointerdown', closeWhenOutside);
    return () => document.removeEventListener('pointerdown', closeWhenOutside);
  }, []);

  const runAction = (action: () => void) => (event: MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.closest('details')?.removeAttribute('open');
    action();
  };

  return (
    <header className="site-header no-print">
      <div className="brand">
        <h1>{APP_TEXT.title}</h1>
        <BeeMotif className="brand-bee" />
      </div>
      <div className="header-actions">
        <Field
          label="Service date"
          className="header-date-field"
          type="date"
          value={serviceDate}
          onChange={event => onDateChange(event.target.value)}
        />
        <details className="service-actions" ref={menuRef}>
          <summary aria-label="More service actions">
            <Ellipsis size={19} aria-hidden="true" />
            <span>More</span>
          </summary>
          <div className="service-actions-menu">
            <Button type="button" variant="ghost" onClick={runAction(onBackup)}>
              <Download size={16} aria-hidden="true" /> Export backup
            </Button>
            <Button type="button" variant="ghost" onClick={runAction(onImport)}>
              <FileUp size={16} aria-hidden="true" /> Import backup
            </Button>
            <Button type="button" variant="ghost" onClick={runAction(onNewService)}>
              <RotateCcw size={16} aria-hidden="true" /> New service
            </Button>
          </div>
        </details>
      </div>
    </header>
  );
};
