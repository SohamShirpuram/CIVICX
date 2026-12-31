import React, { useEffect, useRef, useState } from 'react';
import {
  fetchComplaintAttachmentBlob,
  fetchResolutionEvidenceBlob,
  getApiErrorMessage,
  respondToComplaintResolution,
  submitComplaintFeedback,
  submitComplaintPolicyAnswers
} from '../api/citizenApi.js';
import {
  buildTrackCompletionPayload,
  formatPolicyAnswerDisplay,
  formatPolicyTemplate,
  getPolicyUiText,
  getTrackPolicyUiText,
  parseEnumConstraint,
  parseIntegerConstraint,
  resolvePolicyErrorMessage
} from '../services/policyForm.js';
import { ROUTES } from '../navigation.js';

export default function TrackPage({
  t,
  language = 'English',
  authSession,
  trackingId,
  setTrackingId,
  trackedRecord,
  isTrackingLoading = false,
  trackingErrorMsg = '',
  setTrackingErrorMsg,
  onTrackSubmit,
  onClearTracking,
  onNavigate
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [feedbackStatus, setFeedbackStatus] = useState('');
  const [feedbackError, setFeedbackError] = useState('');
  const [responseRemarks, setResponseRemarks] = useState('');
  const [responseMsg, setResponseMsg] = useState('');
  const [responseError, setResponseError] = useState('');
  const [isResponding, setIsResponding] = useState(false);
  const [evidenceImages, setEvidenceImages] = useState([]);
  const [missingValues, setMissingValues] = useState({});
  const [missingErrorKeys, setMissingErrorKeys] = useState({});
  const [isSavingPolicy, setIsSavingPolicy] = useState(false);
  const [policySaveMsg, setPolicySaveMsg] = useState('');
  const [policySaveErr, setPolicySaveErr] = useState('');
  const evidenceUrlsRef = useRef([]);
  const lastRefIdRef = useRef(null);

  const isCitizen = authSession?.role === 'ROLE_CITIZEN';
  const policyCopy = getPolicyUiText(language);
  const trackPolicyCopy = getTrackPolicyUiText(language);

  const policyContext = trackedRecord?.policyContext || null;
  const fieldDefs = Array.isArray(policyContext?.fieldDefinitions) ? policyContext.fieldDefinitions : [];
  const fieldDefsById = fieldDefs.reduce((acc, fd) => {
    if (fd?.fieldId) acc[fd.fieldId] = fd;
    return acc;
  }, {});
  const missingIds = Array.isArray(policyContext?.missingRequiredFields)
    ? policyContext.missingRequiredFields.filter((id) => typeof id === 'string' && id.trim())
    : [];
  const missingDefsById = (Array.isArray(policyContext?.missingFieldDefinitions) ? policyContext.missingFieldDefinitions : [])
    .reduce((acc, fd) => {
      if (fd?.fieldId) acc[fd.fieldId] = fd;
      return acc;
    }, {});
  const missingFields = missingIds.map((id) => (
    missingDefsById[id] ||
    fieldDefsById[id] || {
      fieldId: id,
      prompt: `${trackPolicyCopy.fieldLabelFallback} (${id})`,
      fieldType: 'text',
      constraint: null
    }
  ));
  const submittedAnswerEntries = policyContext?.answers && typeof policyContext.answers === 'object'
    ? Object.entries(policyContext.answers).filter(([, val]) => val !== undefined && val !== null && val !== '')
    : [];

  // Reset completion form state when switching complaints (preserve success message across same-complaint refresh).
  useEffect(() => {
    const nextRefId = trackedRecord?.referenceId || null;
    if (lastRefIdRef.current !== nextRefId) {
      lastRefIdRef.current = nextRefId;
      setMissingValues({});
      setMissingErrorKeys({});
      setPolicySaveMsg('');
      setPolicySaveErr('');
      setIsSavingPolicy(false);
    } else if (missingIds.length === 0) {
      setMissingValues({});
      setMissingErrorKeys({});
      setPolicySaveErr('');
    }
  }, [trackedRecord?.referenceId, missingIds.length]);

  useEffect(() => {
    evidenceUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    evidenceUrlsRef.current = [];
    setEvidenceImages([]);

    if (!trackedRecord?.referenceId || !Array.isArray(trackedRecord.resolutionEvidence) || trackedRecord.resolutionEvidence.length === 0) {
      return undefined;
    }

    const controller = new AbortController();
    Promise.all(
      trackedRecord.resolutionEvidence.map(async (ev) => {
        try {
          const blob = await fetchResolutionEvidenceBlob(trackedRecord.referenceId, ev.evidenceId, { signal: controller.signal });
          const url = URL.createObjectURL(blob);
          evidenceUrlsRef.current.push(url);
          return { ...ev, blobUrl: url };
        } catch {
          return { ...ev, blobUrl: '' };
        }
      })
    ).then((loaded) => {
      if (!controller.signal.aborted) {
        setEvidenceImages(loaded);
      }
    });

    return () => {
      controller.abort();
      evidenceUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      evidenceUrlsRef.current = [];
    };
  }, [trackedRecord]);

  const handleDownloadAttachment = async (attachment) => {
    try {
      const blob = await fetchComplaintAttachmentBlob(trackedRecord.referenceId, attachment.attachmentId, { download: true });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = attachment.fileName || 'attachment';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setTrackingErrorMsg(getApiErrorMessage(err, 'Failed to download attachment.'));
    }
  };

  const handleResolutionResponse = async (action) => {
    setResponseMsg('');
    setResponseError('');
    if (action === 'REOPEN' && !responseRemarks.trim()) {
      setResponseError('Please explain why the issue is still unresolved before requesting reopening.');
      return;
    }
    setIsResponding(true);
    try {
      await respondToComplaintResolution(trackedRecord.referenceId, {
        action,
        remarks: responseRemarks.trim()
      });
      setResponseMsg(
        action === 'ACCEPT'
          ? 'Thank you — resolution accepted and complaint closed.'
          : 'Reopen request recorded — complaint is back UNDER_REVIEW.'
      );
      setResponseRemarks('');
      await onTrackSubmit(trackedRecord.referenceId);
    } catch (err) {
      setResponseError(getApiErrorMessage(err, 'Could not submit resolution response.'));
    } finally {
      setIsResponding(false);
    }
  };

  const handleMissingFieldChange = (fieldId, value) => {
    setMissingValues((prev) => ({ ...prev, [fieldId]: value }));
    if (missingErrorKeys[fieldId]) {
      setMissingErrorKeys((prev) => {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      });
    }
    if (policySaveErr) setPolicySaveErr('');
    if (policySaveMsg) setPolicySaveMsg('');
  };

  const handleSaveMissingPolicyDetails = async (e) => {
    e.preventDefault();
    if (!policyContext || !trackedRecord?.referenceId || isSavingPolicy) return;
    setPolicySaveErr('');
    setPolicySaveMsg('');

    const result = buildTrackCompletionPayload({
      policyContext,
      missingValues,
      language
    });
    if (!result.valid) {
      setMissingErrorKeys(result.fieldErrorKeys);
      return;
    }
    if (!result.hasNewData) {
      setPolicySaveErr(trackPolicyCopy.noChangeHint);
      return;
    }

    setMissingErrorKeys({});
    setIsSavingPolicy(true);
    try {
      await submitComplaintPolicyAnswers(trackedRecord.referenceId, {
        categoryId: policyContext.categoryId || null,
        taluka: policyContext.taluka || null,
        answers: result.mergedAnswers
      });
      setPolicySaveMsg(trackPolicyCopy.saveSuccess);
      setMissingValues({});
      await onTrackSubmit(trackedRecord.referenceId);
    } catch (err) {
      setPolicySaveErr(getApiErrorMessage(err, trackPolicyCopy.saveErrorFallback));
    } finally {
      setIsSavingPolicy(false);
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    setFeedbackStatus('');
    setFeedbackError('');
    try {
      await submitComplaintFeedback(trackedRecord.referenceId, { rating, comment });
      setFeedbackStatus('Thank you — your feedback has been recorded.');
      setComment('');
    } catch (err) {
      setFeedbackError(getApiErrorMessage(err, 'Could not submit feedback.'));
    }
  };

  return (
    <section className="tracking-section page-section" id="track">
      <div className="tracking-container">
        <div className="page-breadcrumb">
          <a href={ROUTES.HOME} className="back-home-link" onClick={(event) => onNavigate(event, ROUTES.HOME)}>
            {t.backToHome}
          </a>
        </div>

        <div className="tracking-heading">
          <span className="section-tag">{t.tracking.tag}</span>
          <h2>{t.tracking.heading}</h2>
          <p>{t.tracking.subtitle}</p>
        </div>

        {!isCitizen && (
          <div className="auth-backend-banner" role="status">
            <strong>!</strong>
            <span>
              Sign in with your Citizen account to look up your complaints securely.{' '}
              <a href={ROUTES.LOGIN} onClick={(e) => onNavigate(e, ROUTES.LOGIN)}>Sign In</a>
            </span>
          </div>
        )}

        <form
          className="tracking-search"
          onSubmit={(event) => {
            event.preventDefault();
            onTrackSubmit(trackingId);
          }}
        >
          <input
            type="text"
            aria-label={t.tracking.inputAriaLabel}
            value={trackingId}
            onChange={(event) => {
              setTrackingId(event.target.value);
              if (trackingErrorMsg) setTrackingErrorMsg('');
            }}
            placeholder={t.tracking.inputPlaceholder}
          />
          <div className="tracking-search-actions">
            <button type="submit" className="primary-btn" disabled={isTrackingLoading}>
              {isTrackingLoading ? 'Loading...' : t.tracking.button}
            </button>
            <button type="button" className="tracking-clear-btn" onClick={onClearTracking}>
              {t.tracking.clearButton}
            </button>
          </div>
        </form>

        {trackingErrorMsg && (
          <p className="form-error-banner tracking-error" role="alert">
            {trackingErrorMsg}
          </p>
        )}

        {trackedRecord && (
          <div className="tracking-result">
            <div className="tracking-result-header">
              <h3>{t.tracking.resultHeading}</h3>
              <span className="status-badge">
                {trackedRecord.status}
                {trackedRecord.autoClosed ? ' (LEGACY AUTO-CLOSED)' : ''}
              </span>
            </div>

            <div className="tracking-details-grid">
              <div className="tracking-detail-item">
                <span className="tracking-detail-label">{t.tracking.labels.referenceId}</span>
                <strong className="tracking-detail-value">{trackedRecord.referenceId}</strong>
              </div>
              <div className="tracking-detail-item">
                <span className="tracking-detail-label">{t.tracking.labels.department}</span>
                <span className="tracking-detail-value">{trackedRecord.departmentCode}</span>
              </div>
              <div className="tracking-detail-item">
                <span className="tracking-detail-label">{t.tracking.labels.subCategory}</span>
                <span className="tracking-detail-value">{trackedRecord.subCategoryCode}</span>
              </div>
              <div className="tracking-detail-item">
                <span className="tracking-detail-label">{t.tracking.labels.location}</span>
                <span className="tracking-detail-value">{trackedRecord.locationText}</span>
              </div>
              <div className="tracking-detail-item">
                <span className="tracking-detail-label">{t.tracking.labels.submittedDate}</span>
                <span className="tracking-detail-value">{trackedRecord.submittedAt}</span>
              </div>
              <div className="tracking-detail-item">
                <span className="tracking-detail-label">{t.tracking.labels.lastUpdatedDate}</span>
                <span className="tracking-detail-value">{trackedRecord.lastUpdatedAt}</span>
              </div>
            </div>

            <p className="status-explanation">
              <strong>Description:</strong> {trackedRecord.description}
            </p>

            {(policyContext || trackedRecord.slaDueAt) && (
              <div className="track-policy-panel" aria-labelledby="track-policy-heading">
                <div className="track-policy-header">
                  <h3 id="track-policy-heading">{trackPolicyCopy.sectionTitle}</h3>
                  {policyContext && (
                    <span
                      className={missingIds.length > 0 ? 'track-policy-badge-missing' : 'track-policy-badge-complete'}
                      role="status"
                    >
                      {missingIds.length > 0 ? trackPolicyCopy.missingBadge : trackPolicyCopy.completeBadge}
                    </span>
                  )}
                </div>

                <div className="tracking-details-grid">
                  {policyContext?.versionLabel && (
                    <div className="tracking-detail-item">
                      <span className="tracking-detail-label">{trackPolicyCopy.policyVersionLabel}</span>
                      <span className="tracking-detail-value">
                        {policyContext.versionLabel}
                        {policyContext.revisionNumber != null
                          ? ` · ${trackPolicyCopy.revisionPrefix} ${policyContext.revisionNumber}`
                          : ''}
                      </span>
                    </div>
                  )}
                  {policyContext?.categoryId && (
                    <div className="tracking-detail-item">
                      <span className="tracking-detail-label">{trackPolicyCopy.categoryLabel}</span>
                      <span className="tracking-detail-value">
                        {policyContext.categoryId}
                        {policyContext.subcategoryName || policyContext.categoryName
                          ? ` — ${policyContext.subcategoryName || policyContext.categoryName}`
                          : ''}
                      </span>
                    </div>
                  )}
                  {policyContext?.effectiveDepartmentId && (
                    <div className="tracking-detail-item">
                      <span className="tracking-detail-label">{trackPolicyCopy.effectiveDepartmentLabel}</span>
                      <span className="tracking-detail-value">{policyContext.effectiveDepartmentId}</span>
                    </div>
                  )}
                  {policyContext?.taluka && (
                    <div className="tracking-detail-item">
                      <span className="tracking-detail-label">{trackPolicyCopy.talukaLabel}</span>
                      <span className="tracking-detail-value">
                        {policyContext.taluka}
                        {policyContext.localRuleApplied && (
                          <span className="track-policy-local-pill">{trackPolicyCopy.localRuleAppliedLabel}</span>
                        )}
                      </span>
                    </div>
                  )}
                  <div className="tracking-detail-item">
                    <span className="tracking-detail-label">{trackPolicyCopy.submittedDateLabel}</span>
                    <span className="tracking-detail-value">{trackedRecord.submittedAt}</span>
                  </div>
                  {policyContext?.effectiveSlaDays != null && (
                    <div className="tracking-detail-item">
                      <span className="tracking-detail-label">{trackPolicyCopy.originalPolicySlaLabel}</span>
                      <span className="tracking-detail-value">
                        {policyContext.effectiveSlaDays} {trackPolicyCopy.daysUnit}
                      </span>
                    </div>
                  )}
                  {trackedRecord.slaDueAt && (
                    <div className="tracking-detail-item">
                      <span className="tracking-detail-label">{trackPolicyCopy.currentSlaDueLabel}</span>
                      <strong className="tracking-detail-value">{trackedRecord.slaDueAt}</strong>
                    </div>
                  )}
                  <div className="tracking-detail-item">
                    <span className="tracking-detail-label">{trackPolicyCopy.currentStatusLabel}</span>
                    <span className="tracking-detail-value">{trackedRecord.status}</span>
                  </div>
                  {policyContext?.evidenceMode && (
                    <div className="tracking-detail-item">
                      <span className="tracking-detail-label">{trackPolicyCopy.evidenceModeLabel}</span>
                      <span className="tracking-detail-value">{policyContext.evidenceMode}</span>
                    </div>
                  )}
                </div>

                {policyContext && (
                  <div className="track-policy-answers">
                    <h4>{trackPolicyCopy.submittedAnswersTitle}</h4>
                    {submittedAnswerEntries.length > 0 ? (
                      <dl className="track-policy-answers-list">
                        {submittedAnswerEntries.map(([fid, val]) => {
                          const fd = fieldDefsById[fid];
                          return (
                            <div key={fid} className="track-policy-answer-row">
                              <dt>{fd?.prompt || fid}</dt>
                              <dd>{formatPolicyAnswerDisplay(fd, val, language)}</dd>
                            </div>
                          );
                        })}
                      </dl>
                    ) : (
                      <p className="field-hint">{trackPolicyCopy.noAnswersYet}</p>
                    )}
                  </div>
                )}

                {policySaveMsg && (
                  <p className="review-routing-note" role="status">{policySaveMsg}</p>
                )}

                {policyContext && missingFields.length > 0 && isCitizen && (
                  <form className="track-policy-missing-form" onSubmit={handleSaveMissingPolicyDetails} noValidate>
                    <h4>{trackPolicyCopy.missingBadge}</h4>
                    <p className="track-policy-missing-intro">{trackPolicyCopy.missingIntro}</p>
                    {policySaveErr && (
                      <p className="form-error-banner" role="alert">{policySaveErr}</p>
                    )}
                    <div className="track-policy-missing-grid">
                      {missingFields.map((field) => {
                        const inputId = `track-missing-${field.fieldId}`;
                        const errId = `${inputId}-error`;
                        const errKey = missingErrorKeys[field.fieldId];
                        const errMsg = resolvePolicyErrorMessage(errKey, language);
                        const val = Object.prototype.hasOwnProperty.call(missingValues, field.fieldId)
                          ? missingValues[field.fieldId]
                          : '';
                        const range = field.fieldType === 'integer' ? parseIntegerConstraint(field.constraint) : null;
                        const enumOpts = field.fieldType === 'enum' ? parseEnumConstraint(field.constraint) : [];
                        return (
                          <div key={field.fieldId} className="form-group">
                            <label htmlFor={inputId}>
                              {field.prompt}
                              <span className="track-policy-required-tag">* {policyCopy.requiredTag}</span>
                            </label>
                            {field.fieldType === 'boolean' ? (
                              <select
                                id={inputId}
                                value={val === true ? 'true' : val === false ? 'false' : String(val)}
                                onChange={(e) => handleMissingFieldChange(field.fieldId, e.target.value)}
                                aria-required="true"
                                aria-invalid={Boolean(errMsg)}
                                aria-describedby={errMsg ? errId : undefined}
                              >
                                <option value="">{policyCopy.chooseOption}</option>
                                <option value="true">{policyCopy.yesOption}</option>
                                <option value="false">{policyCopy.noOption}</option>
                              </select>
                            ) : field.fieldType === 'enum' && enumOpts.length > 0 ? (
                              <select
                                id={inputId}
                                value={String(val)}
                                onChange={(e) => handleMissingFieldChange(field.fieldId, e.target.value)}
                                aria-required="true"
                                aria-invalid={Boolean(errMsg)}
                                aria-describedby={errMsg ? errId : undefined}
                              >
                                <option value="">{policyCopy.chooseOption}</option>
                                {enumOpts.map((opt) => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            ) : (
                              <input
                                id={inputId}
                                type={field.fieldType === 'integer' ? 'number' : 'text'}
                                inputMode={field.fieldType === 'integer' ? 'numeric' : undefined}
                                step={field.fieldType === 'integer' ? '1' : undefined}
                                min={range ? range.min : undefined}
                                max={range ? range.max : undefined}
                                value={String(val)}
                                onChange={(e) => handleMissingFieldChange(field.fieldId, e.target.value)}
                                aria-required="true"
                                aria-invalid={Boolean(errMsg)}
                                aria-describedby={errMsg ? errId : undefined}
                              />
                            )}
                            {range && !errMsg && (
                              <span className="field-hint">{formatPolicyTemplate(policyCopy.rangeHint, range)}</span>
                            )}
                            {errMsg && (
                              <span id={errId} className="field-error" role="alert">{errMsg}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <div className="track-policy-actions">
                      <button type="submit" className="primary-btn" disabled={isSavingPolicy}>
                        {isSavingPolicy ? trackPolicyCopy.savingBtn : trackPolicyCopy.submitMissingBtn}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {trackedRecord.rejectionReason && (
              <p className="form-error-banner">
                <strong>Rejection Reason:</strong> {trackedRecord.rejectionReason}
              </p>
            )}

            {(trackedRecord.resolutionRemarks || trackedRecord.resolvedAt || evidenceImages.length > 0) && (
              <div className="review-panel" style={{ marginTop: '16px' }}>
                <h3>Resolution Proof & Officer Remarks</h3>
                {trackedRecord.resolvedAt && (
                  <p><strong>Resolved At:</strong> {trackedRecord.resolvedAt}</p>
                )}
                {trackedRecord.resolutionRemarks && (
                  <p><strong>Officer Remarks:</strong> {trackedRecord.resolutionRemarks}</p>
                )}
                {trackedRecord.resolutionResponseStatus && (
                  <p>
                    <strong>Resolution Confirmation Status:</strong> {trackedRecord.resolutionResponseStatus}
                    {trackedRecord.autoClosed ? ' (Legacy record: automatically closed after 7 calendar days)' : ''}
                  </p>
                )}
                {trackedRecord.resolutionResponseStatus === 'AWAITING_CITIZEN' && (
                  <p className="review-routing-note">
                    Awaiting your confirmation — silence never closes this complaint as resolved. You may accept or request reopening at any time.
                  </p>
                )}
                {trackedRecord.humanAttentionRequired && (
                  <p className="form-error-banner" role="status">
                    Flagged for human attention because no response has been recorded yet. This complaint remains open.
                  </p>
                )}
                {evidenceImages.length > 0 && (
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '10px' }}>
                    {evidenceImages.map((ev) => (
                      <div key={ev.evidenceId} style={{ maxWidth: '280px' }}>
                        {ev.blobUrl ? (
                          <img
                            src={ev.blobUrl}
                            alt={ev.fileName || 'Resolution evidence'}
                            style={{ maxWidth: '100%', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                          />
                        ) : (
                          <span className="field-hint">Image unavailable: {ev.fileName}</span>
                        )}
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px', alignItems: 'center' }}>
                          <span className="field-hint" style={{ fontWeight: 700, textTransform: 'uppercase' }}>
                            {ev.evidenceStage || 'GENERAL'}
                          </span>
                          {ev.contentSha256 && (
                            <code className="field-hint" title={ev.contentSha256}>
                              SHA256:{String(ev.contentSha256).slice(0, 12)}…
                            </code>
                          )}
                        </div>
                        <div className="field-hint">{ev.fileName}</div>
                        {ev.uploadedAt && (
                          <div className="field-hint">Received: {String(ev.uploadedAt).slice(0, 16).replace('T', ' ')}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {trackedRecord.status === 'RESOLVED' && trackedRecord.resolutionResponseStatus === 'AWAITING_CITIZEN' && (
                  <div style={{ marginTop: '16px' }}>
                    {responseError && <p className="form-error-banner" role="alert">{responseError}</p>}
                    {responseMsg && <p className="review-routing-note" role="status">{responseMsg}</p>}
                    <div className="form-group">
                      <label htmlFor="citizenResponseRemarks">Comment / Reason (required if requesting reopen)</label>
                      <textarea
                        id="citizenResponseRemarks"
                        rows="2"
                        value={responseRemarks}
                        onChange={(e) => setResponseRemarks(e.target.value)}
                        placeholder="Optional for Accept; required to explain why the issue is still unresolved."
                      />
                    </div>
                    <div className="auth-actions-row">
                      <button
                        type="button"
                        className="primary-btn"
                        disabled={isResponding}
                        onClick={() => handleResolutionResponse('ACCEPT')}
                      >
                        Accept Resolution
                      </button>
                      <button
                        type="button"
                        className="auth-secondary-btn"
                        disabled={isResponding}
                        onClick={() => handleResolutionResponse('REOPEN')}
                      >
                        Still Unresolved — Request Reopen
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {Array.isArray(trackedRecord.attachments) && trackedRecord.attachments.length > 0 && (
              <div style={{ margin: '12px 0' }}>
                <strong>Attachments:</strong>{' '}
                {trackedRecord.attachments.map((att) => (
                  <button
                    key={att.attachmentId}
                    type="button"
                    className="tracking-chip"
                    onClick={() => handleDownloadAttachment(att)}
                  >
                    {att.fileName}
                  </button>
                ))}
              </div>
            )}

            <h3 className="tracking-progress-title">{t.tracking.progressHeading}</h3>
            <div className="progress-timeline">
              {(trackedRecord.timeline || []).map((step, index) => (
                <div key={step.stage} className={`progress-step ${String(step.state || '').toLowerCase()}`}>
                  <span>{step.state === 'COMPLETED' ? '✓' : index + 1}</span>
                  <div className="progress-step-body">
                    <p>{step.stage}</p>
                    <small>{step.timestamp || t.tracking.pendingDateLabel}</small>
                  </div>
                </div>
              ))}
            </div>

            {trackedRecord.status === 'RESOLVED' && (
              <form className="auth-form" onSubmit={handleFeedbackSubmit} style={{ marginTop: '20px' }}>
                <h4>Citizen Resolution Feedback</h4>
                {feedbackError && <p className="form-error-banner" role="alert">{feedbackError}</p>}
                {feedbackStatus && <p className="review-routing-note" role="status">{feedbackStatus}</p>}
                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor="fbRating">Rating (1–5)</label>
                    <select id="fbRating" value={rating} onChange={(e) => setRating(e.target.value)}>
                      <option value="5">5 — Very Satisfied</option>
                      <option value="4">4 — Satisfied</option>
                      <option value="3">3 — Neutral</option>
                      <option value="2">2 — Dissatisfied</option>
                      <option value="1">1 — Very Dissatisfied</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="fbComment">Comment (optional)</label>
                    <input id="fbComment" value={comment} onChange={(e) => setComment(e.target.value)} />
                  </div>
                </div>
                <button type="submit" className="primary-btn">Submit Feedback</button>
              </form>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
