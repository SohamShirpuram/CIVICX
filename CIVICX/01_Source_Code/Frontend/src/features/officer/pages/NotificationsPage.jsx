import React from 'react';
import { PageHeader } from '../../../components/ui/index.js';
import NotificationPanel from '../components/NotificationPanel.jsx';

export default function NotificationsPage({
  notifications,
  readStatePersisted = false,
  onMarkRead,
  onMarkAllRead,
  onOpenComplaint,
}) {
  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Live operational alerts derived from complaints in your authorized scope"
      />
      {!readStatePersisted && (
        <div
          role="status"
          style={{
            padding: '10px 14px',
            marginBottom: 14,
            borderRadius: 8,
            background: 'var(--gov-blue-soft)',
            color: 'var(--gov-navy)',
            fontSize: '0.86rem',
          }}
        >
          Note: Alerts are derived live from your authorized complaints (pending approvals, SLA warnings, reopened cases, and new submissions). Persistent per-officer read/unread status requires a future <code>staff_notifications</code> table migration.
        </div>
      )}

      <NotificationPanel
        embedded
        isOpen
        notifications={notifications}
        onMarkRead={onMarkRead}
        onMarkAllRead={onMarkAllRead}
        onOpenComplaint={onOpenComplaint}
      />
    </div>
  );
}
