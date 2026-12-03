import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { formatDollarInput } from '@/lib/money';

interface FieldFrameProps {
  id: string;
  label: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}

const FieldFrame = ({ id, label, hint, className, children }: FieldFrameProps) => (
  <div className={cn('field', className)}>
    <label htmlFor={id}>{label}</label>
    {children}
    {hint && <small id={`${id}-hint`}>{hint}</small>}
  </div>
);

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  adornment?: string;
  money?: boolean;
  onValueCommit?: (value: string) => void;
};

export const Field = ({ id, label, hint, className, adornment, money, onValueCommit, onBlur, ...props }: FieldProps) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = [props['aria-describedby'], hint ? `${inputId}-hint` : undefined]
    .filter(Boolean)
    .join(' ') || undefined;

  return (
    <FieldFrame id={inputId} label={label} hint={hint} className={className}>
      <div className="field-control">
        {adornment && <span className="field-adornment" aria-hidden="true">{adornment}</span>}
        <input
          {...props}
          id={inputId}
          aria-describedby={describedBy}
          onBlur={event => {
            if (money && onValueCommit) {
              const normalized = formatDollarInput(event.currentTarget.value);
              if (normalized !== event.currentTarget.value) onValueCommit(normalized);
            }
            onBlur?.(event);
          }}
        />
      </div>
    </FieldFrame>
  );
};

type ChoiceProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: string;
  children: ReactNode;
};

export const Choice = ({ id, label, hint, className, children, ...props }: ChoiceProps) => {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const describedBy = [props['aria-describedby'], hint ? `${selectId}-hint` : undefined]
    .filter(Boolean)
    .join(' ') || undefined;

  return (
    <FieldFrame id={selectId} label={label} hint={hint} className={className}>
      <select {...props} id={selectId} aria-describedby={describedBy}>{children}</select>
    </FieldFrame>
  );
};
