import React from 'react';

/**
 * Independent floating horizontal greeting strip positioned beside the Guru AI
 * human mascot. Renders ONLY "नमस्ते 🙏" with a white/golden-yellow theme.
 * Must remain a separate UI element from the mascot artwork and never intercept clicks.
 */
export default function NamasteGreetingStrip({ visible = false }) {
  return (
    <div
      className={`ai-greeting-strip${visible ? ' is-visible' : ''}`}
      role="tooltip"
      aria-hidden={!visible}
    >
      <span className="ai-greeting-hi">नमस्ते 🙏</span>
    </div>
  );
}
