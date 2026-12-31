import React, { useState } from 'react';
import DepartmentSelect from './DepartmentSelect.jsx';
import DocumentVerificationSection from './DocumentVerificationSection.jsx';
import DynamicPolicyFields from './DynamicPolicyFields.jsx';
import OfflineDraftsPanel from './OfflineDraftsPanel.jsx';
import PhotoAttachment, { formatFileSize } from './PhotoAttachment.jsx';
import TalkToGuruPanel from './TalkToGuruPanel.jsx';
import { getApiErrorMessage, transcribeAudio } from '../api/citizenApi.js';
import { getOfflineCopy } from '../offline/offlineCopy.js';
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
  saveOnDevice = true,
  onToggleSaveOnDevice = null,
  offlineDrafts = [],
  isOfflineSyncing = false,
  offlineNotice = '',
  onSaveDraftOffline = null,
  onQueueConfirmOffline = null,
  onSyncOfflineDrafts = null,
  onResumeOfflineDraft = null,
  onRetryOfflineDraft = null,
  onDiscardOfflineDraft = null,
  onSignInToSync = null,
  onKeepLocalVersion = null,
  onLoadServerVersion = null,
  onNavigate
}) {
  const [sttError, setSttError] = useState('');
  const [isTranscribing, setIsTranscribing] = useState(false);

  const isCitizen = authSession?.role === 'ROLE_CITIZEN';
  const duplicateCandidates = draftState?.duplicateCandidates || [];
  const safetyReview = draftState?.safetyReview || null;
  const policyCopy = getPolicyUiText(language);
  const offlineCopy = getOfflineCopy(language);
  const isBrowserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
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

        <TalkToGuruPanel
          language={language}
          authSession={authSession}
          onNavigate={onNavigate}
          onApplyExtractedFields={(facts) => {
            setFormErrorKey('');
            setFormData((prev) => ({
              ...prev,
              description: facts.complaintDescription || prev.description,
              category: facts.candidateDepartmentCode || prev.category,
              subCategory: facts.candidateSubCategoryCode || prev.subCategory,
              location: facts.localityText || facts.landmarkText || prev.location,
            }));
          }}
        />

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

          <PhotoAttachment
            labels={t.register.attachments}
            attachments={attachments}
            errorKeys={attachmentErrorKeys}
            onAddFiles={onAddAttachments}
            onRemoveFile={onRemoveAttachment}
          />

          {isCitizen && (
            <DocumentVerificationSection
              language={language}
              applicantName={formData.fullName}
              location={formData.location}
            />
          )}

          {formErrorKey && (
            <p className="form-error-banner" role="alert">{t.register.validation[formErrorKey]}</p>
          )}
          {apiErrorMsg && (
            <p className="form-error-banner" role="alert">{apiErrorMsg}</p>
          )}
          {offlineNotice && (
            <p className="auth-backend-banner is-duplicate-advisory" role="status">{offlineNotice}</p>
          )}

          {isCitizen && (
            <div className="nwcmc-offline-optin">
              <label>
                <input
                  type="checkbox"
                  checked={saveOnDevice}
                  onChange={(e) => onToggleSaveOnDevice && onToggleSaveOnDevice(e.target.checked)}
                />
                <span>{offlineCopy.sharedDeviceOptIn}</span>
              </label>
              <small>{offlineCopy.sensitiveNotice}</small>
            </div>
          )}

          <div className="nwcmc-register-actions">
            <button type="button" className="primary-btn" onClick={handleReview} disabled={isSubmitting}>
              {isSubmitting ? 'Saving Draft...' : t.register.submitButton}
            </button>
            {isCitizen && saveOnDevice && typeof onSaveDraftOffline === 'function' && (
              <button
                type="button"
                className="secondary-btn"
                onClick={onSaveDraftOffline}
                disabled={isSubmitting}
              >
                {offlineCopy.saveDraftOfflineBtn}
              </button>
            )}
          </div>
        </form>

        {isCitizen && offlineDrafts.length > 0 && (
          <OfflineDraftsPanel
            language={language}
            drafts={offlineDrafts}
            isSyncing={isOfflineSyncing}
            onSyncAll={onSyncOfflineDrafts}
            onResumeDraft={onResumeOfflineDraft}
            onRetryDraft={onRetryOfflineDraft}
            onDiscardDraft={onDiscardOfflineDraft}
            onSignInToSync={onSignInToSync}
            onKeepLocalVersion={onKeepLocalVersion}
            onLoadServerVersion={onLoadServerVersion}
          />
        )}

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
              {isCitizen && saveOnDevice && isBrowserOffline && !submissionResult?.referenceId &&
                typeof onQueueConfirmOffline === 'function' && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={onQueueConfirmOffline}
                    disabled={isSubmitting || (duplicateCandidates.length > 0 && !acknowledgeDuplicate)}
                  >
                    {offlineCopy.queueConfirmBtn}
                  </button>
                )}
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
                  {submissionResult.guruAiAdvisory && (
                    <div
                      className="policy-dynamic-section"
                      role="status"
                      style={{ marginTop: '10px', padding: '12px' }}
                    >
                      <p style={{ margin: '0 0 6px' }}>
                        <strong>
                          {language === 'mr'
                            ? 'GURU AI सल्लागार वर्गीकरण:'
                            : language === 'hi'
                              ? 'GURU AI सलाहकार वर्गीकरण:'
                              : 'GURU AI Advisory Classification:'}
                        </strong>{' '}
                        <code>{submissionResult.guruAiAdvisory.status}</code>
                      </p>
                      {submissionResult.guruAiAdvisory.status === 'COMPLETED' ? (
                        <div style={{ fontSize: '13px', display: 'grid', gap: '4px' }}>
                          <p style={{ margin: 0 }}>
                            <strong>{language === 'mr' ? 'विभाग:' : language === 'hi' ? 'विभाग:' : 'Department:'}</strong>{' '}
                            {submissionResult.guruAiAdvisory.department || '—'}
                          </p>
                          <p style={{ margin: 0 }}>
                            <strong>{language === 'mr' ? 'श्रेणी:' : language === 'hi' ? 'श्रेणी:' : 'Category:'}</strong>{' '}
                            {submissionResult.guruAiAdvisory.category || '—'}
                          </p>
                          <p style={{ margin: 0 }}>
                            <strong>{language === 'mr' ? 'तीव्रता:' : language === 'hi' ? 'तीव्रता:' : 'Severity:'}</strong>{' '}
                            {submissionResult.guruAiAdvisory.severity || '—'}
                          </p>
                          <p style={{ margin: 0, color: '#475569' }}>
                            {language === 'mr'
                              ? 'टीप: हे केवळ AI सल्लागार विश्लेषण आहे. अधिकृत निर्णय महानगरपालिका नियमांनुसार घेतला जातो. (confidence / subcategory / intent उपलब्ध नाही)'
                              : language === 'hi'
                                ? 'नोट: यह केवल AI सलाहकार विश्लेषण है। आधिकारिक निर्णय नगर पालिका नियमों के अनुसार लिया जाता है। (confidence / subcategory / intent उपलब्ध नहीं)'
                                : 'Note: Advisory only. Official routing follows municipal policy. (Confidence, subcategory, and intent are not returned by /predict.)'}
                          </p>
                        </div>
                      ) : (
                        <p style={{ margin: 0, fontSize: '13px', color: '#475569' }}>
                          {language === 'mr'
                            ? 'तुमची तक्रार सुरक्षितपणे नोंदवली गेली आहे. AI विश्लेषण सध्या उपलब्ध नाही.'
                            : language === 'hi'
                              ? 'आपकी शिकायत सुरक्षित रूप से दर्ज हो गई है। AI विश्लेषण अभी उपलब्ध नहीं है।'
                              : 'Your complaint is safely saved. GURU AI analysis is currently unavailable or disabled.'}
                        </p>
                      )}
                    </div>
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
