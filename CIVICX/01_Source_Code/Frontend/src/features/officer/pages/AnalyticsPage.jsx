import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Card,
  CardHeader,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableShell,
} from '../../../components/ui/index.js';

export default function AnalyticsPage({ analytics }) {
  const hasCategories = Array.isArray(analytics.byCategory) && analytics.byCategory.length > 0;
  const hasTrend = Array.isArray(analytics.monthlyTrend) && analytics.monthlyTrend.length > 0;
  const hasProductivity = Array.isArray(analytics.officerProductivity) && analytics.officerProductivity.length > 0;
  const hasRanking = Array.isArray(analytics.departmentRanking) && analytics.departmentRanking.length > 0;
  const hasHeatmap = Array.isArray(analytics.wardHeatmap) && analytics.wardHeatmap.length > 0;
  const hasWorkload = Array.isArray(analytics.departmentWorkload) && analytics.departmentWorkload.length > 0;
  const isLiveSummary = analytics.source === 'LIVE_POSTGRESQL';

  return (
    <div>
      <PageHeader
        title="Department Analytics"
        description={
          isLiveSummary
            ? 'Live PostgreSQL aggregations strictly scoped to your authorized department and wards'
            : 'Real-time metrics computed from complaints loaded in your authorized scope'
        }
      />

      <div
        className="kpi-grid"
        style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}
      >
        <Card as="article" padding={false} className="kpi-card green">
          <span className="kpi-label">Resolution Rate</span>
          <span className="kpi-value">{analytics.resolutionRate}%</span>
          <span className="kpi-delta">Live DB count ({analytics.total ?? 0} total)</span>
        </Card>
        <Card as="article" padding={false} className="kpi-card blue">
          <span className="kpi-label">Avg Resolution Time</span>
          <span className="kpi-value">
            {analytics.avgResolutionHours != null ? `${analytics.avgResolutionHours} hrs` : '—'}
          </span>
          <span className="kpi-delta">
            {analytics.avgResolutionHours != null ? 'From resolved timestamps' : 'No resolved complaints yet'}
          </span>
        </Card>
        <Card as="article" padding={false} className="kpi-card saffron">
          <span className="kpi-label">SLA Compliance</span>
          <span className="kpi-value">{analytics.slaCompliance}%</span>
          <span className="kpi-delta">
            {analytics.slaAtRiskCount ?? 0} active at-risk/breached
          </span>
        </Card>
        <Card as="article" padding={false} className="kpi-card green">
          <span className="kpi-label">Citizen Satisfaction</span>
          <span className="kpi-value">
            {analytics.citizenSatisfaction != null ? `${analytics.citizenSatisfaction} / 5.0` : '—'}
          </span>
          <span className="kpi-delta">
            {analytics.feedbackCount > 0
              ? `Based on ${analytics.feedbackCount} citizen rating${analytics.feedbackCount === 1 ? '' : 's'}`
              : 'No citizen ratings yet'}
          </span>
        </Card>
      </div>

      <div className="dashboard-grid-equal">
        <Card aria-label="Complaints by Category">
          <CardHeader title="Complaints by Category" description="Authorized live scope" />
          {hasCategories ? (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={analytics.byCategory} margin={{ top: 8, right: 8, bottom: 32 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis
                    dataKey="label"
                    interval={0}
                    tick={{ fontSize: 10, fill: 'var(--text-secondary)' }}
                    angle={-18}
                    textAnchor="end"
                    height={70}
                  />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {analytics.byCategory.map((item) => (
                      <Cell key={item.label} fill={item.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No complaints available yet to chart by category.
            </p>
          )}
        </Card>

        <Card aria-label="Monthly Complaints Received vs Resolved">
          <CardHeader title="Monthly Complaints" description="Last 6 months (received vs resolved)" />
          {hasTrend ? (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <LineChart data={analytics.monthlyTrend} margin={{ top: 8, right: 8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="received" name="Received" stroke="var(--gov-navy)" strokeWidth={3} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="resolved" name="Resolved" stroke="var(--gov-green)" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Monthly summary endpoint not yet active on running backend instance. Restart backend after applying pending migrations to enable live 6-month history.
            </p>
          )}
        </Card>
      </div>

      <div className="dashboard-grid-equal" style={{ marginTop: 20 }}>
        <Card aria-label="Officer Productivity">
          <CardHeader title="Officer Productivity" description="Resolved cases by assigned officer" />
          {hasProductivity ? (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart
                  data={analytics.officerProductivity}
                  layout="vertical"
                  margin={{ top: 8, right: 16, bottom: 8, left: 24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} allowDecimals={false} />
                  <YAxis
                    dataKey="officer"
                    type="category"
                    width={120}
                    tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                  />
                  <Tooltip />
                  <Bar dataKey="resolved" name="Resolved Cases" fill="#14325C" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No resolved officer-assigned complaints recorded yet.
            </p>
          )}
        </Card>

        <Card aria-label="Department SLA Ranking">
          <CardHeader title="Department SLA Ranking" description="Live adherence in authorized scope" />
          {hasRanking ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {analytics.departmentRanking.map((item) => (
                <div
                  key={item.department}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'var(--bg-surface-alt)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="gov-badge badge-submitted">#{item.rank}</span>
                    <strong>{item.department}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontWeight: 700, color: 'var(--gov-green)' }}>{item.score}%</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{item.trend}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No department SLA records available yet.
            </p>
          )}
        </Card>
      </div>

      <Card aria-label="Nanded Ward Grievance Density" style={{ marginTop: 20, marginBottom: 20 }}>
        <CardHeader
          title="Nanded Ward Grievance Density"
          description="Live complaint counts across municipal wards 1–20"
        />
        {hasHeatmap ? (
          <div className="heatmap-grid">
            {analytics.wardHeatmap.map((cell) => (
              <div key={cell.area} className={`heatmap-cell heatmap-${cell.level}`}>
                <strong style={{ fontSize: '0.9rem' }}>{cell.area}</strong>
                <span style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                  {cell.count} {cell.count === 1 ? 'case' : 'cases'}
                </span>
                <span style={{ fontSize: '0.76rem', textTransform: 'uppercase', fontWeight: 700 }}>
                  {cell.slaAtRisk > 0 ? `${cell.slaAtRisk} SLA risk` : `${cell.level} density`}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            No ward density data available yet.
          </p>
        )}
      </Card>

      <Card aria-label="Department Workload">
        <CardHeader title="Department Workload & SLA Adherence" />
        <TableShell>
          <Table style={{ minWidth: 540 }}>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Department</TableHeaderCell>
                <TableHeaderCell>Active Grievances</TableHeaderCell>
                <TableHeaderCell>Resolved</TableHeaderCell>
                <TableHeaderCell>SLA / Resolution Share</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {!hasWorkload && (
                <TableRow>
                  <TableCell colSpan={4}>No department workload records available yet.</TableCell>
                </TableRow>
              )}
              {analytics.departmentWorkload.map((row) => (
                <TableRow key={row.department}>
                  <TableCell><strong>{row.department}</strong></TableCell>
                  <TableCell>{row.active}</TableCell>
                  <TableCell>{row.resolved ?? 0}</TableCell>
                  <TableCell><span className="gov-badge badge-resolved">{row.slaMet}</span></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableShell>
      </Card>
    </div>
  );
}
