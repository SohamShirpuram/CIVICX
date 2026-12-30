import React from 'react';
import clsx from 'clsx';

export function Table({ className, ...props }) {
  return <table className={clsx('ui-table', className)} {...props} />;
}

export function TableShell({ className, children }) {
  return <div className={clsx('ui-table-shell', className)}>{children}</div>;
}

export function TableHead({ children }) {
  return <thead>{children}</thead>;
}

export function TableBody({ children }) {
  return <tbody>{children}</tbody>;
}

export function TableRow({ selected = false, className, ...props }) {
  return (
    <tr
      className={clsx(selected && 'ui-table-row-selected', className)}
      {...props}
    />
  );
}

export function TableHeaderCell({ className, ...props }) {
  return <th className={className} scope="col" {...props} />;
}

export function TableCell({ className, ...props }) {
  return <td className={className} {...props} />;
}
