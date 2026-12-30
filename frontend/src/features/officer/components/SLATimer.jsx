import React from 'react';

export default function SLATimer({ hoursRemaining, status }) {
  if (status === 'Resolved' || status === 'Approved' || status === 'Rejected') {
    return <span className="sla-ok">Completed</span>;
  }
  if (hoursRemaining <= 0) {
    return (
      <span className="sla-breach" aria-label={`SLA breached by ${Math.abs(hoursRemaining)} hours`}>
        Breached ({Math.abs(hoursRemaining)}h ago)
      </span>
    );
  }
  if (hoursRemaining <= 8) {
    return (
      <span className="sla-warning" aria-label={`SLA warning: ${hoursRemaining} hours left`}>
        {hoursRemaining}h left (Risk)
      </span>
    );
  }
  return (
    <span className="sla-ok" aria-label={`${hoursRemaining} hours remaining`}>
      {hoursRemaining}h left
    </span>
  );
}
