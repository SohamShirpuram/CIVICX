import React from 'react';
import { AlertTriangle, Inbox, LoaderCircle, WifiOff } from 'lucide-react';
import { EmptyState, Skeleton } from '../../../components/ui/index.js';

const STATE_CONFIG = {
  loading: {
    title: 'Loading Officer Workspace…',
    description: 'Fetching verified grievance records, SLA timers, and department metrics.',
    actionLabel: null,
  },
  empty: {
    title: 'No Records Available',
    description: 'There are currently no items matching your view.',
    actionLabel: 'Reset Filters',
  },
  no_complaints: {
    title: 'No Complaints Found',
    description: 'No citizen grievances match the current search or filter criteria.',
    actionLabel: 'Clear Search & Filters',
  },
  no_approvals: {
    title: 'No Pending Approvals',
    description: 'All departmental recommendations and work orders have been reviewed.',
    actionLabel: 'View All Complaints',
  },
  offline: {
    title: 'No Internet Connection',
    description: 'You appear to be offline. Reconnect to sync grievance updates with the server.',
    actionLabel: 'Retry Connection',
  },
  error: {
    title: 'Unable to Load Data',
    description: 'A temporary service error occurred while retrieving department records.',
    actionLabel: 'Try Again',
  },
};

export default function UIStateView({ type = 'empty', message, onAction }) {
  const cfg = STATE_CONFIG[type] || STATE_CONFIG.empty;

  if (type === 'loading') {
    return (
      <div className="officer-card" role="status" aria-label={cfg.title}>
        <div className="ui-loading-heading">
          <LoaderCircle size={22} className="ui-loading-spin" aria-hidden="true" />
          <strong>{cfg.title}</strong>
        </div>
        <p className="page-subtitle">{cfg.description}</p>
        <div className="ui-skeleton-grid" aria-hidden="true">
          <Skeleton style={{ height: 96 }} />
          <Skeleton style={{ height: 96 }} />
          <Skeleton style={{ height: 96 }} />
        </div>
      </div>
    );
  }

  const Icon =
    type === 'offline' ? WifiOff : type === 'error' ? AlertTriangle : Inbox;

  return (
    <div
      className="officer-card"
      role={type === 'error' || type === 'offline' ? 'alert' : 'status'}
    >
      <EmptyState
        icon={Icon}
        title={cfg.title}
        description={message || cfg.description}
        actionLabel={onAction && cfg.actionLabel ? cfg.actionLabel : undefined}
        onAction={onAction}
      />
    </div>
  );
}
