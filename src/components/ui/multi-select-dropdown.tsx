import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuCheckboxItem } from './dropdown-menu';
import './multi-select-dropdown.css';

interface MultiSelectDropdownProps<T extends string> {
  label: string;
  placeholder: string;
  options: readonly { value: T; label: string }[];
  selected: readonly T[];
  onChange: (value: T, checked: boolean) => void;
  /** Close when a new selection opens a related editor below the dropdown. */
  closeOnSelect?: boolean;
}

/** Controlled multi-selection using Shadcn's Base UI menu primitives. */
export function MultiSelectDropdown<T extends string>({
  label, placeholder, options, selected, onChange, closeOnSelect = false,
}: MultiSelectDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const names = options.filter(option => selected.includes(option.value)).map(option => option.label);
  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger className="multi-select-trigger">
        <span className="multi-select-copy">
          <strong>{label}{names.length > 0 ? ' · ' + names.length : ''}</strong>
          <small>{names.length ? names.join(', ') : placeholder}</small>
        </span>
        <ChevronDown size={18} className={open ? 'workspace-chevron is-open' : 'workspace-chevron'} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label={label}>
        {options.map(option => {
          const checked = selected.includes(option.value);
          return <DropdownMenuCheckboxItem key={option.value} checked={checked}
            closeOnClick={closeOnSelect}
            onCheckedChange={next => onChange(option.value, next)}>
            {option.label}
          </DropdownMenuCheckboxItem>;
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
