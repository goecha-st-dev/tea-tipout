import type { ReactNode, KeyboardEvent } from 'react';
import { adjacentField, isEntryControl } from '@/lib/field-navigation';
import { focusedFieldScrollDelta } from '@/lib/keyboard-viewport';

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
  if (event.target.enterKeyHint === 'done') return;
  const next = adjacentField(event.currentTarget, event.target, 1);
  if (next) {
    event.preventDefault();
    if (event.target.closest('[data-entry-scope="report"]')) {
      // Avoid the browser's automatic document scroll before iOS adjusts its
      // visual viewport. Keep focus synchronous for keyboard activation.
      next.focus({ preventScroll: true });
      requestAnimationFrame(() => {
        if (document.activeElement !== next || !next.getClientRects().length) return;
        const viewport = window.visualViewport;
        if (viewport && Math.abs(viewport.scale - 1) >= .05) return;
        const rect = next.getBoundingClientRect();
        const delta = focusedFieldScrollDelta(rect.top, rect.bottom,
          viewport?.offsetTop ?? 0, viewport?.height ?? window.innerHeight);
        if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
      });
    } else {
      next.focus();
    }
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
