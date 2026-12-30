import { useState, type ComponentProps, type HTMLAttributes, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './collapsible';
import './workspace-disclosure.css';

/** Compose custom card headers without duplicating the controlled state adapter. */
export function WorkspaceDisclosureRoot({ open, onToggle, ...props }: Omit<ComponentProps<typeof Collapsible>, 'open' | 'defaultOpen' | 'onOpenChange'> & {
  open: boolean;
  onToggle: () => void;
}) {
  return <Collapsible {...props} open={open} onOpenChange={next => { if (next !== open) onToggle(); }} />;
}

/** Keep print/export-oriented content mounted; ordinary editable rosters retain native panel lifecycle. */
export function WorkspaceDisclosurePanel({ printSafe = false, ...props }: ComponentProps<typeof CollapsibleContent> & { printSafe?: boolean }) {
  return <CollapsibleContent {...props} {...(printSafe ? { keepMounted: true, hidden: false } : {})} />;
}

/** Independent actions sit beside the trigger, never inside its button. */
export function WorkspaceDisclosureHeader({ className = 'workspace-disclosure-header', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={className} data-disclosure-header="" />;
}

interface DisclosureToggleProps {
  title: string;
  description?: string;
  count?: number;
  icon?: LucideIcon;
  open: boolean;
  className?: string;
  label?: string;
  toggleText?: string;
  summary?: ReactNode;
  indicator?: 'chevron' | 'arrow';
}

/** Shared visual trigger; Base UI owns activation, aria-expanded and aria-controls. */
export const WorkspaceDisclosureToggle = ({
  title, description, count, icon: Icon, open, className, label, toggleText, summary, indicator = 'chevron',
}: DisclosureToggleProps) => (
  <CollapsibleTrigger className={cn('workspace-disclosure-toggle', className)} aria-label={label}>
    {Icon && <Icon className="workspace-disclosure-icon" size={20} aria-hidden="true" />}
    <span className="workspace-disclosure-copy"><strong>{title}{count !== undefined && <span className="workspace-disclosure-count"><span aria-hidden="true"> · </span>{count}</span>}</strong>{description && <small>{description}</small>}</span>
    {summary != null && <span className="workspace-disclosure-summary">{summary}</span>}
    {indicator === 'arrow' ? (open ? <ArrowUp size={18} className="workspace-chevron" aria-hidden="true" /> : <ArrowDown size={18} className="workspace-chevron" aria-hidden="true" />) : toggleText ? <span className="workspace-disclosure-action" aria-hidden="true">{toggleText}<ChevronDown size={18} className={open ? 'workspace-chevron is-open' : 'workspace-chevron'} aria-hidden="true" /></span> : <ChevronDown size={18} className={open ? 'workspace-chevron is-open' : 'workspace-chevron'} aria-hidden="true" />}
  </CollapsibleTrigger>
);

type WorkspaceDisclosureProps = Omit<DisclosureToggleProps, 'label' | 'open'> & {
  id?: string;
  action?: ReactNode;
  children: ReactNode;
} & (
  | { open: boolean; onToggle: () => void; defaultOpen?: never }
  | { open?: never; onToggle?: never; defaultOpen?: boolean }
);

/** Shared controlled or local disclosure: separate actions and print-safe mounted content. */
export const WorkspaceDisclosure = ({
  id, title, description, count, icon, open: controlledOpen, onToggle, defaultOpen = false, children, className, action, toggleText, summary, indicator,
}: WorkspaceDisclosureProps) => {
  const [localOpen, setLocalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? localOpen;
  const toggle = <WorkspaceDisclosureToggle title={title} description={description} count={count} icon={icon}
    open={open} toggleText={toggleText} summary={summary} indicator={indicator} className="no-print" />;
  return (
    <WorkspaceDisclosureRoot render={<section />} id={id} className={cn('workspace-disclosure', className)}
      data-workspace-open={open} open={open} onToggle={() => { if (onToggle) onToggle(); else setLocalOpen(current => !current); }}>
      {action ? <WorkspaceDisclosureHeader className="workspace-disclosure-header no-print">{toggle}{action}</WorkspaceDisclosureHeader> : toggle}
      <WorkspaceDisclosurePanel printSafe className="workspace-disclosure-body" data-workspace-open={open}>
        {children}
      </WorkspaceDisclosurePanel>
    </WorkspaceDisclosureRoot>
  );
};
