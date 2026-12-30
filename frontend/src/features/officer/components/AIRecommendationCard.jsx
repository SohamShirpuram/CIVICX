import React from 'react';
import { SparkleIcon } from './Icons.jsx';
import PriorityBadge from './PriorityBadge.jsx';

export default function AIRecommendationCard({
  aiAnalysis,
  policyDecision = null,
  ragData = null,
  ragLoading = false,
  ragError = '',
  onRetryRag = null,
}) {
  const effectivePolicy = ragData?.policyDecision || policyDecision || null;
  if (!aiAnalysis && !effectivePolicy && !ragLoading && !ragError) return null;

  const confidencePct = typeof effectivePolicy?.confidence === 'number'
    ? Math.round(effectivePolicy.confidence * 100)
    : (typeof aiAnalysis?.confidence === 'number' ? aiAnalysis.confidence : null);
  const thresholdPct = typeof effectivePolicy?.confidenceThreshold === 'number'
    ? Math.round(effectivePolicy.confidenceThreshold * 100)
    : 75;
  const reviewReasons = Array.isArray(effectivePolicy?.humanReviewReasons) && effectivePolicy.humanReviewReasons.length > 0
    ? effectivePolicy.humanReviewReasons
    : (Array.isArray(aiAnalysis?.missingInformation) ? aiAnalysis.missingInformation : []);
  const appliedRules = Array.isArray(effectivePolicy?.appliedRules) ? effectivePolicy.appliedRules : [];
  const similarCases = Array.isArray(ragData?.similarCases) ? ragData.similarCases : [];
  const suggestedResolution = ragData?.suggestedResolution || null;

  return (
    <section className="officer-card ai-card" aria-label="AI Policy & RAG Recommendations">
      <div className="officer-card-header" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <SparkleIcon />
          <h3 className="officer-card-title">AI Policy &amp; Case Memory</h3>
        </div>
        <span className="gov-badge badge-in_progress">Advisory Only</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Status & safety indicators */}
        {effectivePolicy && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <span className={`gov-badge ${effectivePolicy.sensitive ? 'badge-rejected' : 'badge-resolved'}`}>
              {effectivePolicy.sensitive ? 'Sensitive Case' : 'Standard Case'}
            </span>
            {effectivePolicy.identityHiding && (
              <span className="gov-badge badge-pending">Identity Hidden</span>
            )}
            <span className={`gov-badge ${effectivePolicy.requiresHumanReview ? 'badge-pending' : 'badge-in_progress'}`}>
              {effectivePolicy.requiresHumanReview ? 'Human Review Required' : 'Standard Routing'}
            </span>
            {effectivePolicy.policyVersionLabel && (
              <span className="gov-badge badge-in_progress">
                Policy {effectivePolicy.policyVersionLabel}
                {effectivePolicy.policyRevisionNumber != null ? ` rev ${effectivePolicy.policyRevisionNumber}` : ''}
              </span>
            )}
            {effectivePolicy.localRuleApplied && (
              <span className="gov-badge badge-pending">
                Taluka Rule: {effectivePolicy.taluka}
              </span>
            )}
          </div>
        )}

        {/* Active / Historical runtime policy details */}
        {effectivePolicy && (effectivePolicy.evidenceMode || effectivePolicy.escalationHours) && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <div className="meta-item-label">Evidence Mode</div>
              <div className="meta-item-value" style={{ fontSize: '0.84rem' }}>
                {effectivePolicy.evidenceMode || 'Standard (V1/V2)'}
              </div>
            </div>
            <div>
              <div className="meta-item-label">Escalation Window</div>
              <div className="meta-item-value" style={{ fontSize: '0.84rem' }}>
                {effectivePolicy.escalationHours ? `${effectivePolicy.escalationHours} hrs` : '24|12 hrs'}
              </div>
            </div>
          </div>
        )}

        {/* Official category master routing metadata */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <div className="meta-item-label">Official Category</div>
            <div className="meta-item-value" style={{ fontSize: '0.88rem' }}>
              {effectivePolicy?.categoryId ? `${effectivePolicy.categoryId} — ` : ''}
              {effectivePolicy?.subcategory || aiAnalysis?.suggestedCategory || '—'}
            </div>
          </div>
          <div>
            <div className="meta-item-label">Policy SLA</div>
            <div className="meta-item-value" style={{ fontSize: '0.88rem' }}>
              {effectivePolicy?.slaDays != null ? `${effectivePolicy.slaDays} day(s)` : '—'}
            </div>
          </div>
        </div>

        <div>
          <div className="meta-item-label">Responsible Department</div>
          <div className="meta-item-value" style={{ fontSize: '0.88rem' }}>
            {effectivePolicy?.responsibleDepartmentId ? `${effectivePolicy.responsibleDepartmentId} — ` : ''}
            {effectivePolicy?.responsibleDepartmentName || aiAnalysis?.suggestedDepartment || '—'}
          </div>
          {effectivePolicy?.defaultAssignee && (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
              Default assignee: {effectivePolicy.defaultAssignee}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="meta-item-label">Severity</div>
            <div style={{ marginTop: 4 }}>
              <PriorityBadge priority={aiAnalysis?.severity || effectivePolicy?.defaultPriority || 'Medium'} />
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="meta-item-label">AI Confidence</div>
            <div className="meta-item-value">
              {confidencePct != null ? `${confidencePct}%` : 'Unavailable'}
            </div>
          </div>
        </div>

        {confidencePct != null && (
          <div>
            <div className="confidence-bar-track" aria-label={`AI Confidence ${confidencePct}%`}>
              <div
                className="confidence-bar-fill"
                style={{ width: `${Math.min(100, Math.max(0, confidencePct))}%` }}
              />
            </div>
            {effectivePolicy?.lowConfidenceEscalated && (
              <div style={{ fontSize: '0.78rem', color: 'var(--gov-saffron, #b45309)', marginTop: 4, fontWeight: 600 }}>
                Below {thresholdPct}% threshold — escalated for human review (never discarded).
              </div>
            )}
          </div>
        )}

        {/* Safety policy invariants */}
        {effectivePolicy && (
          <div
            style={{
              padding: '8px 10px',
              borderRadius: 6,
              background: 'var(--bg-surface-alt)',
              fontSize: '0.78rem',
              color: 'var(--text-secondary)',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            <div><strong>Auto-Reject:</strong> Blocked by policy</div>
            <div><strong>Auto-Close:</strong> {effectivePolicy.autoCloseAllowed ? 'Eligible after 7d citizen window' : 'Blocked (sensitive / policy-protected)'}</div>
            <div><strong>Legal Liability Decisions:</strong> Prohibited (human authority only)</div>
          </div>
        )}

        {/* Human review reasons */}
        <div>
          <div className="meta-item-label">Human-Review Reasons</div>
          {reviewReasons.length > 0 ? (
            <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: '0.84rem', color: 'var(--text-primary)' }}>
              {reviewReasons.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <div style={{ fontSize: '0.84rem', color: 'var(--gov-green)', marginTop: 4 }}>
              No mandatory human-review triggers active.
            </div>
          )}
        </div>

        {/* Applied policy rules */}
        {appliedRules.length > 0 && (
          <div>
            <div className="meta-item-label" style={{ marginBottom: 4 }}>Applied Policy Rules</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {appliedRules.map((rule) => (
                <span
                  key={rule}
                  style={{
                    fontSize: '0.7rem',
                    padding: '2px 6px',
                    borderRadius: 4,
                    background: 'var(--bg-surface-alt)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  {rule}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* RAG Historical Case Memory */}
        <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 12, marginTop: 2 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <div className="meta-item-label" style={{ margin: 0 }}>Similar Historical Cases (RAG)</div>
            {ragData?.embeddingProvider && (
              <span
                style={{
                  fontSize: '0.68rem',
                  padding: '2px 6px',
                  borderRadius: 4,
                  background: ragData.productionSemanticEmbeddings ? 'var(--gov-green-soft, #e8f5ee)' : 'var(--bg-surface-alt)',
                  color: 'var(--text-secondary)',
                }}
                title={ragData.providerNote || ''}
              >
                {ragData.productionSemanticEmbeddings ? 'Semantic Embeddings' : 'Local Fallback Index'}
              </span>
            )}
          </div>

          {ragLoading ? (
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Searching historical case memory…
            </p>
          ) : ragError ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--gov-red)' }}>
              {ragError}
              {onRetryRag && (
                <button
                  type="button"
                  onClick={onRetryRag}
                  style={{ marginLeft: 8, textDecoration: 'underline', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 'inherit' }}
                >
                  Retry
                </button>
              )}
            </div>
          ) : (
            <>
              {suggestedResolution?.available && (
                <div
                  style={{
                    padding: '8px 10px',
                    marginBottom: 8,
                    borderRadius: 6,
                    background: 'var(--bg-surface-alt)',
                    borderLeft: '3px solid var(--gov-blue, #1d5b9e)',
                    fontSize: '0.82rem',
                  }}
                >
                  <div style={{ fontWeight: 700, marginBottom: 2 }}>
                    Suggested Resolution (Advisory Precedent)
                  </div>
                  <div>{suggestedResolution.suggestionText}</div>
                  {Array.isArray(suggestedResolution.sourceReferenceIds) && suggestedResolution.sourceReferenceIds.length > 0 && (
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 4 }}>
                      Sources: {suggestedResolution.sourceReferenceIds.join(', ')}
                    </div>
                  )}
                </div>
              )}

              {similarCases.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  No matching historical cases found in the indexed case memory.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {similarCases.map((match) => (
                    <div
                      key={match.grievanceId}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 6,
                        border: '1px solid var(--border-color)',
                        fontSize: '0.8rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                        <strong>{match.grievanceId}</strong>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.74rem' }}>
                          Sim {(match.similarityScore * 100).toFixed(1)}% • {match.status}
                        </span>
                      </div>
                      <div style={{ color: 'var(--text-primary)', marginBottom: 3 }}>
                        {match.complaintText}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        {match.retrievalExplanation}
                      </div>
                      {match.resolutionText && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 3 }}>
                          <strong>Past resolution:</strong> {match.resolutionText}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {ragData?.disclaimer && (
                <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: 8 }}>
                  {ragData.disclaimer}
                </div>
              )}
              {ragData?.productionSemanticEmbeddings === false && ragData?.providerNote && (
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  Note: {ragData.providerNote}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
