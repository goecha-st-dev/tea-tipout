import { useRef, type ReactNode } from 'react';
import { EntryNavigation } from './ui/entry-navigation';

interface LayoutProps {
  header: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

export const Layout = ({ header, footer, children }: LayoutProps) => {
  const mainRef = useRef<HTMLElement>(null);
  return (
  <div className="app-shell">
    <a className="sr-only focus:not-sr-only" href="#main-content">Skip to content</a>
    {header}
    <main id="main-content" ref={mainRef}>{children}</main>
    <EntryNavigation root={mainRef} />
    {footer && <footer className="app-footer no-print">{footer}</footer>}
  </div>
  );
};
