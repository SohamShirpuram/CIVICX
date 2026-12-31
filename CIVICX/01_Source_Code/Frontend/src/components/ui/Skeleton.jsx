import React from 'react';
import clsx from 'clsx';

export default function Skeleton({ className, style }) {
  return <div className={clsx('ui-skeleton', className)} style={style} aria-hidden="true" />;
}
