import type { FormHTMLAttributes } from 'react';

/** Controlled, auto-saving forms must never trigger native navigation on Enter. */
export const Form = ({ onSubmit, ...props }: FormHTMLAttributes<HTMLFormElement>) => (
  <form
    {...props}
    onSubmit={(event) => {
      event.preventDefault();
      onSubmit?.(event);
    }}
  />
);
