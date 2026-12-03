import { useId, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import './workspace-disclosure.css';

interface WorkspaceDisclosureProps {
  title: string;
  description: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** Accessible reusable disclosure; expanded contents always print. */
export const WorkspaceDisclosure = ({
  title, description, open, onToggle, children,
}: WorkspaceDisclosureProps) => {
  const detailsId = useId();

  return (
    <section className="workspace-disclosure">
      <button
        type="button"
        className="workspace-disclosure-toggle no-print"
        aria-expanded={open}
        aria-controls={detailsId}
        onClick={onToggle}
      >
        <span><strong>{title}</strong><small>{description}</small></span>
        <ChevronDown
          size={18}
          className={open ? 'workspace-chevron is-open' : 'workspace-chevron'}
          aria-hidden="true"
        />
      </button>
      <div id={detailsId} className="workspace-disclosure-body" data-open={open}>
        {children}
      </div>
    </section>
  );
};
