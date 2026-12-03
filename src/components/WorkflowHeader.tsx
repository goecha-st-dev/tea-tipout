import { useEffect, useRef, type MouseEvent } from 'react';
import { Download, Ellipsis, FileUp, RotateCcw, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { APP_TEXT } from '@/config/ui';

interface WorkflowHeaderProps {
  serviceDate: string;
  onDateChange: (date: string) => void;
  onNewService: () => void;
  onBackup: () => void;
  onImport: () => void;
  onSettings: () => void;
}

/** Compact heritage branding and accessible, low-frequency service controls. */
export const WorkflowHeader = ({
  serviceDate, onDateChange, onNewService, onBackup, onImport, onSettings,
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
        <div className="brand-logo-frame">
          <span className="brand-logo-fallback" aria-hidden="true">BP</span>
          <img
            className="brand-logo"
            src="https://marriott.cdn.tambourine.com/the-brown-palace-hotel-and-spa/media/thebrownpalacehotelandspaautographcollectionmds-email-logo-01-68f63eebe9fda.png"
            alt="The Brown Palace Hotel and Spa crest"
            width={72}
            height={88}
            loading="eager"
            decoding="async"
            onError={event => { event.currentTarget.hidden = true; }}
          />
        </div>
        <div className="brand-heading">
          <span className="eyebrow">{APP_TEXT.eyebrow}</span>
          <div className="brand-title">
            <h1>{APP_TEXT.title}</h1>
            <img
              className="brand-favicon-bee"
              src={`${import.meta.env.BASE_URL}bee.png`}
              alt=""
              aria-hidden="true"
              width={22}
              height={22}
              decoding="async"
            />
          </div>
        </div>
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
            <Button type="button" variant="ghost" onClick={runAction(onSettings)}>
              <Settings2 size={16} aria-hidden="true" /> Settings & About
            </Button>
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
