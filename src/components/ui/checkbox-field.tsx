import { useId, type InputHTMLAttributes } from 'react';

type CheckboxFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: string;
  hint?: string;
};

export const CheckboxField = ({ id, label, hint, ...props }: CheckboxFieldProps) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="checkbox-field">
      <label htmlFor={inputId}>
        <input {...props} id={inputId} type="checkbox" />
        <span>{label}</span>
      </label>
      {hint && <small>{hint}</small>}
    </div>
  );
};
