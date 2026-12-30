import React, { useCallback, useEffect, useState } from 'react';
import { fetchCitizenComplaints, getApiErrorMessage } from '../api/citizenApi.js';
import { ROUTES } from '../navigation.js';

export default function HistoryPage({
  t,
  authSession,
  onNavigate,
  onTrackFromHistory
}) {
  const isCitizen = authSession?.role === 'ROLE_CITIZEN';
  const [data, setData] = useState({ summary: { total: 0, pending: 0, inProgress: 0, resolved: 0, rejected: 0 }, items: [] });
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadHistory = useCallback(async () => {
    if (!isCitizen) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchCitizenComplaints({ page: 0, size: 20 });
      setData(res);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to load complaint history.'));
    } finally {
      setIsLoading(false);
    }
  }, [isCitizen]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const summary = data?.summary || { total: 0, pending: 0, inProgress: 0, resolved: 0, rejected: 0 };
  const items = data?.items || [];

  const summaryItems = [
    { key: 'total', value: summary.total, tone: 'total' },
    { key: 'pending', value: summary.pending, tone: 'pending' },
    { key: 'inProgress', value: summary.inProgress, tone: 'progress' },
    { key: 'resolved', value: summary.resolved, tone: 'resolved' },
    { key: 'rejected', value: summary.rejected, tone: 'rejected' }
  ];

  return (
    <section className="history-section page-section" id="history">
      <div className="history-container">
        <div className="page-breadcrumb">
          <a href={ROUTES.CITIZEN} className="back-home-link" onClick={(event) => onNavigate(event, ROUTES.CITIZEN)}>
            {t.backToHome}
          </a>
        </div>

        <div className="history-heading">
          <span className="section-tag">{t.history.tag}</span>
          <h2>{t.history.heading}</h2>
          <p>{t.history.subtitle}</p>
        </div>

        {!isCitizen ? (
          <div className="profile-auth-gate">
            <h3>Sign In Required</h3>
            <p>Your complaint history is private and served exclusively from PostgreSQL after Citizen password sign-in.</p>
            <a href={ROUTES.LOGIN} className="primary-btn" onClick={(e) => onNavigate(e, ROUTES.LOGIN)}>
              Sign In
            </a>
          </div>
        ) : (
          <>
            <div className="history-summary-grid" role="region" aria-label={t.history.heading}>
              {summaryItems.map((item) => (
                <div key={item.key} className={`history-summary-card ${item.tone}`}>
                  <span className="history-summary-count">{item.value}</span>
                  <span className="history-summary-label">{t.history.summaryLabels[item.key]}</span>
                </div>
              ))}
            </div>

            {errorMsg && (
              <div className="form-error-banner" role="alert">
                <span>{errorMsg}</span>{' '}
                <button type="button" className="tracking-clear-btn" onClick={loadHistory}>Retry</button>
              </div>
            )}

            {isLoading && <p className="field-hint">Loading complaint history...</p>}

            <div className="history-table-wrapper">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>{t.history.columns.referenceId}</th>
                    <th>{t.history.columns.department}</th>
                    <th>{t.history.columns.date}</th>
                    <th>{t.history.columns.status}</th>
                    <th>{t.history.columns.actions}</th>
                  </tr>
                </thead>
                <tbody>
                  {!isLoading && items.length === 0 && (
                    <tr><td colSpan="5">No complaints submitted yet.</td></tr>
                  )}
                  {items.map((row) => (
                    <tr key={row.referenceId}>
                      <td>
                        <a
                          href={`${ROUTES.TRACK}?id=${encodeURIComponent(row.referenceId)}`}
                          className="history-id-link"
                          onClick={(event) => onTrackFromHistory(event, row.referenceId)}
                        >
                          {row.referenceId}
                        </a>
                      </td>
                      <td>
                        <div className="history-dept-cell">
                          <strong>{row.departmentCode}</strong>
                          <span>{row.subCategoryCode}</span>
                        </div>
                      </td>
                      <td>{row.submittedAt}</td>
                      <td><span className="history-status">{row.status}</span></td>
                      <td>
                        <a
                          href={`${ROUTES.TRACK}?id=${encodeURIComponent(row.referenceId)}`}
                          className="history-open-link"
                          onClick={(event) => onTrackFromHistory(event, row.referenceId)}
                        >
                          {t.history.openDetailsButton}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
