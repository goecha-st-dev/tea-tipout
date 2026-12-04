import { useId, type ReactNode } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import './workspace-disclosure.css';

interface DisclosureToggleProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  open: boolean;
  onToggle: () => void;
  controls?: string;
  className?: string;
  label?: string;
}

/** Shared accessible disclosure trigger; actions are siblings, never nested. */
export const WorkspaceDisclosureToggle = ({
  title, description, icon: Icon, open, onToggle, controls, className, label,
}: DisclosureToggleProps) => (
  <button type="button" className={cn('workspace-disclosure-toggle', className)}
    aria-expanded={open} aria-controls={controls} aria-label={label} onClick={onToggle}>
    {Icon && <Icon className="workspace-disclosure-icon" size={20} aria-hidden="true" />}
    <span className="workspace-disclosure-copy"><strong>{title}</strong>{description && <small>{description}</small>}</span>
    <ChevronDown size={18} className={open ? 'workspace-chevron is-open' : 'workspace-chevron'} aria-hidden="true" />
  </button>
);

interface WorkspaceDisclosureProps extends Omit<DisclosureToggleProps, 'controls' | 'label'> {
  id?: string;
  action?: ReactNode;
  children: ReactNode;
}

/** Accessible reusable disclosure; expanded contents always print. */
export const WorkspaceDisclosure = ({
  id, title, description, icon, open, onToggle, children, className, action,
}: WorkspaceDisclosureProps) => {
  const detailsId = useId();
  const toggle = <WorkspaceDisclosureToggle title={title} description={description} icon={icon}
    open={open} onToggle={onToggle} controls={detailsId} className="no-print" />;
  return (
    <section id={id} className={cn('workspace-disclosure', className)} data-open={open}>
      {action ? <div className="workspace-disclosure-header no-print">{toggle}{action}</div> : toggle}
      <div id={detailsId} className="workspace-disclosure-body" data-open={open}>
        {children}
      </div>
    </section>
  );
};
