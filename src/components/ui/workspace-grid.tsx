import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Form } from './form';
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


export interface EditableGridColumn<T> {
  key: string;
  label: string;
  width: string;
  align?: 'end' | 'center';
  render: (item: T, index: number) => ReactNode;
}

/** Column configuration is the single source of truth for headers and editable rows. */
export function EditableWorkspaceGrid<T extends { id: string }>({ items, columns, label, rowLabel, renderDetails }: {
  items: readonly T[];
  columns: readonly EditableGridColumn<T>[];
  label: string;
  rowLabel: (item: T) => string;
  renderDetails?: (item: T, index: number) => ReactNode;
}) {
  if (!items.length) return null;
  const style = { '--editable-columns': columns.map(column => column.width).join(' ') } as CSSProperties;
  return <div className="editable-workspace-grid" aria-label={label} style={style} role="group">
    <div className="editable-grid-track editable-grid-heading" aria-hidden="true">
      {columns.map(column => <span key={column.key} data-align={column.align}>{column.label}</span>)}
    </div>
    {items.map((item,index) => <Form className="editable-grid-row" key={item.id} aria-label={rowLabel(item)}>
      <div className="editable-grid-track">
        {columns.map(column => <div className="editable-grid-cell" data-align={column.align} key={column.key}>{column.render(item,index)}</div>)}
      </div>
      {renderDetails?.(item,index)}
    </Form>)}
  </div>;
}
