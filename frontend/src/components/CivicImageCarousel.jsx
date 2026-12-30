import React, { useCallback, useEffect, useState } from 'react';

const AUTOPLAY_INTERVAL_MS = 4500;

// Genuine Nanded municipal and civic office photographs in frontend/public/images/.
const SLIDES = [
  {
    id: 'nanded-nwcmc-hq',
    src: '/images/nanded-nwcmc-hq.jpg',
    labels: {
      en: {
        alt: 'Nanded-Waghala City Municipal Corporation headquarters building in Nanded',
        caption: 'Nanded-Waghala City Municipal Corporation',
        sublabel: 'Municipal Headquarters, Nanded'
      },
      hi: {
        alt: 'नांदेड वाघाळा शहर महानगरपालिका मुख्य भवन, नांदेड़',
        caption: 'नांदेड वाघाळा शहर महानगरपालिका',
        sublabel: 'महानगरपालिका मुख्यालय, नांदेड़'
      },
      mr: {
        alt: 'नांदेड वाघाळा शहर महानगरपालिका मुख्य इमारत, नांदेड',
        caption: 'नांदेड वाघाळा शहर महानगरपालिका',
        sublabel: 'महानगरपालिका मुख्यालय, नांदेड'
      }
    }
  },
  {
    id: 'nanded-zilla-parishad',
    src: '/images/nanded-zilla-parishad.jpg',
    labels: {
      en: {
        alt: 'Zilla Parishad Nanded office building exterior',
        caption: 'Zilla Parishad, Nanded',
        sublabel: 'District Local Government Office'
      },
      hi: {
        alt: 'जिल्हा परिषद नांदेड कार्यालय भवन',
        caption: 'जिला परिषद, नांदेड़',
        sublabel: 'जिला स्थानीय प्रशासन कार्यालय'
      },
      mr: {
        alt: 'जिल्हा परिषद नांदेड कार्यालय इमारत',
        caption: 'जिल्हा परिषद, नांदेड',
        sublabel: 'जिल्हा स्थानिक प्रशासन कार्यालय'
      }
    }
  },
  {
    id: 'nanded-admin-building',
    src: '/images/nanded-admin-building.jpg',
    labels: {
      en: {
        alt: 'Administrative Building Nanded exterior',
        caption: 'Administrative Building, Nanded',
        sublabel: 'Government Administrative Office'
      },
      hi: {
        alt: 'प्रशासकीय इमारत नांदेड',
        caption: 'प्रशासकीय भवन, नांदेड़',
        sublabel: 'शासकीय प्रशासनिक कार्यालय'
      },
      mr: {
        alt: 'प्रशासकीय इमारत नांदेड',
        caption: 'प्रशासकीय इमारत, नांदेड',
        sublabel: 'शासकीय प्रशासकीय कार्यालय'
      }
    }
  },
  {
    id: 'nanded-social-justice-bhavan',
    src: '/images/nanded-social-justice-bhavan.jpg',
    labels: {
      en: {
        alt: 'Dr. Babasaheb Ambedkar Social Justice Building in Nanded',
        caption: 'Dr. Babasaheb Ambedkar Social Justice Building',
        sublabel: 'Social Welfare Office, Nanded'
      },
      hi: {
        alt: 'डॉ. बाबासाहेब आंबेडकर सामाजिक न्याय भवन, नांदेड',
        caption: 'डॉ. बाबासाहेब आंबेडकर सामाजिक न्याय भवन',
        sublabel: 'समाज कल्याण कार्यालय, नांदेड़'
      },
      mr: {
        alt: 'डॉ. बाबासाहेब आंबेडकर सामाजिक न्याय भवन, नांदेड',
        caption: 'डॉ. बाबासाहेब आंबेडकर सामाजिक न्याय भवन',
        sublabel: 'समाज कल्याण कार्यालय, नांदेड'
      }
    }
  }
];

export default function CivicImageCarousel({ lang = 'en' }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [failedSlides, setFailedSlides] = useState({});

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(Boolean(mq.matches));
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener?.(sync);
    return () => mq.removeListener?.(sync);
  }, []);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % SLIDES.length);
  }, []);

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  }, []);

  useEffect(() => {
    if (isPaused || prefersReducedMotion) {
      return undefined;
    }
    const timer = window.setInterval(goNext, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, goNext]);

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    }
  };

  const handleImageError = (slideId) => {
    setFailedSlides((prev) => ({ ...prev, [slideId]: true }));
  };

  const activeSlide = SLIDES[activeIndex];
  const localeKey = activeSlide.labels[lang] ? lang : 'en';
  const activeText = activeSlide.labels[localeKey];

  return (
    <div
      className="civic-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Nanded municipal and civic offices gallery"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsPaused(false);
        }
      }}
    >
      <div className="civic-carousel-frame">
        {SLIDES.map((slide, idx) => {
          const isActive = idx === activeIndex;
          const slideText = slide.labels[slide.labels[lang] ? lang : 'en'];
          const failed = Boolean(failedSlides[slide.id]);

          return (
            <div
              key={slide.id}
              className={`civic-carousel-slide${isActive ? ' is-active' : ''}${prefersReducedMotion ? ' is-reduced-motion' : ''}`}
              aria-hidden={!isActive}
            >
              {failed ? (
                <div className="civic-carousel-fallback" role="img" aria-label={slideText.alt}>
                  <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
                    <rect x="10" y="20" width="44" height="34" rx="4" fill="none" stroke="currentColor" strokeWidth="2.5" />
                    <path d="M6 22 32 8l26 14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
                    <line x1="20" y1="30" x2="20" y2="46" stroke="currentColor" strokeWidth="2.5" />
                    <line x1="32" y1="30" x2="32" y2="46" stroke="currentColor" strokeWidth="2.5" />
                    <line x1="44" y1="30" x2="44" y2="46" stroke="currentColor" strokeWidth="2.5" />
                  </svg>
                  <span className="civic-carousel-fallback-title">{slideText.caption}</span>
                  <span className="civic-carousel-fallback-sub">{slideText.sublabel}</span>
                </div>
              ) : (
                <img
                  src={slide.src}
                  alt={slideText.alt}
                  className="civic-carousel-img"
                  loading="eager"
                  onError={() => handleImageError(slide.id)}
                />
              )}
            </div>
          );
        })}

        <div className="civic-carousel-caption" aria-live="polite">
          <strong>{activeText.caption}</strong>
          <span>{activeText.sublabel}</span>
        </div>

        <button
          type="button"
          className="civic-carousel-arrow civic-carousel-arrow-prev"
          aria-label="Previous image"
          onClick={goPrev}
        >
          &#8249;
        </button>
        <button
          type="button"
          className="civic-carousel-arrow civic-carousel-arrow-next"
          aria-label="Next image"
          onClick={goNext}
        >
          &#8250;
        </button>
      </div>

      <div className="civic-carousel-dots" role="tablist" aria-label="Choose slide">
        {SLIDES.map((slide, idx) => {
          const isActive = idx === activeIndex;
          const slideText = slide.labels[slide.labels[lang] ? lang : 'en'];
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`Slide ${idx + 1} of ${SLIDES.length}: ${slideText.caption}`}
              className={`civic-carousel-dot${isActive ? ' is-active' : ''}`}
              onClick={() => setActiveIndex(idx)}
            />
          );
        })}
      </div>
    </div>
  );
}
