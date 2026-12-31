import React from 'react';
import { Inbox } from 'lucide-react';
import Button from './Button.jsx';

export default function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon: Icon = Inbox,
}) {
  return (
    <div className="ui-empty">
      <div>
        <div className="ui-empty-icon" aria-hidden="true">
          <Icon size={26} />
        </div>
        <h2 className="ui-empty-title">{title}</h2>
        <p className="ui-empty-description">{description}</p>
        {actionLabel && onAction && (
          <Button variant="primary" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
