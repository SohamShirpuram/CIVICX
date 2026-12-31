import React, { useEffect, useRef, useState } from 'react';
import { ROUTES } from '../navigation.js';
import PortalServiceIcon from './PortalServiceIcon.jsx';

export default function FloatingPortalTools({
  pt,
  fontScale,
  onFontScaleChange,
  theme,
  onToggleTheme,
  highContrast,
  onToggleHighContrast,
  onResetAccessibility,
  onOpenAssistant,
  onNavigate,
  isA11yOpen,
  setIsA11yOpen,
  isChatOpen = false
}) {
  const [activeDialog, setActiveDialog] = useState(null); // 'whatsapp' | 'feedback' | null
  const dialogCloseRef = useRef(null);
  const a11yCloseRef = useRef(null);
  const lastTriggerRef = useRef(null);

  useEffect(() => {
    if (!activeDialog && !isA11yOpen) return undefined;
    const frameId = window.requestAnimationFrame(() => {
      if (activeDialog) dialogCloseRef.current?.focus();
      else if (isA11yOpen) a11yCloseRef.current?.focus();
    });
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setActiveDialog(null);
        setIsA11yOpen(false);
        lastTriggerRef.current?.focus?.();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frameId);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [activeDialog, isA11yOpen, setIsA11yOpen]);

  const closeDialog = () => {
    setActiveDialog(null);
    lastTriggerRef.current?.focus?.();
  };

  return (
    <>
      <div
        className={`nwcmc-floating-rail${isChatOpen ? ' is-hidden' : ''}`}
        role="region"
        aria-label={pt.floating.railLabel}
        aria-hidden={isChatOpen}
      >
        <button
          type="button"
          className="nwcmc-fab nwcmc-fab-whatsapp"
          aria-label={pt.floating.whatsapp}
          title={pt.floating.whatsapp}
          tabIndex={isChatOpen ? -1 : 0}
          onClick={(e) => {
            lastTriggerRef.current = e.currentTarget;
            setIsA11yOpen(false);
            setActiveDialog('whatsapp');
          }}
        >
          <PortalServiceIcon name="whatsapp" size={20} />
          <span className="nwcmc-fab-tooltip">{pt.floating.whatsapp}</span>
        </button>

        <button
          type="button"
          className="nwcmc-fab nwcmc-fab-feedback"
          aria-label={pt.floating.feedback}
          title={pt.floating.feedback}
          tabIndex={isChatOpen ? -1 : 0}
          onClick={(e) => {
            lastTriggerRef.current = e.currentTarget;
            setIsA11yOpen(false);
            setActiveDialog('feedback');
          }}
        >
          <PortalServiceIcon name="feedback" size={20} />
          <span className="nwcmc-fab-tooltip">{pt.floating.feedback}</span>
        </button>

        <button
          type="button"
          className={`nwcmc-fab nwcmc-fab-a11y${isA11yOpen ? ' is-active' : ''}`}
          aria-label={pt.floating.accessibility}
          aria-expanded={isA11yOpen}
          title={pt.floating.accessibility}
          tabIndex={isChatOpen ? -1 : 0}
          onClick={(e) => {
            lastTriggerRef.current = e.currentTarget;
            setActiveDialog(null);
            setIsA11yOpen((prev) => !prev);
          }}
        >
          <PortalServiceIcon name="accessibility" size={20} />
          <span className="nwcmc-fab-tooltip">{pt.floating.accessibility}</span>
        </button>
      </div>

      {isA11yOpen && (
        <div
          className="nwcmc-a11y-drawer"
          role="dialog"
          aria-modal="false"
          aria-label={pt.floating.accessibilityTitle}
        >
          <div className="nwcmc-a11y-drawer-header">
            <h3>{pt.floating.accessibilityTitle}</h3>
            <button
              ref={a11yCloseRef}
              type="button"
              className="nwcmc-modal-close"
              aria-label={pt.services.closeModal}
              onClick={() => {
                setIsA11yOpen(false);
                lastTriggerRef.current?.focus?.();
              }}
            >
              ×
            </button>
          </div>

          <div className="nwcmc-a11y-group">
            <span>{pt.utility.fontReset}</span>
            <div className="nwcmc-a11y-btn-row">
              <button
                type="button"
                className={fontScale < 1 ? 'is-active' : ''}
                aria-label={pt.utility.fontDecrease}
                onClick={() => onFontScaleChange(0.9)}
              >
                A-
              </button>
              <button
                type="button"
                className={fontScale === 1 ? 'is-active' : ''}
                aria-label={pt.utility.fontReset}
                onClick={() => onFontScaleChange(1)}
              >
                A
              </button>
              <button
                type="button"
                className={fontScale > 1 ? 'is-active' : ''}
                aria-label={pt.utility.fontIncrease}
                onClick={() => onFontScaleChange(1.125)}
              >
                A+
              </button>
            </div>
          </div>

          <div className="nwcmc-a11y-group">
            <button
              type="button"
              className={`nwcmc-a11y-toggle${theme === 'dark' ? ' is-active' : ''}`}
              aria-pressed={theme === 'dark'}
              onClick={onToggleTheme}
            >
              <PortalServiceIcon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
              <span>{theme === 'dark' ? pt.utility.lightMode : pt.utility.darkMode}</span>
            </button>
          </div>

          <div className="nwcmc-a11y-group">
            <button
              type="button"
              className={`nwcmc-a11y-toggle${highContrast ? ' is-active' : ''}`}
              aria-pressed={highContrast}
              onClick={onToggleHighContrast}
            >
              <PortalServiceIcon name="accessibility" size={16} />
              <span>{pt.floating.highContrast}</span>
            </button>
          </div>

          <button
            type="button"
            className="nwcmc-a11y-reset"
            onClick={onResetAccessibility}
          >
            {pt.floating.resetBtn}
          </button>
        </div>
      )}

      {activeDialog && (
        <div
          className="nwcmc-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveDialog(null);
          }}
        >
          <div className="nwcmc-modal" role="dialog" aria-modal="true" aria-labelledby="floating-tool-title">
            <div className="nwcmc-modal-header">
              <h3 id="floating-tool-title">
                {activeDialog === 'whatsapp' ? pt.floating.whatsappTitle : pt.floating.feedbackTitle}
              </h3>
              <button
                ref={dialogCloseRef}
                type="button"
                className="nwcmc-modal-close"
                aria-label={pt.services.closeModal}
                onClick={closeDialog}
              >
                ×
              </button>
            </div>
            <p className="nwcmc-modal-body">
              {activeDialog === 'whatsapp' ? pt.floating.whatsappBody : pt.floating.feedbackBody}
            </p>
            <div className="nwcmc-modal-actions">
              {activeDialog === 'whatsapp' ? (
                <>
                  <button
                    type="button"
                    className="nwcmc-btn-primary"
                    onClick={() => {
                      setActiveDialog(null);
                      onOpenAssistant();
                    }}
                  >
                    {pt.floating.chatbot}
                  </button>
                  <button type="button" className="nwcmc-btn-outline" onClick={() => setActiveDialog(null)}>
                    {pt.services.closeModal}
                  </button>
                </>
              ) : (
                <>
                  <a
                    href={ROUTES.TRACK}
                    className="nwcmc-btn-primary"
                    onClick={(event) => {
                      setActiveDialog(null);
                      onNavigate(event, ROUTES.TRACK);
                    }}
                  >
                    {pt.floating.feedbackCta}
                  </a>
                  <button type="button" className="nwcmc-btn-outline" onClick={() => setActiveDialog(null)}>
                    {pt.services.closeModal}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
