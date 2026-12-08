import { type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './collapsible';
import './workspace-disclosure.css';

interface DisclosureToggleProps {
  title: string;
  description?: string;
  inlineDetail?: string;
  count?: number;
  icon?: LucideIcon;
  open: boolean;
  className?: string;
  label?: string;
  toggleText?: string;
  indicator?: 'chevron' | 'arrow';
}

/** Shared visual trigger; Base UI owns activation, aria-expanded and aria-controls. */
export const WorkspaceDisclosureToggle = ({
  title, description, inlineDetail, count, icon: Icon, open, className, label, toggleText, indicator = 'chevron',
}: DisclosureToggleProps) => (
  <CollapsibleTrigger className={cn('workspace-disclosure-toggle', className)} aria-label={label}>
    {Icon && <Icon className="workspace-disclosure-icon" size={20} aria-hidden="true" />}
    <span className="workspace-disclosure-copy"><strong>{title}{count !== undefined && <span className="workspace-disclosure-count"><span aria-hidden="true"> · </span>{count}</span>}</strong>{inlineDetail && <small className="workspace-disclosure-inline-detail">{inlineDetail}</small>}{description && <small>{description}</small>}</span>
    {indicator === 'arrow' ? (open ? <ArrowUp size={18} className="workspace-chevron" aria-hidden="true" /> : <ArrowDown size={18} className="workspace-chevron" aria-hidden="true" />) : toggleText ? <span className="workspace-disclosure-action" aria-hidden="true">{toggleText}<ChevronDown size={18} className={open ? 'workspace-chevron is-open' : 'workspace-chevron'} aria-hidden="true" /></span> : <ChevronDown size={18} className={open ? 'workspace-chevron is-open' : 'workspace-chevron'} aria-hidden="true" />}
  </CollapsibleTrigger>
);

interface WorkspaceDisclosureProps extends Omit<DisclosureToggleProps, 'label'> {
  id?: string;
  onToggle: () => void;
  action?: ReactNode;
  children: ReactNode;
}

/** Controlled disclosure: separate action buttons and print-safe mounted content. */
export const WorkspaceDisclosure = ({
  id, title, description, inlineDetail, count, icon, open, onToggle, children, className, action, toggleText, indicator,
}: WorkspaceDisclosureProps) => {
  const toggle = <WorkspaceDisclosureToggle title={title} description={description} inlineDetail={inlineDetail} count={count} icon={icon}
    open={open} toggleText={toggleText} indicator={indicator} className="no-print" />;
  return (
    <Collapsible render={<section />} id={id} className={cn('workspace-disclosure', className)}
      data-workspace-open={open} open={open} onOpenChange={next => { if (next !== open) onToggle(); }}>
      {action ? <div className="workspace-disclosure-header no-print">{toggle}{action}</div> : toggle}
      <CollapsibleContent keepMounted hidden={false} className="workspace-disclosure-body" data-workspace-open={open}>
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
};
