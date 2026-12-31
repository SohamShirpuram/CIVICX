import React, { useEffect, useRef, useState } from 'react';
import { getLangCode } from '../data/homepageContent.js';

const SIGNATURE_COPY = {
  en: {
    main: 'जय हिंद!',
    subtitle: 'A Digital Step Towards Better Governance',
    note: 'Nanded SevaSetu · Civic Service Commitment',
  },
  hi: {
    main: 'जय हिंद!',
    subtitle: 'बेहतर सुशासन की ओर एक डिजिटल कदम',
    note: 'नांदेड सेवासेतू · नागरिक सेवा संकल्प',
  },
  mr: {
    main: 'जय हिंद!',
    subtitle: 'उत्तम सुशासनाकडे एक डिजिटल पाऊल',
    note: 'नांदेड सेवासेतू · नागरी सेवा संकल्प',
  },
};

/**
 * Original decorative closing slogan rendered immediately above the footer.
 * Uses a restrained, one-time viewport-entry reveal animation with full
 * reduced-motion support. Does not imitate any real official's signature.
 */
export default function ClosingSignature({ language = 'English' }) {
  const sectionRef = useRef(null);
  const [revealed, setRevealed] = useState(false);
  const copy = SIGNATURE_COPY[getLangCode(language)] || SIGNATURE_COPY.en;

  useEffect(() => {
    if (typeof window === 'undefined') {
      setRevealed(true);
      return undefined;
    }
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver !== 'function') {
      setRevealed(true);
      return undefined;
    }
    const node = sectionRef.current;
    if (!node) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className={`ns-signature-section${revealed ? ' is-revealed' : ''}`}
      aria-label="Closing slogan"
    >
      <div className="ns-signature-inner">
        <div className="ns-signature-tricolor" aria-hidden="true">
          <span className="is-saffron" />
          <span className="is-white" />
          <span className="is-green" />
        </div>
        <p className="ns-signature-text">{copy.main}</p>
        <div className="ns-signature-flourish" aria-hidden="true" />
        <p className="ns-signature-subtitle">{copy.subtitle}</p>
        <span className="ns-signature-note">{copy.note}</span>
      </div>
    </section>
  );
}
