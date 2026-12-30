import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import clsx from 'clsx';

export function Card({
  as = 'section',
  interactive = false,
  padding = true,
  className,
  children,
  ...props
}) {
  const reducedMotion = useReducedMotion();
  const Component = motion[as] || motion.section;

  return (
    <Component
      className={clsx(
        'ui-card',
        padding && 'ui-card-padding',
        interactive && 'ui-card-interactive',
        className
      )}
      whileHover={
        interactive && !reducedMotion
          ? { y: -2, transition: { duration: 0.16 } }
          : undefined
      }
      {...props}
    >
      {children}
    </Component>
  );
}

export function CardHeader({ title, description, action, className }) {
  return (
    <div className={clsx('ui-card-header', className)}>
      <div>
        <h2 className="ui-card-title">{title}</h2>
        {description && <p className="ui-card-description">{description}</p>}
      </div>
      {action}
    </div>
  );
}
