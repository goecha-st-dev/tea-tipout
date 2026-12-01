import type { ReactNode } from 'react';

interface LayoutProps {
  header: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

export const Layout = ({ header, footer, children }: LayoutProps) => (
  <div className="app-shell">
    <a className="sr-only focus:not-sr-only" href="#main-content">Skip to content</a>
    {header}
    <main id="main-content">{children}</main>
    {footer && <footer className="app-footer no-print">{footer}</footer>}
  </div>
);
