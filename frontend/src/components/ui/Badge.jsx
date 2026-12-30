import React from 'react';
import clsx from 'clsx';

export default function Badge({ tone = 'neutral', className, children, ...props }) {
  return (
    <span className={clsx('ui-badge', `ui-badge-${tone}`, className)} {...props}>
      {children}
    </span>
  );
}
