import { useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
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

/** Controlled multi-selection; a disclosure with keyboard-accessible toggle options. */
export function MultiSelectDropdown<T extends string>({
  label, placeholder, options, selected, onChange, closeOnSelect = false,
}: MultiSelectDropdownProps<T>) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const names = options.filter(option => selected.includes(option.value)).map(option => option.label);
  return (
    <div className="multi-select-dropdown" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
      <button ref={trigger} type="button" className="multi-select-trigger"
        aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
        <span className="multi-select-copy">
          <strong>{label}{names.length > 0 ? ' · ' + names.length : ''}</strong>
          <small>{names.length ? names.join(', ') : placeholder}</small>
        </span>
        <ChevronDown size={18} className={open ? 'workspace-chevron is-open' : 'workspace-chevron'} aria-hidden="true" />
      </button>
      <div id={id} role="group" aria-label={label} className="multi-select-options" hidden={!open}>
        {options.map(option => {
          const checked = selected.includes(option.value);
          return <button key={option.value} type="button" className="multi-select-option" aria-pressed={checked}
            onClick={() => {
              if (closeOnSelect && !checked) {
                setOpen(false);
                trigger.current?.focus();
              }
              onChange(option.value, !checked);
            }}>
            <span>{option.label}</span>
            {checked && <Check size={18} aria-hidden="true" />}
          </button>;
        })}
      </div>
    </div>
  );
}
