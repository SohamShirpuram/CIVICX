import React from 'react';
import {
  AlertTriangle,
  CircleCheck,
  Clock3,
  Inbox,
  ListChecks,
  ShieldAlert,
  Timer,
  UserCheck,
} from 'lucide-react';
import { AnimatedCounter, Card } from '../../../components/ui/index.js';

const TONE_COLOR = {
  blue: '#14325C',
  amber: '#B7791F',
  saffron: '#E8740C',
  red: '#C0392B',
  green: '#1B7A3D',
};

export default function DashboardCards({ complaints, analytics, t, onSelectFilter }) {
  const total = analytics?.total ?? complaints.length;
  const pending = complaints.filter(
    (c) => c.status === 'Submitted' || c.status === 'Under Review' || c.status === 'Pending Approval'
  ).length;
  const assigned = complaints.filter(
    (c) => c.assignedOfficerId || (c.assignedTo && c.assignedTo !== 'Unassigned')
  ).length;
  const inProgress = complaints.filter((c) => c.status === 'In Progress').length;
  const resolved = complaints.filter((c) => c.rawStatus === 'RESOLVED' || c.status === 'Resolved').length;
  const slaRisk = complaints.filter(
    (c) => c.rawStatus !== 'RESOLVED' && c.rawStatus !== 'REJECTED' && c.slaHoursRemaining != null && c.slaHoursRemaining <= 24
  ).length;
  const humanAttention = analytics?.humanAttentionCount
    ?? complaints.filter((c) => c.humanAttentionRequired).length;
  const avgHrs = analytics?.avgResolutionHours;

  const cards = [
    { key: 'ALL', label: t?.kpi?.ALL || 'Total Complaints', value: total, delta: 'Authorized live scope', tone: 'blue', icon: Inbox },
    { key: 'Approvals', label: t?.kpi?.Pending || 'Pending & Approvals', value: pending, delta: 'Awaiting review', tone: 'amber', icon: Clock3 },
    { key: 'In Progress', label: t?.kpi?.['In Progress'] || 'In Progress', value: inProgress, delta: 'Field teams active', tone: 'saffron', icon: ListChecks },
    { key: 'SLARisk', label: t?.kpi?.SLARisk || 'SLA Risk', value: slaRisk, delta: '≤ 24h or breached', tone: 'red', icon: AlertTriangle },
    { key: 'Assigned', label: t?.kpi?.Assigned || 'Assigned', value: assigned, delta: 'Officer allocated', tone: 'blue', icon: UserCheck },
    { key: 'Resolved', label: t?.kpi?.Resolved || 'Resolved', value: resolved, delta: 'Evidence-verified', tone: 'green', icon: CircleCheck },
    {
      key: 'AvgTime',
      label: t?.kpi?.AvgTime || 'Avg Resolution (hrs)',
      value: avgHrs != null ? Math.round(avgHrs) : null,
      displayValue: avgHrs != null ? `${avgHrs} hrs` : '—',
      delta: avgHrs != null ? 'From resolved records' : 'No closed samples yet',
      tone: 'green',
      icon: Timer,
    },
    {
      key: 'HumanAttention',
      label: t?.kpi?.HumanAttention || 'Human Attention',
      value: humanAttention,
      delta: 'Silent follow-ups flagged',
      tone: 'red',
      icon: ShieldAlert,
    },
  ];

  return (
    <section aria-label="Complaint summary metrics" className="kpi-grid">
      {cards.map((card) => (
        <Card
          key={card.key}
          as="button"
          type="button"
          padding={false}
          interactive
          className="kpi-card"
          style={{ borderTop: `2px solid ${TONE_COLOR[card.tone]}` }}
          onClick={() => onSelectFilter?.(card.key)}
          aria-label={`${card.label}: ${card.displayValue ?? card.value}`}
        >
          <span className="kpi-card-top">
            <span className="kpi-label">{card.label}</span>
            <span className="kpi-icon" style={{ color: TONE_COLOR[card.tone] }} aria-hidden="true">
              <card.icon size={17} />
            </span>
          </span>
          <span className="kpi-value">
            {card.displayValue != null ? card.displayValue : <AnimatedCounter value={card.value} />}
          </span>
          <span className="kpi-delta">{card.delta}</span>
        </Card>
      ))}
    </section>
  );
}
