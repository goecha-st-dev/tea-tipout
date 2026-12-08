import type { ReactNode, KeyboardEvent } from 'react';
import { adjacentField, isEntryControl } from '@/lib/field-navigation';

interface LayoutProps {
  header: ReactNode;
  variant?: 'home' | 'workflow';
  footer?: ReactNode;
  children: ReactNode;
}

/** Native mobile keyboard navigation; Enter advances text entry on keyboards
 * that send a key event for their Next action. No custom keyboard accessory. */
const advanceEntry = (event: KeyboardEvent<HTMLElement>) => {
  if (event.defaultPrevented || event.nativeEvent.isComposing || event.key !== 'Enter' ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      !isEntryControl(event.target) || !(event.target instanceof HTMLInputElement) ||
      ['date', 'time', 'month', 'week', 'datetime-local'].includes(event.target.type)) return;
  const next = adjacentField(event.currentTarget, event.target, 1);
  if (next) {
    event.preventDefault();
    next.focus();
  } else {
    event.preventDefault();
    event.target.blur();
  }
};

export const Layout = ({ header, footer, children, variant = 'workflow' }: LayoutProps) => (
  <div className={`app-shell app-shell--${variant}`}>
    <a className="sr-only focus:not-sr-only" href="#main-content">Skip to content</a>
    {header}
    <main id="main-content" onKeyDown={advanceEntry}>{children}</main>
    {footer && <footer className="app-footer no-print">{footer}</footer>}
  </div>
);
