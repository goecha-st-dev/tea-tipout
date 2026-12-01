import { RotateCcw, Sparkles } from 'lucide-react';
import { APP_TEXT } from '@/config/ui';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/page-heading';

interface WorkflowHeaderProps {
  onNewService: () => void;
}

export const WorkflowHeader = ({ onNewService }: WorkflowHeaderProps) => (
  <header className="site-header no-print">
    <div className="brand">
      <div className="brand-mark"><Sparkles size={20} aria-hidden="true" /></div>
      <PageHeading level={1} eyebrow={APP_TEXT.eyebrow} title={APP_TEXT.title} />
    </div>
    <div className="header-actions">
      <Button variant="ghost" size="sm" onClick={onNewService}>
        <RotateCcw size={15} aria-hidden="true" /> New service
      </Button>
    </div>
  </header>
);
