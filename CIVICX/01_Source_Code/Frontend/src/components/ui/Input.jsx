import React, { forwardRef } from 'react';
import clsx from 'clsx';

export const Input = forwardRef(function Input(
  { className, invalid = false, ...props },
  ref
) {
  return (
    <input
      ref={ref}
      className={clsx('ui-field', invalid && 'ui-field-error', className)}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
});

export const Select = forwardRef(function Select(
  { className, invalid = false, children, ...props },
  ref
) {
  return (
    <select
      ref={ref}
      className={clsx('ui-field', invalid && 'ui-field-error', className)}
      aria-invalid={invalid || undefined}
      {...props}
    >
      {children}
    </select>
  );
});

export const Textarea = forwardRef(function Textarea(
  { className, invalid = false, ...props },
  ref
) {
  return (
    <textarea
      ref={ref}
      className={clsx('ui-field', invalid && 'ui-field-error', className)}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
});
