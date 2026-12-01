import { useId, type InputHTMLAttributes, type SelectHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; adornment?: string };
export function Field({ label, hint, className, adornment, ...props }: FieldProps) {
  const id = useId();
  return <div className={cn('field', className)}><label htmlFor={id}>{label}</label><div className="field-control">{adornment && <span className="field-adornment">{adornment}</span>}<input id={id} {...props} /></div>{hint && <small>{hint}</small>}</div>;
}
type ChoiceProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode };
export function Choice({ label, children, className, ...props }: ChoiceProps) {
  const id = useId();
  return <div className={cn('field', className)}><label htmlFor={id}>{label}</label><select id={id} {...props}>{children}</select></div>;
}
