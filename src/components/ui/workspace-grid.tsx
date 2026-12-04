import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import './workspace-grid.css';

type WorkspaceGridProps = HTMLAttributes<HTMLDivElement> & {
  columns?: 'two' | 'three';
  mobileSingle?: boolean;
};
type WorkspaceGridItemProps = HTMLAttributes<HTMLDivElement> & {
  expanded?: boolean;
  mobileActive?: boolean;
  children: ReactNode;
};

/** One responsive grid for Reports, Support and Settlement. Content is passed in. */
export const WorkspaceGrid = ({
  columns = 'two', mobileSingle = false, className, ...props
}: WorkspaceGridProps) => (
  <div
    className={cn('workspace-grid', `workspace-grid--${columns}`, className)}
    data-mobile-single={mobileSingle}
    {...props}
  />
);

export const WorkspaceGridItem = ({
  expanded = false, mobileActive = true, className, ...props
}: WorkspaceGridItemProps) => (
  <div
    className={cn('workspace-grid-item', className)}
    data-expanded={expanded}
    data-mobile-active={mobileActive}
    {...props}
  />
);
