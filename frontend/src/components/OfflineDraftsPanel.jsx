import React from 'react';
import { getOfflineCopy } from '../offline/offlineCopy.js';
import { SYNC_STATES } from '../offline/syncEngine.js';

export default function OfflineDraftsPanel({
  language = 'English',
  drafts = [],
  isSyncing = false,
  onSyncAll,
  onResumeDraft,
  onRetryDraft,
  onDiscardDraft,
  onSignInToSync,
  onKeepLocalVersion,
  onLoadServerVersion,
}) {
  if (!Array.isArray(drafts) || drafts.length === 0) return null;
  const copy = getOfflineCopy(language);

  return (
    <section className="nwcmc-offline-panel" aria-label={copy.panelTitle}>
      <div className="nwcmc-offline-panel-header">
        <div>
          <h3>{copy.panelTitle}</h3>
          <p>{copy.panelSubtitle}</p>
        </div>
        {typeof onSyncAll === 'function' && (
          <button
            type="button"
            className="secondary-btn nwcmc-offline-sync-btn"
            onClick={onSyncAll}
            disabled={isSyncing}
          >
            {isSyncing ? copy.syncingBtn : copy.syncNowBtn}
          </button>
        )}
      </div>

      <ul className="nwcmc-offline-list">
        {drafts.map((item) => {
          const stateLabel = copy.states[item.state] || item.state;
          const errorText = item.lastErrorCode
            ? (copy.errors[item.lastErrorCode] || copy.errors.DEFAULT)
            : '';
          const photoCount = Array.isArray(item.attachments) ? item.attachments.length : 0;
          const title = item.formData?.description
            ? `${item.formData.description.slice(0, 72)}${item.formData.description.length > 72 ? '…' : ''}`
            : (item.formData?.subCategory || item.formData?.category || 'Draft');
          const savedTime = item.updatedAt ? new Date(item.updatedAt).toLocaleString() : '';

          return (
            <li key={item.localId} className={`nwcmc-offline-item is-${item.state}`}>
              <div className="nwcmc-offline-item-main">
                <div className="nwcmc-offline-item-title-row">
                  <strong>{title}</strong>
                  <span className={`nwcmc-offline-badge is-${item.state}`}>{stateLabel}</span>
                </div>
                <div className="nwcmc-offline-meta">
                  {savedTime && <span>{copy.savedAtPrefix} {savedTime}</span>}
                  {photoCount > 0 && <span>{copy.attachmentsSuffix(photoCount)}</span>}
                  {item.attemptCount > 0 && <span>{copy.attemptsPrefix} {item.attemptCount}</span>}
                  {item.referenceId && (
                    <span className="nwcmc-offline-ref">
                      {copy.referencePrefix} <code>{item.referenceId}</code>
                    </span>
                  )}
                </div>
                {errorText && (
                  <p className="nwcmc-offline-error" role="alert">{errorText}</p>
                )}
              </div>

              <div className="nwcmc-offline-actions">
                {item.state !== SYNC_STATES.SYNCED && typeof onResumeDraft === 'function' && (
                  <button
                    type="button"
                    className="tracking-clear-btn"
                    onClick={() => onResumeDraft(item)}
                  >
                    {copy.resumeBtn}
                  </button>
                )}
                {item.state === SYNC_STATES.NEEDS_AUTH && typeof onSignInToSync === 'function' && (
                  <button
                    type="button"
                    className="primary-btn nwcmc-offline-action-btn"
                    onClick={onSignInToSync}
                  >
                    {copy.signInAgainBtn}
                  </button>
                )}
                {item.state === SYNC_STATES.CONFLICT && item.draftId && (
                  <>
                    {typeof onLoadServerVersion === 'function' && (
                      <button
                        type="button"
                        className="secondary-btn nwcmc-offline-action-btn"
                        onClick={() => onLoadServerVersion(item)}
                      >
                        {copy.loadServerBtn}
                      </button>
                    )}
                    {typeof onKeepLocalVersion === 'function' && (
                      <button
                        type="button"
                        className="primary-btn nwcmc-offline-action-btn"
                        onClick={() => onKeepLocalVersion(item)}
                      >
                        {copy.overwriteLocalBtn}
                      </button>
                    )}
                  </>
                )}
                {(item.state === SYNC_STATES.FAILED_RETRYABLE || item.state === SYNC_STATES.QUEUED_SYNC) &&
                  typeof onRetryDraft === 'function' && (
                    <button
                      type="button"
                      className="secondary-btn nwcmc-offline-action-btn"
                      onClick={() => onRetryDraft(item)}
                      disabled={isSyncing}
                    >
                      {copy.retryBtn}
                    </button>
                  )}
                {typeof onDiscardDraft === 'function' && (
                  <button
                    type="button"
                    className="tracking-clear-btn"
                    onClick={() => onDiscardDraft(item)}
                  >
                    {copy.discardBtn}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
