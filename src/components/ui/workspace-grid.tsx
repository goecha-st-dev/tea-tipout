import { useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Form } from './form';
import { FieldHintTargetContext } from './field-hint-target';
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

/** Keep field descriptions in DOM order after the entire employee row, not in a narrow cell. */
function EditableGridRow({ label, children }: { label: string; children: ReactNode }) {
  const [hintTarget, setHintTarget] = useState<HTMLDivElement | null>(null);
  return <Form className="editable-grid-row" aria-label={label}>
    <FieldHintTargetContext.Provider value={hintTarget}>
      {children}
      <div className="editable-grid-row-hints" ref={setHintTarget} />
    </FieldHintTargetContext.Provider>
  </Form>;
}

/** Column configuration is the single source of truth for headers and editable rows. */
export function EditableWorkspaceGrid<T extends { id: string }>({ items, columns, label, rowLabel, renderDetails, layout }: {
  items: readonly T[];
  columns: readonly EditableGridColumn<T>[];
  label: string;
  rowLabel: (item: T) => string;
  renderDetails?: (item: T, index: number) => ReactNode;
  layout?: 'compact-five';
}) {
  if (!items.length) return null;
  const style = { '--editable-columns': columns.map(column => column.width).join(' ') } as CSSProperties;
  return <div className="editable-workspace-grid" data-layout={layout} aria-label={label} style={style} role="group">
    <div className="editable-grid-track editable-grid-heading" aria-hidden="true">
      {columns.map(column => <span key={column.key} data-align={column.align}>{column.label}</span>)}
    </div>
    {items.map((item,index) => <EditableGridRow key={item.id} label={rowLabel(item)}>
      <div className="editable-grid-track">
        {columns.map(column => <div className="editable-grid-cell" data-column={column.key} data-label={column.label} data-align={column.align} key={column.key}>{column.render(item,index)}</div>)}
      </div>
      {renderDetails?.(item,index)}
    </EditableGridRow>)}
  </div>;
}
