import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fetchCollectorDashboard, fetchCollectorEscalations } from '../api/staffApi.js';
import { getApiErrorMessage } from '../api/citizenApi.js';
import { ROUTES } from '../navigation.js';

export default function CollectorPortalPage({ authSession, onNavigate }) {
  const role = authSession?.role || '';
  const allowed = ['ROLE_COLLECTOR', 'ROLE_ADMIN'].includes(role);
  const [dashboard, setDashboard] = useState(null);
  const [escalations, setEscalations] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    setLoading(true);
    Promise.all([
      fetchCollectorDashboard({ signal: controller.signal }),
      fetchCollectorEscalations({ signal: controller.signal })
    ])
      .then(([dash, esc]) => {
        if (controller.signal.aborted) return;
        setDashboard(dash);
        setEscalations(Array.isArray(esc) ? esc : []);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(getApiErrorMessage(err, 'Failed to load Collector oversight data.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [allowed]);

  if (!allowed) {
    return (
      <section className="page-section" style={{ maxWidth: '600px', margin: '40px auto', padding: '24px' }}>
        <div className="review-panel">
          <h2>Collector Executive Portal — Access Restricted</h2>
          <p>Sign in with an authorized Collector or Administrator account to access district/municipal executive oversight.</p>
          <button type="button" className="primary-btn" onClick={(e) => onNavigate(e, ROUTES.ADMIN_LOGIN)}>
            Administration / Collector Login
          </button>
        </div>
      </section>
    );
  }

  const summary = dashboard?.summary || {};
  const depts = dashboard?.departments || [];

  return (
    <section className="page-section" style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px' }}>
      <h2>Nanded SevaSetu — Collector Executive Oversight Portal</h2>
      <p style={{ color: '#475569' }}>Consolidated department performance, critical escalations, and SLA violation monitoring.</p>
      {error && <p className="form-error-banner">{error}</p>}
      {loading && <p>Loading executive metrics...</p>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '20px' }}>
        <div className="review-panel"><strong>Total Complaints</strong><div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{summary.total_complaints ?? 0}</div></div>
        <div className="review-panel"><strong>Critical Pending</strong><div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#dc2626' }}>{summary.critical_pending ?? 0}</div></div>
        <div className="review-panel"><strong>SLA Violations</strong><div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#d97706' }}>{summary.sla_violations ?? 0}</div></div>
        <div className="review-panel"><strong>Resolved</strong><div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#16a34a' }}>{summary.resolved ?? 0}</div></div>
      </div>

      {depts.length > 0 && (
        <div className="review-panel" style={{ marginBottom: '20px' }}>
          <h3 style={{ marginTop: 0 }}>Department Performance Comparison</h3>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={depts}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="code" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="total" name="Total" fill="#1d4ed8" />
                <Bar dataKey="resolved" name="Resolved" fill="#16a34a" />
                <Bar dataKey="overdue" name="Overdue" fill="#dc2626" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="review-panel">
        <h3 style={{ marginTop: 0 }}>Critical &amp; SLA-Overdue Escalations ({escalations.length})</h3>
        {escalations.length === 0 ? (
          <p>No active critical or SLA-overdue complaints.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>
                  <th>Reference</th><th>Title</th><th>Department</th><th>Severity</th><th>Status</th>
                </tr>
              </thead>
              <tbody>
                {escalations.map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td><code>{item.public_ref}</code></td>
                    <td>{item.title}</td>
                    <td>{item.department_name || 'Unassigned'}</td>
                    <td>{item.severity}</td>
                    <td>{item.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
