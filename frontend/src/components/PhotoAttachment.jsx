import React, { useRef, useState } from 'react';

export const MAX_PHOTO_COUNT = 5;
export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024;
export const SUPPORTED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp'
]);
const SUPPORTED_EXTENSION_RE = /\.(jpe?g|png|webp)$/i;
const ACCEPT_IMAGE_ATTR = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Validates incoming image files against format, size, and max-count rules.
 * Returns accepted files up to the remaining slots and deduplicated error keys.
 */
export function validatePhotoFiles(fileList, currentCount = 0) {
  const files = Array.from(fileList || []);
  const acceptedFiles = [];
  const errorKeySet = new Set();

  for (const file of files) {
    const type = (file?.type || '').toLowerCase();
    const name = file?.name || '';
    const hasValidMime = !type || SUPPORTED_IMAGE_TYPES.has(type);
    const hasValidExtension = SUPPORTED_EXTENSION_RE.test(name);

    if (!hasValidMime || !hasValidExtension) {
      errorKeySet.add('invalidType');
      continue;
    }

    if (typeof file.size === 'number' && file.size > MAX_PHOTO_SIZE_BYTES) {
      errorKeySet.add('fileTooLarge');
      continue;
    }

    if (currentCount + acceptedFiles.length >= MAX_PHOTO_COUNT) {
      errorKeySet.add('maxCount');
      continue;
    }

    acceptedFiles.push(file);
  }

  return {
    acceptedFiles,
    errorKeys: Array.from(errorKeySet)
  };
}

/**
 * Accessible, responsive local photo attachment selector supporting camera capture
 * (capture="environment") and multi-image gallery selection.
 */
export default function PhotoAttachment({
  labels,
  attachments,
  errorKeys,
  onAddFiles,
  onRemoveFile
}) {
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const isLimitReached = attachments.length >= MAX_PHOTO_COUNT;

  const handleInputChange = (event) => {
    if (event.target.files && event.target.files.length > 0) {
      onAddFiles(event.target.files);
    }
    event.target.value = '';
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      onAddFiles(event.dataTransfer.files);
    }
  };

  const counterText = labels.counterTemplate.replace(
    '{count}',
    String(attachments.length)
  );

  return (
    <div className="form-group">
      <div className="photo-label-row">
        <label htmlFor="photoGalleryUpload">{labels.label}</label>
        <span className="photo-count-badge">{counterText}</span>
      </div>

      <div
        className={`photo-upload-box${isDragging ? ' dragging' : ''}${isLimitReached ? ' limit-reached' : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <input
          ref={cameraInputRef}
          id="photoCameraUpload"
          type="file"
          className="photo-file-input"
          accept={ACCEPT_IMAGE_ATTR}
          capture="environment"
          aria-label={labels.takePhotoButton}
          disabled={isLimitReached}
          onChange={handleInputChange}
        />

        <input
          ref={galleryInputRef}
          id="photoGalleryUpload"
          type="file"
          className="photo-file-input"
          accept={ACCEPT_IMAGE_ATTR}
          multiple
          aria-label={labels.chooseGalleryButton}
          disabled={isLimitReached}
          onChange={handleInputChange}
        />

        <div className="photo-upload-content">
          <div className="photo-action-buttons">
            <button
              type="button"
              className="photo-upload-btn photo-camera-btn"
              aria-describedby="photoUploadHint"
              disabled={isLimitReached}
              onClick={() => cameraInputRef.current?.click()}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              <span>{labels.takePhotoButton}</span>
            </button>

            <button
              type="button"
              className="photo-upload-btn photo-gallery-btn"
              aria-describedby="photoUploadHint"
              disabled={isLimitReached}
              onClick={() => galleryInputRef.current?.click()}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <span>{labels.chooseGalleryButton}</span>
            </button>
          </div>

          <p className="photo-drop-text">
            {isLimitReached ? labels.limitReachedHint : labels.dropHint}
          </p>
        </div>
      </div>

      <small id="photoUploadHint" className="field-hint">
        {labels.hint}
      </small>
      <small className="field-hint photo-camera-note">
        {labels.desktopCameraNote}
      </small>

      {errorKeys.length > 0 && (
        <div className="form-error-banner photo-error-list" role="alert">
          {errorKeys.map((key) => (
            <p key={key}>{labels.errors[key]}</p>
          ))}
        </div>
      )}

      {attachments.length > 0 && (
        <ul className="photo-preview-grid" aria-label={labels.previewListLabel}>
          {attachments.map((item) => (
            <li key={item.id} className="photo-preview-card">
              <div className="photo-thumb-wrap">
                {item.previewUrl ? (
                  <img
                    src={item.previewUrl}
                    alt={item.name}
                    className="photo-thumb"
                  />
                ) : (
                  <span className="photo-thumb-fallback" aria-hidden="true">
                    IMG
                  </span>
                )}
              </div>

              <div className="photo-meta">
                <span className="photo-name" title={item.name}>
                  {item.name}
                </span>
                <span className="photo-size">{formatFileSize(item.size)}</span>
              </div>

              <button
                type="button"
                className="photo-remove-btn"
                aria-label={`${labels.removeAriaPrefix} ${item.name}`}
                onClick={() => onRemoveFile(item.id)}
              >
                {labels.removeButton}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
