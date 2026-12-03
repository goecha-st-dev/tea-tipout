import { useId, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

interface SettlementDisclosureProps {
  title: string;
  description: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** Print-safe controlled disclosure: full detail remains available on paper. */
export const SettlementDisclosure = ({
  title, description, open, onToggle, children,
}: SettlementDisclosureProps) => {
  const detailsId = useId();

  return (
    <section className="settlement-disclosure">
      <button
        type="button"
        className="settlement-disclosure-toggle no-print"
        aria-expanded={open}
        aria-controls={detailsId}
        onClick={onToggle}
      >
        <span><strong>{title}</strong><small>{description}</small></span>
        <ChevronDown size={18} className={open ? 'settlement-chevron is-open' : 'settlement-chevron'} aria-hidden="true" />
      </button>
      <div id={detailsId} className="settlement-reveal" data-open={open}>
        {children}
      </div>
    </section>
  );
};
