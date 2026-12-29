import { useContext, useId, useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type SelectHTMLAttributes } from 'react';
import { toast } from 'sonner';
import { backspaceMoney, moneyFromDigits, moneyFromPaste, moneyInputDisplayValue } from '@/lib/money';
import { useFieldValidation } from './validation';
import { cn } from '@/lib/utils';
import { NativeSelect } from './native-select';
import { createPortal } from 'react-dom';
import { FieldHintTargetContext } from './field-hint-target';

interface FieldFrameProps {
  id: string;
  label: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}

const FieldFrame = ({ id, label, hint, className, children }: FieldFrameProps) => {
  const hintTarget = useContext(FieldHintTargetContext);
  const description = hint && <small id={`${id}-hint`}>{hintTarget && <strong>{label}: </strong>}{hint}</small>;
  return (
    <div className={cn('field', className)}>
      <label htmlFor={id}>{label}</label>
      {children}
      {description && (hintTarget ? createPortal(description, hintTarget) : description)}
    </div>
  );
};

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  adornment?: string;
};

export const Field = ({ id, label, hint, className, adornment, ...props }: FieldProps) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const issue = useFieldValidation(inputId);
  hint = [hint,issue].filter(Boolean).join(' ') || undefined;
  const describedBy = [props['aria-describedby'], hint ? `${inputId}-hint` : undefined]
    .filter(Boolean)
    .join(' ') || undefined;

  return (
    <FieldFrame id={inputId} label={label} hint={hint} className={className}>
      <div className="field-control">
        {adornment && <span className="field-adornment" aria-hidden="true">{adornment}</span>}
        <input enterKeyHint="next" {...props} data-entry-field={!['checkbox', 'radio', 'file', 'hidden', 'button', 'submit', 'reset'].includes(props.type ?? 'text') ? 'true' : undefined} id={inputId} aria-invalid={issue ? true : props['aria-invalid']} aria-describedby={describedBy} />
      </div>
    </FieldFrame>
  );
};

type MoneyFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'inputMode'> & {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  calculatedValue?: string;
  hint?: string;
};

/** One mobile-first, fixed-decimal money control for POS, cocktails and payouts.
 * The *stored* value remains conventional dollars, preserving old backups. */
export const MoneyField = ({
  id, label, hint, className, value, calculatedValue, onValueChange, onKeyDown, onFocus, onBlur, onPaste, ...props
}: MoneyFieldProps) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const issue = useFieldValidation(inputId);
  hint = [hint,issue].filter(Boolean).join(' ') || undefined;
  const inputRef = useRef<HTMLInputElement>(null);
  const [cleared, setCleared] = useState(false);
  const displayValue = moneyInputDisplayValue(value, calculatedValue, cleared);
  const changeValue = (next: string) => {
    setCleared(next === '');
    onValueChange(next);
  };
  const describedBy = [props['aria-describedby'], hint ? `${inputId}-hint` : undefined]
    .filter(Boolean)
    .join(' ') || undefined;
  const moveCaretToEnd = () => {
    requestAnimationFrame(() => {
      const input = inputRef.current;
      if (input && document.activeElement === input) {
        const end = input.value.length;
        input.setSelectionRange(end, end);
      }
    });
  };

  const deleteOneDigit = () => {
    changeValue(backspaceMoney(displayValue));
    moveCaretToEnd();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      const input = event.currentTarget;
      if (input.selectionStart !== input.selectionEnd && input.selectionStart === 0 &&
          input.selectionEnd === input.value.length) {
        changeValue('');
      } else {
        deleteOneDigit();
      }
    }
    onKeyDown?.(event);
  };

  return (
    <FieldFrame id={inputId} label={label} hint={hint} className={className}>
      <div className="field-control">
        <span className="field-adornment" aria-hidden="true">$</span>
        <input
          enterKeyHint="next"
          {...props}
          data-entry-field="true"
          id={inputId}
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-describedby={describedBy}
          aria-invalid={issue ? true : props['aria-invalid']}
          placeholder={props.placeholder ?? '0.00'}
          value={displayValue}
          onFocus={event => {
            // Allow a new payout to replace an existing amount in one gesture.
            // Subsequent digits are shifted as cents by the shared money formatter.
            event.currentTarget.select();
            onFocus?.(event);
          }}
          onBlur={event => {
            setCleared(false);
            onBlur?.(event);
          }}
          onKeyDown={handleKeyDown}
          onPaste={event => {
            onPaste?.(event);
            if (event.defaultPrevented) return;
            // A calculator result replaces the whole money amount.
            event.preventDefault();
            const formatted = moneyFromPaste(event.clipboardData.getData('text/plain'));
            if (formatted === null) {
              toast.error('Paste a valid dollar amount with up to two decimals.');
              return;
            }
            changeValue(formatted);
            moveCaretToEnd();
          }}
          onChange={event => {
            const nativeInput = event.nativeEvent as InputEvent;
            const raw = event.currentTarget.value;
            if (nativeInput.inputType === 'deleteContentBackward' ||
                nativeInput.inputType === 'deleteContentForward') {
              if (!raw) changeValue('');
              else deleteOneDigit();
            } else {
              const formatted = moneyFromDigits(raw);
              if (formatted !== null) changeValue(formatted);
            }
            moveCaretToEnd();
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
  const issue = useFieldValidation(selectId);
  hint = [hint, issue].filter(Boolean).join(' ') || undefined;
  const describedBy = [props['aria-describedby'], hint ? `${selectId}-hint` : undefined]
    .filter(Boolean)
    .join(' ') || undefined;

  return (
    <FieldFrame id={selectId} label={label} hint={hint} className={className}>
      <NativeSelect {...props} data-entry-field="true" id={selectId} aria-invalid={issue ? true : props['aria-invalid']} aria-describedby={describedBy}>{children}</NativeSelect>
    </FieldFrame>
  );
};
