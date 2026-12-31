import React from 'react';

const PRIORITY_CLASS_MAP = {
  Low: 'priority-low',
  Medium: 'priority-medium',
  High: 'priority-high',
  Critical: 'priority-critical',
};

export default function PriorityBadge({ priority }) {
  const priorityClass = PRIORITY_CLASS_MAP[priority] || 'priority-medium';
  return (
    <span className={`gov-badge ${priorityClass}`} aria-label={`Priority: ${priority}`}>
      {priority}
    </span>
  );
}
