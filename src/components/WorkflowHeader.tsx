import { RotateCcw } from 'lucide-react';
import { APP_TEXT } from '@/config/ui';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/page-heading';
import { BeeMotif } from '@/components/TeaMotif';

interface WorkflowHeaderProps {
  onNewService: () => void;
}

export const WorkflowHeader = ({ onNewService }: WorkflowHeaderProps) => (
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
      <div className="brand-heading"><PageHeading level={1} eyebrow={APP_TEXT.eyebrow} title={APP_TEXT.title} /><BeeMotif className="brand-bee" /></div>
    </div>
    <div className="header-actions">
      <Button variant="ghost" size="sm" onClick={onNewService}>
        <RotateCcw size={15} aria-hidden="true" /> New service
      </Button>
    </div>
  </header>
);
