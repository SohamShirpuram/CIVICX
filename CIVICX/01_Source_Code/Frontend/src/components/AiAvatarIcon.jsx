import React, { useState } from 'react';

export const GURU_HUMAN_MASCOT_SRC = '/images/guru-human-mascot.png';

/**
 * Guru AI friendly 3D human cartoon Namaste assistant avatar.
 * Renders the transparent cutout at /images/guru-human-mascot.png with
 * white & warm golden-yellow reactive aura states:
 * 'idle' | 'welcome' | 'listening' | 'thinking' | 'speaking'.
 */
export default function AiAvatarIcon({
  size = 48,
  state = 'idle',
  className = '',
  alt = 'Guru AI assistant greeting with Namaste',
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <span
      className={`ai-mascot-frame is-${state} ${className}`.trim()}
      style={{ width: size, height: size }}
    >
      <span className="ai-mascot-halo" aria-hidden="true" />
      <span className="ai-mascot-spinner" aria-hidden="true" />
      {imgFailed ? (
        <svg
          width={Math.round(size * 0.78)}
          height={Math.round(size * 0.78)}
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="32" cy="23" r="11" fill="#fde68a" stroke="#eab308" strokeWidth="1.8" />
          <path d="M14 54c2-11 9-17 18-17s16 6 18 17" fill="#ffffff" stroke="#eab308" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      ) : (
        <img
          src={GURU_HUMAN_MASCOT_SRC}
          alt={alt}
          width={size}
          height={size}
          className="ai-mascot-img"
          loading="eager"
          decoding="async"
          draggable="false"
          onError={() => setImgFailed(true)}
        />
      )}
    </span>
  );
}
