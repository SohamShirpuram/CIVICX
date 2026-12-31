import React, { useEffect, useId, useRef, useState } from 'react';
import { getApiErrorMessage, queryAssistant } from '../api/citizenApi.js';

const REF_ID_RE = /\b(NMC-\d{4}-\d{6})\b/i;

export default function ChatbotWidget({
  t,
  language = 'English',
  isOpen,
  onToggle,
  onClose,
  messages,
  onSendMessage
}) {
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const panelId = useId();
  const titleId = useId();
  const launcherRef = useRef(null);
  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      const frameId = window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(frameId);
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      launcherRef.current?.focus();
    }
    return undefined;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [isOpen, messages]);

  const submitQuestion = async (rawText) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) {
      inputRef.current?.focus();
      return;
    }

    const refMatch = trimmed.match(REF_ID_RE);
    const referenceId = refMatch ? refMatch[1].toUpperCase() : null;

    setInputValue('');
    setIsSending(true);
    try {
      const response = await queryAssistant({ message: trimmed, language, referenceId });
      onSendMessage(trimmed, {
        text: response?.reply || 'No response returned by server.',
        isError: false,
        ragEnabled: Boolean(response?.ragEnabled)
      });
    } catch (err) {
      onSendMessage(trimmed, {
        text: getApiErrorMessage(err, 'Assistant request failed.'),
        isError: true,
        ragEnabled: false
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    submitQuestion(inputValue);
  };

  return (
    <div className="chatbot-root">
      <div
        id={panelId}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-hidden={!isOpen}
        className={`chatbot-panel${isOpen ? ' open' : ''}`}
      >
        <div className="chatbot-header">
          <div className="chatbot-header-title">
            <span className="chatbot-header-badge" aria-hidden="true">
              AI
            </span>
            <div>
              <h2 id={titleId}>{t.assistant.widgetTitle}</h2>
              <span className="chatbot-demo-pill">API (FAQ + Live DB Status)</span>
            </div>
          </div>

          <button
            type="button"
            className="chatbot-close-btn"
            aria-label={t.assistant.closeLabel}
            tabIndex={isOpen ? 0 : -1}
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="chatbot-messages">
          <div className="chatbot-bubble bot">
            <strong>{t.assistant.senderName}</strong>
            <p>{t.assistant.greeting}</p>
          </div>

          <div className="chatbot-suggestions">
            <p>{t.assistant.suggestedHeading}</p>
            <div className="chatbot-suggestion-list">
              {t.assistant.suggestedQuestions.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  disabled={isSending}
                  tabIndex={isOpen ? 0 : -1}
                  onClick={() => submitQuestion(item.text)}
                >
                  {item.text}
                </button>
              ))}
            </div>
          </div>

          {messages.map((message) => (
            <div
              key={message.id}
              className={`chatbot-bubble ${message.role === 'user' ? 'user' : 'bot'}`}
            >
              <strong>
                {message.role === 'user' ? t.assistant.userLabel : t.assistant.senderName}
              </strong>
              <p>
                {message.text}
              </p>
            </div>
          ))}

          {isSending && (
            <div className="chatbot-bubble bot">
              <strong>{t.assistant.senderName}</strong>
              <p>Checking server...</p>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <div className="chatbot-footer">
          <form className="chatbot-form" onSubmit={handleFormSubmit}>
            <input
              ref={inputRef}
              type="text"
              aria-label={t.assistant.inputAriaLabel}
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              placeholder={t.assistant.inputPlaceholder}
              tabIndex={isOpen ? 0 : -1}
              disabled={isSending}
            />
            <button
              type="submit"
              className="chatbot-send-btn"
              tabIndex={isOpen ? 0 : -1}
              disabled={isSending}
            >
              {t.assistant.sendButton}
            </button>
          </form>
          <p className="chatbot-demo-note">Grounded in official workflow FAQs and your owned complaint records.</p>
        </div>
      </div>

      <button
        ref={launcherRef}
        type="button"
        className={`chatbot-fab${isOpen ? ' active' : ''}`}
        aria-label={isOpen ? t.assistant.closeLabel : t.assistant.openLabel}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
      >
        {isOpen ? (
          <span className="chatbot-fab-close" aria-hidden="true">
            ×
          </span>
        ) : (
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            <circle cx="9" cy="10" r="1" fill="currentColor" stroke="none" />
            <circle cx="12" cy="10" r="1" fill="currentColor" stroke="none" />
            <circle cx="15" cy="10" r="1" fill="currentColor" stroke="none" />
          </svg>
        )}
      </button>
    </div>
  );
}
