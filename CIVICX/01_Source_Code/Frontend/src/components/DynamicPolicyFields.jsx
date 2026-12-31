import React, { useMemo } from 'react';
import DepartmentSelect from './DepartmentSelect.jsx';
import {
  buildPolicyCategoryOptions,
  buildTalukaOptions,
  formatPolicyTemplate,
  getApplicablePolicyFields,
  getPolicyUiText,
  parseEnumConstraint,
  parseIntegerConstraint,
  resolvePolicyErrorMessage
} from '../services/policyForm.js';

export default function DynamicPolicyFields({
  language = 'English',
  policyState,
  onRetryPolicy,
  hasDepartmentAndCategory = false,
  selectedCategory = null,
  selectedCategoryId = '',
  onSelectCategoryId,
  taluka = '',
  onChangeTaluka,
  talukaError = '',
  answers = {},
  fieldErrors = {},
  onChangeAnswer
}) {
  const copy = getPolicyUiText(language);
  const policy = policyState?.data || null;

  const talukaOptions = useMemo(() => buildTalukaOptions(policy), [policy]);
  const categoryOptions = useMemo(() => buildPolicyCategoryOptions(policy), [policy]);
  const applicableFields = useMemo(
    () => getApplicablePolicyFields(policy, selectedCategory),
    [policy, selectedCategory]
  );

  return (
    <div className="policy-dynamic-section" aria-live="polite">
      <div className="policy-dynamic-header">
        <div>
          <h3 className="policy-dynamic-title">{copy.sectionTitle}</h3>
          <p className="field-hint" style={{ margin: '2px 0 0' }}>{copy.sectionSubtitle}</p>
        </div>
        {policyState?.status === 'ready' && policy?.active && policy?.versionLabel && (
          <span className="policy-version-badge">
            {copy.activePolicyBadge}: {policy.versionLabel}
            {policy.revisionNumber != null ? ` (Rev ${policy.revisionNumber})` : ''}
          </span>
        )}
      </div>

      {policyState?.status === 'loading' && (
        <p className="field-hint" role="status">{copy.loadingText}</p>
      )}

      {policyState?.status === 'error' && (
        <div className="auth-backend-banner is-duplicate-advisory" role="alert" style={{ marginBottom: 0 }}>
          <p>{copy.errorText}</p>
          {typeof onRetryPolicy === 'function' && (
            <div>
              <button type="button" className="tracking-clear-btn" onClick={onRetryPolicy}>
                {copy.retryBtn}
              </button>
            </div>
          )}
        </div>
      )}

      {policyState?.status === 'ready' && !policy?.active && (
        <p className="field-hint" role="status">{copy.inactiveText}</p>
      )}

      {policyState?.status === 'ready' && policy?.active && (
        <>
          <div className="form-grid">
            {talukaOptions.length > 0 && (
              <div className="form-group">
                <label htmlFor="policyTaluka">{copy.talukaLabel}</label>
                <DepartmentSelect
                  id="policyTaluka"
                  options={talukaOptions}
                  value={taluka}
                  onChange={onChangeTaluka}
                  placeholder={copy.talukaPlaceholder}
                  emptyMessage={copy.talukaEmpty}
                  clearLabel={copy.talukaClearLabel}
                  toggleLabel={copy.talukaToggleLabel}
                />
                <small className="field-hint">{copy.talukaHint}</small>
                {talukaError && (
                  <small className="form-error-banner" role="alert" style={{ margin: 0 }}>
                    {resolvePolicyErrorMessage(talukaError, language)}
                  </small>
                )}
              </div>
            )}

            {categoryOptions.length > 0 && (
              <div className="form-group">
                <label htmlFor="policyCategory">{copy.categoryLabel}</label>
                <DepartmentSelect
                  id="policyCategory"
                  options={categoryOptions}
                  value={selectedCategoryId}
                  onChange={onSelectCategoryId}
                  placeholder={copy.categoryPlaceholder}
                  emptyMessage={copy.categoryEmpty}
                  clearLabel={copy.categoryClearLabel}
                  toggleLabel={copy.categoryToggleLabel}
                />
                <small className="field-hint">{copy.categoryHint}</small>
              </div>
            )}
          </div>

          {selectedCategory && (
            <div className="policy-meta-bar" role="status">
              <span>
                <strong>{copy.slaLabel}:</strong>{' '}
                {selectedCategory.slaDays != null ? `${selectedCategory.slaDays} ${copy.daysUnit}` : '—'}
              </span>
              {selectedCategory.evidenceMode && (
                <span>
                  <strong>{copy.evidenceLabel}:</strong> {selectedCategory.evidenceMode}
                </span>
              )}
            </div>
          )}

          {!hasDepartmentAndCategory && !selectedCategory && (
            <p className="field-hint">{copy.selectDepartmentFirst}</p>
          )}

          {(hasDepartmentAndCategory || selectedCategory) && applicableFields.length === 0 && (
            <p className="field-hint">{copy.noApplicableFields}</p>
          )}

          {applicableFields.length > 0 && (
            <div className="form-grid" style={{ marginTop: '4px' }}>
              {applicableFields.map((field) => {
                const inputId = `policy-field-${field.fieldId}`;
                const errorId = `${inputId}-error`;
                const errorMsg = resolvePolicyErrorMessage(fieldErrors[field.fieldId], language);
                const value = answers[field.fieldId] ?? '';
                const range = field.fieldType === 'integer' ? parseIntegerConstraint(field.constraint) : null;
                const enumChoices = field.fieldType === 'enum' ? parseEnumConstraint(field.constraint) : [];

                return (
                  <div className="form-group" key={field.fieldId}>
                    <label htmlFor={inputId}>
                      {field.prompt}{' '}
                      <span className="policy-required-tag">* {copy.requiredTag}</span>
                    </label>

                    {field.fieldType === 'integer' ? (
                      <>
                        <input
                          id={inputId}
                          type="number"
                          step="1"
                          inputMode="numeric"
                          min={range ? range.min : undefined}
                          max={range ? range.max : undefined}
                          value={value}
                          aria-required="true"
                          aria-invalid={Boolean(errorMsg)}
                          aria-describedby={errorMsg ? errorId : undefined}
                          onChange={(e) => onChangeAnswer(field.fieldId, e.target.value)}
                        />
                        {range && (
                          <small className="field-hint">
                            {formatPolicyTemplate(copy.rangeHint, range)}
                          </small>
                        )}
                      </>
                    ) : field.fieldType === 'boolean' ? (
                      <select
                        id={inputId}
                        value={value === true ? 'true' : value === false ? 'false' : String(value)}
                        aria-required="true"
                        aria-invalid={Boolean(errorMsg)}
                        aria-describedby={errorMsg ? errorId : undefined}
                        onChange={(e) => onChangeAnswer(field.fieldId, e.target.value)}
                      >
                        <option value="">{copy.chooseOption}</option>
                        <option value="true">{copy.yesOption}</option>
                        <option value="false">{copy.noOption}</option>
                      </select>
                    ) : field.fieldType === 'enum' ? (
                      <select
                        id={inputId}
                        value={String(value)}
                        aria-required="true"
                        aria-invalid={Boolean(errorMsg)}
                        aria-describedby={errorMsg ? errorId : undefined}
                        onChange={(e) => onChangeAnswer(field.fieldId, e.target.value)}
                      >
                        <option value="">{copy.chooseOption}</option>
                        {enumChoices.map((choice) => (
                          <option key={choice} value={choice}>
                            {choice}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={inputId}
                        type="text"
                        maxLength={1000}
                        value={String(value)}
                        aria-required="true"
                        aria-invalid={Boolean(errorMsg)}
                        aria-describedby={errorMsg ? errorId : undefined}
                        onChange={(e) => onChangeAnswer(field.fieldId, e.target.value)}
                      />
                    )}

                    {errorMsg && (
                      <small id={errorId} className="form-error-banner" role="alert" style={{ margin: 0 }}>
                        {errorMsg}
                      </small>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
