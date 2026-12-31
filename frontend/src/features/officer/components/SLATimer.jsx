import React from 'react';
import { classifySlaTier, getSlaTierMeta } from '../utils/slaHelpers.js';

export default function SLATimer({
  hoursRemaining,
  status,
  severity,
  escalationTier = null,
  supervisorHours,
  seniorHours,
  warningHours,
}) {
  const tier = escalationTier || classifySlaTier({
    hoursRemaining,
    status,
    severity,
    supervisorHours,
    seniorHours,
    warningHours,
  });
  const meta = getSlaTierMeta(tier, hoursRemaining);

  return (
    <span className={`sla-timer-wrap ${meta.className}`} aria-label={meta.ariaLabel}>
      <span>{meta.label}</span>
      {meta.badge && (
        <span className={`sla-tier-badge is-${tier.toLowerCase()}`}>{meta.badge}</span>
      )}
    </span>
  );
}
