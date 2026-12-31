import React, { useEffect, useState } from 'react';
import DepartmentSelect from './DepartmentSelect.jsx';
import DynamicPolicyFields from './DynamicPolicyFields.jsx';
import PhotoAttachment, { formatFileSize } from './PhotoAttachment.jsx';
import { classifyComplaintWithGuru, fetchAiCapabilities, getApiErrorMessage, transcribeAudio } from '../api/citizenApi.js';
import {
  formatPolicyAnswerDisplay,
  getApplicablePolicyFields,
  getPolicyUiText
} from '../services/policyForm.js';
import { ROUTES } from '../navigation.js';

export default function RegisterPage({
  t,
  language,
  authSession,
  formData,
  setFormData,
  formErrorKey,
  setFormErrorKey,
  apiErrorMsg = '',
  isSubmitting = false,
  draftState = null,
  acknowledgeDuplicate = false,
  setAcknowledgeDuplicate,
  onLoginForDraft,
  showReview,
  setShowReview,
  departmentOptions,
  subCategoryOptions,
  selectedDepartmentLabel = '',
  selectedSubCategoryLabel = '',
  isCatalogLoading = false,
  catalogErrorMessage = '',
  catalogLoadingLabel = 'Loading municipal departments...',
  catalogRetryLabel = 'Retry',
  onRetryCatalog = null,
  handleChange,
  handleReview,
  onConfirmComplaint,
  submissionResult = null,
  onTrackSubmittedComplaint,
  onStartNewComplaint,
  attachments = [],
  attachmentErrorKeys = [],
  documentUploadEnabled = false,
  onAddAttachments,
  onRemoveAttachment,
  policyState = { status: 'loading', data: null, error: '' },
  onRetryPolicy = null,
  resolvedPolicyCategory = null,
  policyTaluka = '',
  onChangePolicyTaluka,
  policyTalukaError = '',
  onSelectPolicyCategoryId,
  policyAnswers = {},
  policyFieldErrors = {},
  onChangePolicyAnswer,
  policySaveState = { status: 'idle', error: '', result: null },
  onRetryPolicyAnswers = null,
  onNavigate
}) {
  const [sttError, setSttError] = useState('');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [guruAiState, setGuruAiState] = useState({ status: 'idle', result: null, error: '' });
  const [aiCapabilities, setAiCapabilities] = useState({ guruAiEnabled: false, chatbotEnabled: false, voiceEnabled: false });

  useEffect(() => {
    const controller = new AbortController();
    fetchAiCapabilities({ signal: controller.signal })
      .then((caps) => {
        if (!controller.signal.aborted && caps) {
          setAiCapabilities(caps);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const handleAnalyseWithGuru = async () => {
    const text = (formData.description || '').trim();
    if (!text) {
      setGuruAiState({
        status: 'error',
        result: null,
        error: 'Please enter your complaint description before running GURU AI analysis.'
      });
      return;
    }
    if (guruAiState.status === 'loading') return;
    setGuruAiState({ status: 'loading', result: null, error: '' });
    try {
      const data = await classifyComplaintWithGuru(text);
      setGuruAiState({ status: 'success', result: data, error: '' });
    } catch (err) {
      setGuruAiState({
        status: 'error',
        result: null,
        error: getApiErrorMessage(err, 'GURU AI classification failed. Please retry.')
      });
    }
  };

  const isCitizen = authSession?.role === 'ROLE_CITIZEN';
  const duplicateCandidates = draftState?.duplicateCandidates || [];
  const safetyReview = draftState?.safetyReview || null;
  const policyCopy = getPolicyUiText(language);
  const applicablePolicyFields = getApplicablePolicyFields(policyState?.data, resolvedPolicyCategory);

  const handleAudioUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSttError('');
    setIsTranscribing(true);
    try {
      const res = await transcribeAudio(file, language);
      if (res?.transcript) {
        setFormData((prev) => ({
          ...prev,
          description: prev.description ? `${prev.description}\n${res.transcript}` : res.transcript
        }));
      }
    } catch (err) {
      setSttError(getApiErrorMessage(err, 'Voice transcription service unavailable.'));
    } finally {
      setIsTranscribing(false);
    }
  };

  return (
    <section className="registration-section page-section" id="register">
      <div className="registration-container">
        <div className="page-breadcrumb">
          <a href={ROUTES.HOME} className="back-home-link" onClick={(event) => onNavigate(event, ROUTES.HOME)}>
            {t.backToHome}
          </a>
        </div>

        <div className="registration-heading">
          <span className="section-tag">{t.register.tag}</span>
          <h2>{t.register.heading}</h2>
          <p>{t.register.subtitle}</p>
          <div className="registration-note">
            <span>✓</span>
            {t.register.note}
          </div>
        </div>

        <form
          className="complaint-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleReview();
          }}
        >
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="fullName">{t.register.fields.fullNameLabel}</label>
              <input id="fullName" type="text" name="fullName" value={formData.fullName} onChange={handleChange} placeholder={t.register.fields.fullNamePlaceholder} />
            </div>
            <div className="form-group">
              <label htmlFor="mobile">{t.register.fields.mobileLabel}</label>
              <input id="mobile" type="tel" name="mobile" value={formData.mobile} onChange={handleChange} placeholder={t.register.fields.mobilePlaceholder} />
            </div>
            <div className="form-group">
              <label htmlFor="category">{t.register.fields.departmentLabel}</label>
              <DepartmentSelect
                id="category"
                options={departmentOptions}
                value={formData.category}
                onChange={(department) => {
                  setFormErrorKey('');
                  setFormData((prev) => ({
                    ...prev,
                    category: department,
                    subCategory: prev.category === department ? prev.subCategory : ''
                  }));
                }}
                placeholder={t.register.fields.departmentPlaceholder}
                emptyMessage={t.register.fields.departmentEmpty}
                clearLabel={t.register.fields.departmentClearLabel}
                toggleLabel={t.register.fields.departmentToggleLabel}
                isLoading={isCatalogLoading}
                errorMessage={catalogErrorMessage}
                loadingLabel={catalogLoadingLabel}
                retryLabel={catalogRetryLabel}
                onRetry={onRetryCatalog}
              />
              <small className="field-hint">{t.register.fields.departmentHint}</small>
            </div>

            {formData.category && (
              <div className="form-group">
                <label htmlFor="subCategory">{t.register.fields.subCategoryLabel}</label>
                <DepartmentSelect
                  id="subCategory"
                  options={subCategoryOptions}
                  value={formData.subCategory}
                  onChange={(subCategory) => {
                    setFormErrorKey('');
                    setFormData((prev) => ({ ...prev, subCategory }));
                  }}
                  placeholder={t.register.fields.subCategoryPlaceholder}
                  emptyMessage={t.register.fields.subCategoryEmpty}
                  clearLabel={t.register.fields.subCategoryClearLabel}
                  toggleLabel={t.register.fields.subCategoryToggleLabel}
                  disabled={isCatalogLoading || Boolean(catalogErrorMessage)}
                />
              </div>
            )}

            <div className={formData.category ? 'form-group form-group-full' : 'form-group'}>
              <label htmlFor="location">{t.register.fields.locationLabel}</label>
              <input id="location" type="text" name="location" value={formData.location} onChange={handleChange} placeholder={t.register.fields.locationPlaceholder} />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="description">{t.register.fields.descriptionLabel}</label>
            <textarea id="description" name="description" value={formData.description} onChange={handleChange} rows="5" placeholder={t.register.fields.descriptionPlaceholder} />
            <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <label className="auth-secondary-btn" style={{ cursor: 'pointer', display: 'inline-block' }}>
                {isTranscribing ? 'Transcribing...' : 'Upload Voice Audio (STT, <=10MB / 60s)'}
                <input
                  type="file"
                  accept="audio/webm,audio/ogg,audio/mp4,audio/mpeg,audio/wav"
                  style={{ display: 'none' }}
                  disabled={isTranscribing}
                  onChange={handleAudioUpload}
                />
              </label>
              {sttError && <small className="form-error-banner" role="alert" style={{ margin: 0 }}>{sttError}</small>}
            </div>
          </div>

          <DynamicPolicyFields
            language={language}
            policyState={policyState}
            onRetryPolicy={onRetryPolicy}
            hasDepartmentAndCategory={Boolean(formData.category && formData.subCategory)}
            selectedCategory={resolvedPolicyCategory}
            selectedCategoryId={resolvedPolicyCategory?.categoryId || ''}
            onSelectCategoryId={onSelectPolicyCategoryId}
            taluka={policyTaluka}
            onChangeTaluka={onChangePolicyTaluka}
            talukaError={policyTalukaError}
            answers={policyAnswers}
            fieldErrors={policyFieldErrors}
            onChangeAnswer={onChangePolicyAnswer}
          />

          {documentUploadEnabled ? (
            <PhotoAttachment
              labels={t.register.attachments}
              attachments={attachments}
              errorKeys={attachmentErrorKeys}
              onAddFiles={onAddAttachments}
              onRemoveFile={onRemoveAttachment}
            />
          ) : (
            <div
              className="field-hint"
              role="status"
              style={{ padding: '12px', border: '1px solid #cbd5e1', borderRadius: '8px', marginBottom: '12px' }}
            >
              Document attachments are temporarily unavailable. You can continue submitting your complaint without attachments.
            </div>
          )}

          {formErrorKey && (
            <p className="form-error-banner" role="alert">{t.register.validation[formErrorKey]}</p>
          )}
          {apiErrorMsg && (
            <p className="form-error-banner" role="alert">{apiErrorMsg}</p>
          )}

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="primary-btn" onClick={handleReview} disabled={isSubmitting}>
              {isSubmitting ? 'Saving Draft...' : t.register.submitButton}
            </button>
            {aiCapabilities.guruAiEnabled ? (
              <button
                type="button"
                className="auth-secondary-btn"
                onClick={handleAnalyseWithGuru}
                disabled={guruAiState.status === 'loading'}
              >
                {guruAiState.status === 'loading' ? 'GURU AI is analysing your complaint...' : 'Analyse with GURU AI'}
              </button>
            ) : (
              <span className="field-hint">
                GURU AI classification is currently disabled; manual complaint submission is active.
              </span>
            )}
          </div>

          {guruAiState.status === 'loading' && (
            <div className="field-hint" role="status" style={{ marginTop: '12px', padding: '12px', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
              GURU AI is analysing your complaint...
            </div>
          )}

          {guruAiState.status === 'error' && (
            <div className="form-error-banner" role="alert" style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span>{guruAiState.error}</span>
              <button type="button" className="auth-secondary-btn" onClick={handleAnalyseWithGuru}>
                Retry
              </button>
            </div>
          )}

          {guruAiState.status === 'success' && guruAiState.result && (
            <div className="review-panel" style={{ marginTop: '14px' }} role="region" aria-label="GURU AI Classification Result">
              <h3 style={{ marginTop: 0 }}>GURU AI Classification</h3>
              <p style={{ marginBottom: '8px', fontSize: '0.9rem' }}>
                AI analysis completed successfully ({guruAiState.result.spaceUrl || 'Vidhit10/guru-jana-seva-api'}).
              </p>
              {guruAiState.result.classification && typeof guruAiState.result.classification === 'object' && !Array.isArray(guruAiState.result.classification) ? (
                <div className="review-details">
                  {Object.entries(guruAiState.result.classification).map(([key, val]) => (
                    <p key={key}>
                      <strong>{key.replaceAll('_', ' ')}:</strong>{' '}
                      {typeof val === 'object' && val !== null ? JSON.stringify(val) : String(val)}
                    </p>
                  ))}
                </div>
              ) : (
                <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
                  {typeof guruAiState.result.classification === 'string'
                    ? guruAiState.result.classification
                    : JSON.stringify(guruAiState.result.classification, null, 2)}
                </pre>
              )}
              {guruAiState.result.mappedRecommendation?.departmentCode && (
                <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span>
                    <strong>Verified Department Match:</strong>{' '}
                    {guruAiState.result.mappedRecommendation.departmentName || guruAiState.result.mappedRecommendation.departmentCode}
                    {guruAiState.result.mappedRecommendation.severity ? ` (${guruAiState.result.mappedRecommendation.severity})` : ''}
                  </span>
                  <button
                    type="button"
                    className="auth-secondary-btn"
                    onClick={() => {
                      const rec = guruAiState.result.mappedRecommendation;
                      setFormData((prev) => ({
                        ...prev,
                        category: rec.departmentCode || prev.category,
                        subCategory: rec.categoryCode || prev.subCategory
                      }));
                    }}
                  >
                    Apply Verified Suggestion
                  </button>
                </div>
              )}
            </div>
          )}
        </form>

        {showReview && (
          <div className="review-panel">
            <h2>{t.register.review.heading}</h2>
            <p>{t.register.review.subtitle}</p>

            <div className="review-details">
              <p><strong>Draft ID:</strong> {draftState?.draftId || 'Pending'}</p>
              <p><strong>{t.register.review.labels.fullName}</strong> {formData.fullName}</p>
              <p><strong>{t.register.review.labels.mobile}</strong> {formData.mobile}</p>
              <p><strong>{t.register.review.labels.department}</strong> {selectedDepartmentLabel || formData.category}</p>
              <p><strong>{t.register.review.labels.subCategory}</strong> {selectedSubCategoryLabel || formData.subCategory}</p>
              <p><strong>{t.register.review.labels.location}</strong> {formData.location}</p>
              <p><strong>{t.register.review.labels.description}</strong> {formData.description}</p>
              {policyState?.data?.active && (policyTaluka || applicablePolicyFields.length > 0) && (
                <>
                  <p>
                    <strong>{policyCopy.talukaLabel}:</strong>{' '}
                    {policyTaluka || policyCopy.reviewNotProvided}
                  </p>
                  {resolvedPolicyCategory && (
                    <p>
                      <strong>{policyCopy.categoryLabel}:</strong>{' '}
                      {resolvedPolicyCategory.categoryId} — {resolvedPolicyCategory.subcategory || resolvedPolicyCategory.category}
                    </p>
                  )}
                  {applicablePolicyFields.map((field) => (
                    <p key={field.fieldId}>
                      <strong>{field.prompt}:</strong>{' '}
                      {formatPolicyAnswerDisplay(field, policyAnswers[field.fieldId], language)}
                    </p>
                  ))}
                </>
              )}
              <p><strong>{t.register.review.labels.attachments}</strong> {attachments.length > 0 ? `${attachments.length} file(s)` : t.register.review.noAttachments}</p>
              {attachments.length > 0 && (
                <ul className="review-photo-list">
                  {attachments.map((item) => (
                    <li key={item.id} className="review-photo-item">
                      {item.previewUrl && <img src={item.previewUrl} alt={item.name} className="review-photo-thumb" />}
                      <div className="review-photo-meta">
                        <span className="photo-name">{item.name}</span>
                        <span className="photo-size">{formatFileSize(item.size)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {safetyReview?.requiresHumanReview && (
              <div className="auth-backend-banner" role="status" style={{ marginTop: '12px' }}>
                <strong>!</strong>
                <span>
                  Human Review Required ({safetyReview.sensitivityLevel}): {(safetyReview.reasons || []).join(' ')}
                </span>
              </div>
            )}

            {duplicateCandidates.length > 0 && (
              <div className="auth-backend-banner is-duplicate-advisory" role="status" style={{ marginTop: '12px' }}>
                <p><strong>Possible Duplicate / Similar Cases (Advisory):</strong></p>
                <ul>
                  {duplicateCandidates.map((cand) => (
                    <li key={cand.referenceId}>
                      {cand.referenceId} — {cand.departmentCode} (similarity: {Math.round((cand.similarity || 0) * 100)}%)
                    </li>
                  ))}
                </ul>
                <label className="duplicate-ack-label">
                  <input
                    type="checkbox"
                    checked={acknowledgeDuplicate}
                    onChange={(e) => setAcknowledgeDuplicate(e.target.checked)}
                  />
                  <span>I acknowledge these similar cases and still want to submit my own complaint.</span>
                </label>
              </div>
            )}

            {!isCitizen && (
              <div className="auth-form" style={{ marginTop: '16px' }}>
                <h4>Citizen Sign In Required to Submit</h4>
                <p className="field-hint">
                  Sign in with your registered mobile/email and password (or create a citizen account) to claim this draft and confirm submission.
                </p>
                <div className="auth-actions-row">
                  <button type="button" className="primary-btn" onClick={onLoginForDraft}>
                    Sign In / Sign Up to Confirm
                  </button>
                </div>
              </div>
            )}

            {apiErrorMsg && (
              <p className="form-error-banner" role="alert" style={{ marginTop: '12px' }}>
                {apiErrorMsg}
              </p>
            )}

            <div className="review-actions" style={{ marginTop: '16px' }}>
              <button type="button" className="secondary-btn" onClick={() => setShowReview(false)} disabled={isSubmitting}>
                {t.register.review.editButton}
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={onConfirmComplaint}
                disabled={isSubmitting || !isCitizen || (duplicateCandidates.length > 0 && !acknowledgeDuplicate) || Boolean(submissionResult?.referenceId)}
              >
                {isSubmitting ? 'Submitting...' : submissionResult?.referenceId ? 'Submitted' : t.register.review.confirmButton}
              </button>
            </div>

            {submissionResult?.referenceId && (
              <div className="review-panel" role="status" style={{ marginTop: '16px', borderLeft: '4px solid #15803d' }}>
                <h3>Complaint Submitted Successfully</h3>
                <p>Your complaint has been saved permanently in the municipal grievance database.</p>
                <div className="review-details">
                  <p><strong>Official Reference ID:</strong> <code>{submissionResult.referenceId}</code></p>
                  <p><strong>Status:</strong> {submissionResult.status}</p>
                  <p><strong>Human Review Status:</strong> {submissionResult.humanReviewStatus}</p>
                  {submissionResult.confirmedAt && (
                    <p><strong>Submitted At:</strong> {submissionResult.confirmedAt}</p>
                  )}
                  {policySaveState?.status === 'saving' && (
                    <p role="status"><strong>{policyCopy.reviewTitle}:</strong> {policyCopy.policySavePending}</p>
                  )}
                  {policySaveState?.status === 'saved' && (
                    <p role="status" style={{ color: '#166534' }}>
                      <strong>{policyCopy.reviewTitle}:</strong> {policyCopy.policySaveSuccess}
                      {policySaveState.result?.effectiveSlaDays != null
                        ? ` (${policySaveState.result.effectiveSlaDays} ${policyCopy.daysUnit})`
                        : ''}
                    </p>
                  )}
                  {policySaveState?.status === 'error' && (
                    <div className="form-error-banner" role="alert" style={{ marginTop: '8px' }}>
                      <p style={{ margin: '0 0 8px' }}>
                        {policyCopy.policySaveError}{' '}
                        {policySaveState.error ? `(${policySaveState.error})` : ''}
                      </p>
                      {typeof onRetryPolicyAnswers === 'function' && (
                        <button
                          type="button"
                          className="tracking-clear-btn"
                          onClick={onRetryPolicyAnswers}
                        >
                          {policyCopy.policyRetrySave}
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <div className="review-actions" style={{ marginTop: '12px' }}>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => onTrackSubmittedComplaint && onTrackSubmittedComplaint(submissionResult.referenceId)}
                  >
                    Track This Complaint →
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => onStartNewComplaint && onStartNewComplaint()}
                  >
                    Register Another Complaint
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
