import React, { forwardRef } from 'react';
import clsx from 'clsx';

const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', className, children, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type="button"
      className={clsx(
        'ui-button',
        `ui-button-${variant}`,
        size === 'sm' && 'ui-button-sm',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
});

export default Button;
