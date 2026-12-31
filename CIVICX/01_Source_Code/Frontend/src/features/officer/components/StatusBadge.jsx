import React from 'react';

const STATUS_CLASS_MAP = {
  Submitted: 'badge-submitted',
  'Under Review': 'badge-info_requested',
  Assigned: 'badge-in_progress',
  'In Progress': 'badge-in_progress',
  'Pending Approval': 'badge-pending_approval',
  'Info Requested': 'badge-info_requested',
  Escalated: 'badge-escalated',
  Resolved: 'badge-resolved',
  Approved: 'badge-approved',
  Rejected: 'badge-rejected',
};

export default function StatusBadge({ status }) {
  const badgeClass = STATUS_CLASS_MAP[status] || 'badge-submitted';
  return (
    <span className={`gov-badge ${badgeClass}`} aria-label={`Status: ${status}`}>
      <span aria-hidden="true">●</span>
      {status}
    </span>
  );
}
