import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Button,
  Card,
  CardHeader,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableShell,
} from '../../../components/ui/index.js';
import {
  buildRecurrenceQueryParams,
  formatClassificationLabel,
  formatLifecycleLabel,
  formatReviewStatusLabel,
  formatTrendLabel,
  HOTSPOT_DATE_WINDOWS,
  HOTSPOT_LIFECYCLE_OPTIONS,
  normalizeRecurrenceResponse,
  RECURRENCE_CLASSIFICATION_OPTIONS,
  ROOT_CAUSE_REVIEW_ACTIONS,
} from '../utils/hotspotHelpers.js';

export default function RecurrenceInsightsPanel({
  title = 'Recurring Hotspots, Incident Clustering & Root-Cause Hypotheses',
  description = 'Advisory incident-vs-recurrence patterns computed from live PostgreSQL records. Hypotheses are never treated as confirmed facts until reviewed by an authorized official.',
  isAdmin = false,
  departments = [],
  onFetchRecurrence = null,
  onFetchPatternComplaints = null,
  onSubmitReview = null,
  onOpenComplaint = null,
  defaultWindowDays = '90',
  externalFilters = null,
}) {
  const [filters, setFilters] = useState({
    windowDays: defaultWindowDays,
    departmentCode: 'All',
    categoryCode: '',
    wardNumber: 'All',
    classification: 'All',
    lifecycle: 'All',
  });
  const [trendGranularity, setTrendGranularity] = useState('weekly');
  const [reloadTick, setReloadTick] = useState(0);

  const [state, setState] = useState({
    status: onFetchRecurrence ? 'loading' : 'idle',
    data: normalizeRecurrenceResponse(null),
    error: '',
  });

  const [selectedPatternId, setSelectedPatternId] = useState(null);
  const [complaintsState, setComplaintsState] = useState({
    status: 'idle',
    page: 0,
    totalElements: 0,
    totalPages: 0,
    items: [],
    error: '',
  });

  const [reviewForm, setReviewForm] = useState({
    status: 'NEEDS_FIELD_INSPECTION',
    finding: '',
    busy: false,
    error: '',
    success: '',
  });

  const effectiveDepartment = externalFilters?.departmentCode && !isAdmin
    ? externalFilters.departmentCode
    : (isAdmin ? (filters.departmentCode !== 'All' ? filters.departmentCode : externalFilters?.departmentCode || 'All') : 'All');

  const loadAnalysis = useCallback(async (signal) => {
    if (typeof onFetchRecurrence !== 'function') return;
    setState((prev) => ({ ...prev, status: 'loading', error: '' }));
    try {
      const mergedFilters = {
        windowDays: filters.windowDays,
        departmentCode: isAdmin ? effectiveDepartment : 'All',
        categoryCode: filters.categoryCode || externalFilters?.categoryCode || '',
        wardNumber: filters.wardNumber !== 'All' ? filters.wardNumber : (externalFilters?.wardNumber || 'All'),
        taluka: externalFilters?.taluka || '',
        classification: filters.classification,
        lifecycle: filters.lifecycle,
      };
      const params = buildRecurrenceQueryParams(mergedFilters);
      const raw = await onFetchRecurrence(params, { signal });
      if (signal?.aborted) return;
      const normalized = normalizeRecurrenceResponse(raw);
      setState({ status: 'ready', data: normalized, error: '' });
      setSelectedPatternId((prev) => {
        if (prev && normalized.patterns.some((p) => p.patternId === prev)) return prev;
        return normalized.patterns[0]?.patternId || null;
      });
    } catch (err) {
      if (signal?.aborted || err?.kind === 'cancelled') return;
      setState((prev) => ({
        ...prev,
        status: 'error',
        error: err?.message || 'Unable to load recurrence analysis.',
      }));
    }
  }, [onFetchRecurrence, filters, isAdmin, effectiveDepartment, externalFilters]);

  useEffect(() => {
    if (typeof onFetchRecurrence !== 'function') return undefined;
    const controller = new AbortController();
    loadAnalysis(controller.signal);
    return () => controller.abort();
  }, [loadAnalysis, reloadTick, onFetchRecurrence]);

  const loadComplaintsPage = useCallback(async (patternId, page = 0, signal) => {
    if (!patternId || typeof onFetchPatternComplaints !== 'function') return;
    setComplaintsState((prev) => ({ ...prev, status: 'loading', error: '' }));
    try {
      const res = await onFetchPatternComplaints(
        patternId,
        {
          from: state.data.window.from || undefined,
          to: state.data.window.to || undefined,
          page,
          size: 10,
        },
        { signal }
      );
      if (signal?.aborted) return;
      setComplaintsState({
        status: 'ready',
        page: Number(res?.page ?? page),
        totalElements: Number(res?.totalElements ?? 0),
        totalPages: Number(res?.totalPages ?? 0),
        items: Array.isArray(res?.items) ? res.items : [],
        error: '',
      });
    } catch (err) {
      if (signal?.aborted || err?.kind === 'cancelled') return;
      setComplaintsState({
        status: 'error',
        page: 0,
        totalElements: 0,
        totalPages: 0,
        items: [],
        error: err?.message || 'Unable to load supporting complaints.',
      });
    }
  }, [onFetchPatternComplaints, state.data.window.from, state.data.window.to]);

  useEffect(() => {
    if (!selectedPatternId || typeof onFetchPatternComplaints !== 'function') return undefined;
    const controller = new AbortController();
    loadComplaintsPage(selectedPatternId, 0, controller.signal);
    return () => controller.abort();
  }, [selectedPatternId, loadComplaintsPage, onFetchPatternComplaints]);

  const selectedPattern = state.data.patterns.find((p) => p.patternId === selectedPatternId) || null;
  const trendSeries = state.data.trends?.[trendGranularity] || [];
  const { overview, dataQuality } = state.data;

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPattern || typeof onSubmitReview !== 'function') return;
    const trimmed = reviewForm.finding.trim();
    if (trimmed.length < 5) {
      setReviewForm((prev) => ({ ...prev, error: 'Please enter at least 5 characters explaining your official finding.' }));
      return;
    }
    setReviewForm((prev) => ({ ...prev, busy: true, error: '', success: '' }));
    try {
      await onSubmitReview(selectedPattern.patternId, {
        status: reviewForm.status,
        finding: trimmed,
        from: state.data.window.from || undefined,
        to: state.data.window.to || undefined,
      });
      setReviewForm({
        status: reviewForm.status,
        finding: '',
        busy: false,
        error: '',
        success: 'Official review recorded in audit log. Original system hypothesis preserved separately.',
      });
      setReloadTick((n) => n + 1);
    } catch (err) {
      setReviewForm((prev) => ({
        ...prev,
        busy: false,
        error: err?.message || 'Failed to record official root-cause review.',
        success: '',
      }));
    }
  };

  if (typeof onFetchRecurrence !== 'function') {
    return null;
  }

  return (
    <section className="recurrence-section" aria-label="Recurring hotspots and root-cause analysis">
      <Card style={{ marginTop: 20 }}>
        <CardHeader
          title={title}
          description={description}
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => setReloadTick((n) => n + 1)}>
              Refresh Analysis
            </Button>
          }
        />

        <div className="hotspot-filter-grid" style={{ marginBottom: 14 }}>
          <Select
            className="officer-select"
            aria-label="Recurrence date window"
            value={filters.windowDays}
            onChange={(e) => setFilters((p) => ({ ...p, windowDays: e.target.value }))}
          >
            {HOTSPOT_DATE_WINDOWS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </Select>

          {isAdmin && (
            <Select
              className="officer-select"
              aria-label="Recurrence department filter"
              value={filters.departmentCode}
              onChange={(e) => setFilters((p) => ({ ...p, departmentCode: e.target.value }))}
            >
              <option value="All">All Departments</option>
              {departments.map((d) => {
                const code = typeof d === 'string' ? d : d.code;
                return <option key={code} value={code}>{code}</option>;
              })}
            </Select>
          )}

          <Select
            className="officer-select"
            aria-label="Filter by classification"
            value={filters.classification}
            onChange={(e) => setFilters((p) => ({ ...p, classification: e.target.value }))}
          >
            <option value="All">All Classifications</option>
            {RECURRENCE_CLASSIFICATION_OPTIONS.map((cls) => (
              <option key={cls} value={cls}>{formatClassificationLabel(cls)}</option>
            ))}
          </Select>

          <Select
            className="officer-select"
            aria-label="Filter by hotspot lifecycle"
            value={filters.lifecycle}
            onChange={(e) => setFilters((p) => ({ ...p, lifecycle: e.target.value }))}
          >
            <option value="All">All Lifecycle Stages</option>
            {HOTSPOT_LIFECYCLE_OPTIONS.map((lc) => (
              <option key={lc} value={lc}>{formatLifecycleLabel(lc)}</option>
            ))}
          </Select>

          <Select
            className="officer-select"
            aria-label="Recurrence ward filter"
            value={filters.wardNumber}
            onChange={(e) => setFilters((p) => ({ ...p, wardNumber: e.target.value }))}
          >
            <option value="All">All Wards (1–20)</option>
            {Array.from({ length: 20 }, (_, i) => i + 1).map((w) => (
              <option key={w} value={String(w)}>Ward {w}</option>
            ))}
          </Select>

          <Input
            type="text"
            aria-label="Recurrence category filter"
            placeholder="Category ID (e.g. C018)"
            value={filters.categoryCode}
            onChange={(e) => setFilters((p) => ({ ...p, categoryCode: e.target.value }))}
          />
        </div>

        <div className="hotspot-privacy-banner" role="status">
          <strong>Advisory Notice &amp; Persistence:</strong>{' '}
          Analysis mode: <strong>{state.data.source}</strong> · Review persistence:{' '}
          <strong>{state.data.reviewPersistenceMode}</strong>
          {overview.analysisTimestamp ? ` · Generated: ${overview.analysisTimestamp.slice(0, 19).replace('T', ' ')} UTC` : ''}.{' '}
          {dataQuality.distinctIncidentMethodology || 'Root-cause statements are unverified hypotheses until confirmed by an authorized official.'}
          {dataQuality.truncatedAtMaxRows && (
            <span> <strong>Window capped at max source rows; narrow the date range for full coverage.</strong></span>
          )}
        </div>

        {state.status === 'error' && (
          <div className="hotspot-error-row" role="alert" style={{ marginBottom: 12 }}>
            <span>{state.error}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => setReloadTick((n) => n + 1)}>
              Retry
            </Button>
          </div>
        )}

        <div className="hotspot-kpi-strip" aria-label="Recurrence analysis KPIs">
          <Card className="hotspot-kpi-card">
            <span className="hotspot-kpi-label">Verified-Ward Hotspots</span>
            <strong className="hotspot-kpi-value">{overview.totalHotspots}</strong>
          </Card>
          <Card className="hotspot-kpi-card">
            <span className="hotspot-kpi-label">Emerging</span>
            <strong className="hotspot-kpi-value is-risk">{overview.emergingHotspots}</strong>
          </Card>
          <Card className="hotspot-kpi-card">
            <span className="hotspot-kpi-label">Persistent</span>
            <strong className="hotspot-kpi-value">{overview.persistentHotspots}</strong>
          </Card>
          <Card className="hotspot-kpi-card">
            <span className="hotspot-kpi-label">Recurring Patterns</span>
            <strong className="hotspot-kpi-value is-risk">{overview.recurringPatterns}</strong>
          </Card>
          <Card className="hotspot-kpi-card">
            <span className="hotspot-kpi-label">Distinct Incidents (Est.)</span>
            <strong className="hotspot-kpi-value">{overview.totalDistinctIncidents}</strong>
          </Card>
          <Card className="hotspot-kpi-card">
            <span className="hotspot-kpi-label">Awaiting Review</span>
            <strong className="hotspot-kpi-value">{overview.awaitingHumanReviewCount}</strong>
          </Card>
        </div>

        <Card style={{ marginBottom: 16 }} aria-label="Complaint frequency trend">
          <CardHeader
            title="Complaint Frequency Trend"
            description="UTC-consistent trend derived strictly from authorized non-sensitive complaints"
            action={
              <div style={{ display: 'flex', gap: 6 }}>
                {['daily', 'weekly', 'monthly'].map((g) => (
                  <Button
                    key={g}
                    type="button"
                    size="sm"
                    variant={trendGranularity === g ? 'primary' : 'outline'}
                    onClick={() => setTrendGranularity(g)}
                  >
                    {g[0].toUpperCase() + g.slice(1)}
                  </Button>
                ))}
              </div>
            }
          />
          {trendSeries.length === 0 ? (
            <p className="hotspot-muted">No complaint trend data available in the selected window.</p>
          ) : (
            <div style={{ width: '100%', height: 210 }}>
              <ResponsiveContainer>
                <BarChart data={trendSeries} margin={{ top: 8, right: 8, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" name="Complaints" fill="#14325C" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <div className="hotspot-panels-grid">
          <Card aria-label="Detected recurrence patterns">
            <CardHeader
              title="Detected Patterns & Incident Clusters"
              description="Select a pattern to inspect evidence, supporting complaints, and record human review"
            />
            {state.status === 'loading' && <p className="hotspot-muted">Analyzing complaints for recurrence…</p>}
            {state.status !== 'loading' && state.data.patterns.length === 0 && (
              <p className="hotspot-muted">No recurrence patterns or clusters match the current filters.</p>
            )}
            {state.data.patterns.length > 0 && (
              <div className="hotspot-ranked-list">
                {state.data.patterns.map((p) => {
                  const isSelected = p.patternId === selectedPatternId;
                  const reviewStatus = p.humanReview?.status || 'AWAITING_HUMAN_REVIEW';
                  return (
                    <button
                      type="button"
                      key={p.patternId}
                      className={`recurrence-pattern-item ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => {
                        setSelectedPatternId(p.patternId);
                        setReviewForm((prev) => ({ ...prev, error: '', success: '' }));
                      }}
                    >
                      <div className="recurrence-pattern-top">
                        <strong>{p.wardLabel} · {p.departmentCode} · {p.subCategoryCode}</strong>
                        <span className={`hotspot-risk-badge is-${p.classification === 'RECURRING_INCIDENT_PATTERN' ? 'critical' : p.classification === 'SAME_INCIDENT_CANDIDATE' ? 'high' : 'medium'}`}>
                          {formatClassificationLabel(p.classification)}
                        </span>
                      </div>
                      <div className="hotspot-meta">
                        <span>{formatLifecycleLabel(p.lifecycle)}</span>
                        <span>{p.complaintCount} complaints</span>
                        <span>{p.distinctIncidentCount} distinct est.</span>
                        <span>{formatTrendLabel(p.trendDirection, p.trendChangePct)}</span>
                      </div>
                      <div className="recurrence-pattern-badges">
                        <span className="gov-badge badge-submitted">{formatReviewStatusLabel(reviewStatus)}</span>
                        {p.recurredAfterResolution && (
                          <span className="gov-badge badge-rejected">Recurred After Resolution</span>
                        )}
                        {!p.locationVerified && (
                          <span className="gov-badge badge-pending">Location Unavailable</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <Card aria-label="Selected pattern details and human review">
            <CardHeader
              title={selectedPattern ? `Pattern ${selectedPattern.patternId}` : 'Pattern Evidence & Human Review'}
              description={
                selectedPattern
                  ? `${selectedPattern.wardLabel} · ${selectedPattern.taluka} · Precision: ${selectedPattern.geographicPrecision}`
                  : 'Select a pattern from the left panel'
              }
            />
            {!selectedPattern ? (
              <p className="hotspot-muted">No pattern selected.</p>
            ) : (
              <div className="recurrence-detail-stack">
                <div>
                  <strong className="recurrence-subhead">Observed Facts</strong>
                  <ul className="recurrence-fact-list">
                    {(selectedPattern.observedFacts || []).map((fact, idx) => (
                      <li key={idx}>{fact}</li>
                    ))}
                  </ul>
                </div>

                <div className="recurrence-hypothesis-box">
                  <strong className="recurrence-subhead">
                    System Hypothesis ({selectedPattern.rootCauseConfirmed ? 'Confirmed by Official' : 'Unconfirmed / Advisory Only'})
                  </strong>
                  <p style={{ margin: '4px 0 6px', fontSize: '0.88rem' }}>{selectedPattern.possibleRootCauseHypothesis}</p>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    <strong>Recommended check:</strong> {selectedPattern.preventiveRecommendation}
                  </p>
                  <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Evidence quality: <strong>{selectedPattern.evidenceQuality}</strong> · Classification reason: {selectedPattern.classificationReason}
                  </p>
                </div>

                {selectedPattern.humanReview?.finding && (
                  <div className="recurrence-review-recorded">
                    <strong>Official Review ({formatReviewStatusLabel(selectedPattern.humanReview.status)}):</strong>{' '}
                    <span>{selectedPattern.humanReview.finding}</span>
                    <div className="hotspot-meta" style={{ marginTop: 4 }}>
                      <span>Role: {selectedPattern.humanReview.reviewerRole || 'STAFF'}</span>
                      <span>At: {selectedPattern.humanReview.reviewedAt?.slice(0, 19).replace('T', ' ') || '—'} UTC</span>
                    </div>
                  </div>
                )}

                {typeof onSubmitReview === 'function' && (
                  <form className="recurrence-review-form" onSubmit={handleReviewSubmit}>
                    <strong className="recurrence-subhead">Record Authorized Official Review</strong>
                    <Select
                      aria-label="Official review status"
                      className="officer-select"
                      value={reviewForm.status}
                      onChange={(e) => setReviewForm((p) => ({ ...p, status: e.target.value }))}
                    >
                      {ROOT_CAUSE_REVIEW_ACTIONS.map((a) => (
                        <option key={a.value} value={a.value}>{a.label}</option>
                      ))}
                    </Select>
                    <Input
                      type="text"
                      aria-label="Official finding remarks"
                      placeholder="Verified finding or inspection note (5–400 chars)"
                      value={reviewForm.finding}
                      onChange={(e) => setReviewForm((p) => ({ ...p, finding: e.target.value }))}
                      required
                    />
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Button type="submit" size="sm" disabled={reviewForm.busy}>
                        {reviewForm.busy ? 'Saving…' : 'Save Official Review'}
                      </Button>
                      <small style={{ color: 'var(--text-muted)' }}>
                        Does not alter complaint statuses or assign blame automatically.
                      </small>
                    </div>
                    {reviewForm.error && <p role="alert" style={{ color: 'var(--gov-red)', margin: 0 }}>{reviewForm.error}</p>}
                    {reviewForm.success && <p role="status" style={{ color: 'var(--gov-green)', margin: 0 }}>{reviewForm.success}</p>}
                  </form>
                )}

                <div>
                  <strong className="recurrence-subhead">
                    Supporting Complaints ({complaintsState.totalElements || (selectedPattern.supportingReferenceIds?.length ?? 0)})
                  </strong>
                  {typeof onFetchPatternComplaints !== 'function' ? (
                    <div className="recurrence-ref-chips">
                      {(selectedPattern.supportingReferenceIds || []).map((ref) => (
                        <button
                          key={ref}
                          type="button"
                          className="link-btn"
                          onClick={() => onOpenComplaint && onOpenComplaint(ref)}
                        >
                          {ref}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <>
                      {complaintsState.status === 'error' && (
                        <p role="alert" style={{ color: 'var(--gov-red)', margin: '4px 0' }}>{complaintsState.error}</p>
                      )}
                      <TableShell>
                        <Table>
                          <TableHead>
                            <TableRow>
                              <TableHeaderCell>Reference</TableHeaderCell>
                              <TableHeaderCell>Status</TableHeaderCell>
                              <TableHeaderCell>Severity</TableHeaderCell>
                              <TableHeaderCell>Submitted</TableHeaderCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {complaintsState.status === 'loading' && (
                              <TableRow><TableCell colSpan={4}>Loading supporting complaints…</TableCell></TableRow>
                            )}
                            {complaintsState.status === 'ready' && complaintsState.items.length === 0 && (
                              <TableRow><TableCell colSpan={4}>No supporting complaints returned.</TableCell></TableRow>
                            )}
                            {complaintsState.items.map((c) => (
                              <TableRow key={c.referenceId}>
                                <TableCell>
                                  <button
                                    type="button"
                                    className="link-btn"
                                    onClick={() => onOpenComplaint && onOpenComplaint(c.referenceId)}
                                  >
                                    {c.referenceId}
                                  </button>
                                </TableCell>
                                <TableCell>{c.status}</TableCell>
                                <TableCell>{c.severity}</TableCell>
                                <TableCell>{c.submittedAt ? c.submittedAt.slice(0, 10) : '—'}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableShell>
                      {complaintsState.totalPages > 1 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={complaintsState.page <= 0}
                            onClick={() => loadComplaintsPage(selectedPatternId, complaintsState.page - 1)}
                          >
                            Previous
                          </Button>
                          <small style={{ color: 'var(--text-muted)' }}>
                            Page {complaintsState.page + 1} of {complaintsState.totalPages}
                          </small>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={complaintsState.page + 1 >= complaintsState.totalPages}
                            onClick={() => loadComplaintsPage(selectedPatternId, complaintsState.page + 1)}
                          >
                            Next
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>
      </Card>
    </section>
  );
}
