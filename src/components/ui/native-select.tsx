import type { ComponentProps } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import './native-select.css';

/** Shadcn Native Select pattern: preserve native mobile picker and form semantics. */
export function NativeSelect({ className, multiple, size, ...props }: ComponentProps<'select'>) {
  const list = multiple || (size !== undefined && size > 1);
  return (
    <div className="native-select-wrapper" data-slot="native-select-wrapper">
      <select data-slot="native-select" className={cn(!list && 'native-select-control', className)}
        multiple={multiple} size={size} {...props} />
      {!list && <ChevronDown data-slot="native-select-icon" className="native-select-icon" size={18} aria-hidden="true" />}
    </div>
  );
}
