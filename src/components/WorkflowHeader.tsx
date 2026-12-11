import { useEffect, useRef, type MouseEvent } from 'react';
import { Share2, Ellipsis, FileUp, RotateCcw, Settings2, Home, Calculator } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PhoneCalculator } from './ui/phone-calculator';
import { Field } from '@/components/ui/field';
import { BuildIdentity } from '@/components/ui/build-identity';
import { APP_TEXT } from '@/config/ui';

interface WorkflowHeaderProps {
  serviceDate: string;
  onDateChange: (date: string) => void;
  onNewService: () => void;
  onHome: () => void;
  onExport: () => void;
  onImport: () => void;
  onSettings: () => void;
}

/** Compact heritage branding and accessible, low-frequency service controls. */
export const WorkflowHeader = ({
  serviceDate, onDateChange, onNewService, onHome, onExport, onImport, onSettings,
}: WorkflowHeaderProps) => {
  const menuRef = useRef<HTMLDetailsElement>(null);
  const calculatorRef = useRef<HTMLDialogElement>(null);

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
          <img
            className="brand-logo bee-emblem"
            src={`${import.meta.env.BASE_URL}bee.png`}
            alt="Tipout Studio bee emblem"
            width={72}
            height={72}
            loading="eager"
            decoding="async"
          />
        </div>
        <div className="brand-heading">
          <span className="eyebrow">{APP_TEXT.eyebrow}</span>
          <h1>{APP_TEXT.title}</h1>
          <BuildIdentity />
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
            <Button type="button" variant="ghost" onClick={runAction(onHome)}>
              <Home size={16} aria-hidden="true" /> Home
            </Button>
            <Button type="button" variant="ghost" onClick={runAction(() => calculatorRef.current?.showModal())}>
              <Calculator size={16} aria-hidden="true" /> Calculator
            </Button>
            <Button type="button" variant="ghost" onClick={runAction(onSettings)}>
              <Settings2 size={16} aria-hidden="true" /> Settings & About
            </Button>
            <Button type="button" variant="ghost" onClick={runAction(onExport)}>
              <Share2 size={16} aria-hidden="true" /> Share & Export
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
      <PhoneCalculator dialogRef={calculatorRef} />
    </header>
  );
};
