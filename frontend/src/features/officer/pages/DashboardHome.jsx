import React, { useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  FileText,
  MapPin,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  PageHeader,
} from '../../../components/ui/index.js';
import DashboardCards from '../components/DashboardCards.jsx';
import PriorityBadge from '../components/PriorityBadge.jsx';
import SLATimer from '../components/SLATimer.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function DashboardHome({
  officer,
  complaints,
  notifications,
  analytics,
  t,
  onNavigate,
  onOpenComplaint,
  onQuickFilterComplaints,
}) {
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const recentComplaints = complaints.slice(0, 5);
  const todaysTasks = complaints.filter(
    (c) =>
      c.rawStatus !== 'RESOLVED'
      && c.rawStatus !== 'REJECTED'
      && ((c.slaHoursRemaining != null && c.slaHoursRemaining <= 24)
        || c.status === 'Pending Approval'
        || c.humanAttentionRequired)
  );
  const recentNotifs = notifications.slice(0, 5);

  const urgentCount = complaints.filter(
    (c) =>
      c.rawStatus !== 'RESOLVED'
      && c.rawStatus !== 'REJECTED'
      && (c.humanAttentionRequired || (c.slaHoursRemaining != null && c.slaHoursRemaining <= 24))
  ).length;

  const dailyTrend = Array.isArray(analytics?.dailyTrend) ? analytics.dailyTrend : [];

  return (
    <div>
      <PageHeader
        title={`${t?.welcome || 'Welcome'}, ${officer.name}`}
        description={`${officer.designation} • ${officer.department} • ${officer.jurisdiction}`}
        actions={
          <>
            <Button variant="primary" onClick={() => onNavigate('complaints')}>
              <FileText size={18} aria-hidden="true" />
              {t?.viewAllComplaints || 'View All Complaints'}
            </Button>
            <Button variant="saffron" onClick={() => onNavigate('approvals')}>
              <BadgeCheck size={18} aria-hidden="true" />
              {t?.reviewApprovals || 'Review Approvals'}
            </Button>
            <Button variant="secondary" onClick={() => onNavigate('map')}>
              <MapPin size={18} aria-hidden="true" />
              {t?.gisMap || 'Complaint Map'}
            </Button>
            <Button variant="secondary" onClick={() => onNavigate('analytics')}>
              <BarChart3 size={18} aria-hidden="true" />
              {t?.analyticsBtn || 'Analytics'}
            </Button>
          </>
        }
      />

      {!bannerDismissed && urgentCount > 0 && (
        <div className="emergency-banner" role="region" aria-label="SLA and Human Attention Advisory">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <AlertTriangle size={22} style={{ color: 'var(--gov-red)', flexShrink: 0 }} aria-hidden="true" />
            <div>
              <strong>{t?.slaRiskTitle || 'SLA & Human Attention Advisory'}:</strong>{' '}
              {urgentCount} active complaint{urgentCount === 1 ? '' : 's'} require immediate attention (≤ 24h SLA or flagged follow-up).
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Button
              variant="danger"
              size="sm"
              onClick={() => onQuickFilterComplaints('SLA Risk')}
            >
              {t?.inspectSlaRisk || 'Inspect SLA Risk Cases'}
            </Button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Dismiss advisory banner"
              onClick={() => setBannerDismissed(true)}
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      <DashboardCards
        complaints={complaints}
        analytics={analytics}
        t={t}
        onSelectFilter={(key) => {
          if (key === 'SLARisk') onQuickFilterComplaints('SLA Risk');
          else if (key === 'HumanAttention') onQuickFilterComplaints('Human Attention');
          else if (key === 'In Progress') onQuickFilterComplaints('In Progress');
          else if (key === 'Assigned') onQuickFilterComplaints('Assigned');
          else if (key === 'Resolved') onQuickFilterComplaints('Resolved');
          else if (key === 'Approvals') onQuickFilterComplaints('Pending Approval');
          else if (key === 'AvgTime') onNavigate('analytics');
          else onQuickFilterComplaints('All');
        }}
      />

      <div className="dashboard-grid">
        <Card aria-label="Recent Complaints">
          <CardHeader
            title={t?.recentComplaints || 'Recent Complaints'}
            action={
              <Button variant="secondary" size="sm" onClick={() => onNavigate('complaints')}>
                {t?.viewAll || 'View All'}
              </Button>
            }
          />
          <div className="dashboard-list">
            {recentComplaints.length === 0 && (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                No complaints available in your authorized scope yet.
              </p>
            )}
            {recentComplaints.map((c) => (
              <Card key={c.id} as="article" padding={false} className="dashboard-list-item">
                <div className="dashboard-list-main">
                  <div className="dashboard-list-title">
                    {c.id} • {c.category}
                  </div>
                  <div className="dashboard-list-meta">
                    {c.citizenName} — {c.location}
                  </div>
                </div>
                <div className="dashboard-list-actions">
                  <PriorityBadge priority={c.priority} />
                  <StatusBadge status={c.status} />
                  <Button variant="primary" size="sm" onClick={() => onOpenComplaint(c.id)}>
                    {t?.open || 'Open'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </Card>

        <Card aria-label="Today's Tasks">
          <CardHeader
            title={t?.todaysTasks || "Today's Priority Tasks"}
            action={<Badge tone="warning">{todaysTasks.length} {t?.due || 'due'}</Badge>}
          />
          <div className="dashboard-list">
            {todaysTasks.length === 0 && (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                No urgent SLA or approval tasks pending right now.
              </p>
            )}
            {todaysTasks.map((task) => (
              <Card key={task.id} as="article" padding={false} className="dashboard-task-item">
                <div>
                  <div className="dashboard-list-title">{task.id}</div>
                  <div className="dashboard-list-meta">
                    {task.humanAttentionRequired
                      ? 'Human attention required'
                      : task.status === 'Pending Approval'
                        ? 'Approval required'
                        : task.category}
                  </div>
                  <SLATimer hoursRemaining={task.slaHoursRemaining} status={task.status} />
                </div>
                <Button variant="secondary" size="sm" onClick={() => onOpenComplaint(task.id)}>
                  {t?.act || 'Act'}
                </Button>
              </Card>
            ))}
          </div>
        </Card>
      </div>

      <div className="dashboard-grid-equal">
        <Card aria-label="Complaint and Resolution Trend">
          <CardHeader
            title={t?.trendTitle || 'Complaint & Resolution Trend'}
            description={t?.trendDesc || '7-day live intake vs verified resolutions'}
          />
          {dailyTrend.length > 0 ? (
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer>
                <AreaChart data={dailyTrend} margin={{ top: 8, right: 10, bottom: 0, left: -16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} allowDecimals={false} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="intake"
                    name="Intake"
                    stroke="#14325C"
                    fill="rgba(20, 50, 92, 0.16)"
                    strokeWidth={2.5}
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved"
                    stroke="#1B7A3D"
                    fill="rgba(27, 122, 61, 0.18)"
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No daily trend data available yet.
            </p>
          )}
        </Card>

        <Card aria-label="Recent Activity and Notifications">
          <CardHeader
            title={t?.recentActivity || 'Recent Alerts & Activity'}
            action={
              <Button variant="secondary" size="sm" onClick={() => onNavigate('notifications')}>
                {t?.allAlerts || 'All Alerts'} ({notifications.filter((n) => n.unread).length})
              </Button>
            }
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {recentNotifs.length === 0 && (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                No active operational alerts in your scope.
              </p>
            )}
            {recentNotifs.map((n) => (
              <div
                key={n.id}
                style={{
                  fontSize: '0.86rem',
                  padding: '9px 12px',
                  borderRadius: 8,
                  background: n.unread ? 'var(--gov-blue-soft)' : 'var(--bg-surface-alt)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div>
                  <strong>{n.type}</strong> — {n.title}
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {n.message}
                  </div>
                </div>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {n.timestamp}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
