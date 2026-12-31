import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  fetchGuruStatus,
  getApiErrorMessage,
  queryAssistant,
  submitGuruApplication,
  submitGuruComplaint,
} from '../api/citizenApi.js';
import {
  createSpeechPlaybackController,
  detectSpeechCapabilities,
  mapSpeechErrorToCode,
  toSpeechLocale,
} from '../utils/guruSpeech.js';
import AiAvatarIcon from './AiAvatarIcon.jsx';
import NamasteGreetingStrip from './NamasteGreetingStrip.jsx';

const REF_ID_RE = /\b(NMC-\d{4}-\d{6})\b/i;
const WELCOME_ANIM_MS = 1550;

const STATE_LABELS = {
  idle: 'Ready to help',
  welcome: 'Welcome!',
  listening: 'Listening… speak now',
  thinking: 'Thinking… checking server',
  speaking: 'Speaking response…',
};

export default function ChatbotWidget({
  t,
  language = 'English',
  isOpen,
  onToggle,
  onClose,
  messages,
  onSendMessage,
  onClearMessages = null,
}) {
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [voiceError, setVoiceError] = useState('');
  const [showWelcomeWave, setShowWelcomeWave] = useState(false);
  const [showIntroGreeting, setShowIntroGreeting] = useState(false);
  const [isLauncherHovered, setIsLauncherHovered] = useState(false);
  const [aiCapabilities, setAiCapabilities] = useState({
    loaded: false,
    guruAiEnabled: false,
    chatbotEnabled: false,
  });
  const [activeLanguage, setActiveLanguage] = useState(language);
  const [convState, setConvState] = useState('GREETING');
  const [convIntent, setConvIntent] = useState(null);
  const [collected, setCollected] = useState({});
  const [readyToConfirm, setReadyToConfirm] = useState(false);
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [submittedRef, setSubmittedRef] = useState(null);

  useEffect(() => {
    setActiveLanguage(language);
  }, [language]);

  useEffect(() => {
    let cancelled = false;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    fetchGuruStatus({ signal: controller?.signal })
      .then((caps) => {
        if (!cancelled) {
          setAiCapabilities({
            loaded: true,
            guruAiEnabled: Boolean(caps?.guruAiEnabled),
            chatbotEnabled: Boolean(caps?.chatbotEnabled),
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAiCapabilities({ loaded: true, guruAiEnabled: false, chatbotEnabled: false });
        }
      });
    return () => {
      cancelled = true;
      controller?.abort();
    };
  }, [isOpen]);

  const panelId = useId();
  const titleId = useId();
  const launcherRef = useRef(null);
  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const wasOpenRef = useRef(false);
  const recognitionRef = useRef(null);
  const speechCtrlRef = useRef(null);

  if (!speechCtrlRef.current) {
    speechCtrlRef.current = createSpeechPlaybackController();
  }

  const speechCaps = detectSpeechCapabilities();

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // Ignore stop errors.
    }
    recognitionRef.current = null;
    setIsListening(false);
  }, []);

  const stopSpeaking = useCallback(() => {
    speechCtrlRef.current?.stop?.();
    setIsSpeaking(false);
    setSpeakingMsgId(null);
  }, []);

  // One-time gentle Namaste greeting strip intro on first load (slides out, pauses, retracts).
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    const showTimer = window.setTimeout(() => setShowIntroGreeting(true), 650);
    const hideTimer = window.setTimeout(() => setShowIntroGreeting(false), 4800);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  // Trigger brief non-blocking opening welcome animation & restore focus cleanly.
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      setVoiceError('');
      setShowWelcomeWave(true);
      const waveTimer = window.setTimeout(() => {
        setShowWelcomeWave(false);
      }, WELCOME_ANIM_MS);
      const frameId = window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
      return () => {
        window.clearTimeout(waveTimer);
        window.cancelAnimationFrame(frameId);
      };
    }

    stopListening();
    stopSpeaking();
    setShowWelcomeWave(false);
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      launcherRef.current?.focus();
    }
    return undefined;
  }, [isOpen, stopListening, stopSpeaking]);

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
  }, [isOpen, messages, isSending]);

  useEffect(() => () => {
    stopListening();
    stopSpeaking();
  }, [stopListening, stopSpeaking]);

  const speakReply = useCallback((text) => {
    if (!text || !speechCaps.speechSynthesis) return;
    speechCtrlRef.current?.play?.(text, activeLanguage, {
      onStart: () => {
        setIsSpeaking(true);
        setSpeakingMsgId('latest');
      },
      onEnd: () => {
        setIsSpeaking(false);
        setSpeakingMsgId(null);
      },
      onError: () => {
        setIsSpeaking(false);
        setSpeakingMsgId(null);
      },
    });
  }, [activeLanguage, speechCaps.speechSynthesis]);

  const handleConfirmSubmission = async () => {
    if (isSubmittingRequest) return;
    setIsSubmittingRequest(true);
    setConvState('SUBMITTING_REQUEST');
    try {
      const isApp = convIntent === 'APPLICATION';
      const result = isApp
        ? await submitGuruApplication(collected)
        : await submitGuruComplaint(collected, activeLanguage);
      const refNo = result?.publicRef || result?.id || '';
      setSubmittedRef(refNo);
      setReadyToConfirm(false);
      setConvState('REQUEST_SUBMITTED');
      const okMsg = isApp
        ? `Your application has been submitted. Reference number: ${refNo}. You can track it on the Track page.`
        : `Your complaint has been registered. Reference number: ${refNo}. You can track its status on the Track page using this reference number.`;
      onSendMessage('Confirm submission', { text: okMsg, isError: false, ragEnabled: false });
      speakReply(okMsg);
    } catch (err) {
      setConvState('ERROR');
      const errMsg = getApiErrorMessage(err, 'Could not submit your request. Your collected details have been preserved.');
      onSendMessage('Confirm submission', { text: errMsg, isError: true, ragEnabled: false });
      speakReply(errMsg);
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  const handleCancelSubmission = () => {
    setReadyToConfirm(false);
    setConvState('GENERAL_ASSISTANCE');
    onSendMessage('Cancel submission', {
      text: 'Submission cancelled. You can modify your details or start a new request anytime.',
      isError: false,
      ragEnabled: false,
    });
  };

  const submitQuestion = async (rawText) => {
    const trimmed = String(rawText || '').trim();
    if (!trimmed || isSending) {
      inputRef.current?.focus();
      return;
    }

    stopListening();
    stopSpeaking();
    setVoiceError('');
    setInputValue('');
    setIsSending(true);
    try {
      const history = (Array.isArray(messages) ? messages : [])
        .slice(-10)
        .map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', text: String(m.text || '') }));
      const response = await queryAssistant({
        message: trimmed,
        language: activeLanguage,
        state: convState,
        intent: convIntent,
        history,
        collected,
      });
      const replyText = response?.reply || 'Could you please share more details?';
      setConvState(response?.state || 'COLLECTING_INFORMATION');
      setConvIntent(response?.intent || convIntent);
      setCollected(response?.collected || collected);
      setReadyToConfirm(Boolean(response?.ready_to_confirm));
      onSendMessage(trimmed, {
        text: replyText,
        isError: false,
        ragEnabled: false,
      });
      speakReply(replyText);
      if (response?.confirmed_to_submit) {
        await handleConfirmSubmission();
      }
    } catch (err) {
      const errText = getApiErrorMessage(err, 'Conversational AI is currently unavailable. Please submit your complaint using the form.');
      onSendMessage(trimmed, {
        text: errText,
        isError: true,
        ragEnabled: false,
      });
    } finally {
      setIsSending(false);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const handleToggleMic = () => {
    setVoiceError('');
    if (isListening) {
      stopListening();
      return;
    }
    if (typeof window === 'undefined') return;
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceError('Voice input is not supported in this browser. Please type your question.');
      return;
    }
    stopSpeaking();
    try {
      const rec = new Recognition();
      recognitionRef.current = rec;
      rec.lang = toSpeechLocale(activeLanguage);
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => setIsListening(true);
      rec.onresult = (event) => {
        const transcript = event?.results?.[0]?.[0]?.transcript || '';
        if (transcript.trim()) {
          setInputValue(transcript);
          submitQuestion(transcript);
        }
      };
      rec.onerror = (event) => {
        const code = mapSpeechErrorToCode(event?.error);
        if (code === 'MIC_DENIED') {
          setVoiceError('Microphone permission denied. Allow microphone access or type your question.');
        } else if (code === 'NO_SPEECH') {
          setVoiceError('No speech detected. Please tap the microphone and try again.');
        } else if (code !== 'STOPPED') {
          setVoiceError('Could not capture voice input. Please try typing instead.');
        }
        setIsListening(false);
      };
      rec.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
      };
      rec.start();
    } catch {
      setVoiceError('Could not start voice input. Please type your question.');
      setIsListening(false);
    }
  };

  const handleSpeakMessage = (msg) => {
    if (!msg?.text) return;
    if (speakingMsgId === msg.id && isSpeaking) {
      stopSpeaking();
      return;
    }
    setVoiceError('');
    const started = speechCtrlRef.current.play(msg.text, activeLanguage, {
      onStart: () => {
        setIsSpeaking(true);
        setSpeakingMsgId(msg.id);
      },
      onEnd: () => {
        setIsSpeaking(false);
        setSpeakingMsgId(null);
      },
      onError: () => {
        setIsSpeaking(false);
        setSpeakingMsgId(null);
        setVoiceError('Voice playback is unavailable in this browser.');
      },
    });
    if (!started) {
      setVoiceError('Voice playback is unavailable in this browser.');
    }
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    submitQuestion(inputValue);
  };

  const visualState = isListening
    ? 'listening'
    : isSending
      ? 'thinking'
      : isSpeaking
        ? 'speaking'
        : showWelcomeWave
          ? 'welcome'
          : 'idle';

  return (
    <div className="ai-assistant-root">
      {/* Subtle blur backdrop keeping the website visible on the left */}
      <div
        className={`ai-assistant-backdrop${isOpen ? ' is-open' : ''}`}
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Half-Screen Animated Glass Panel (slides from right) */}
      <aside
        id={panelId}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-hidden={!isOpen}
        className={`ai-assistant-drawer${isOpen ? ' is-open' : ''}`}
      >
        <header className="ai-assistant-header">
          <div className="ai-assistant-brand">
            <div className={`ai-avatar-ring is-${visualState}`}>
              <AiAvatarIcon size={40} state={visualState} />
            </div>
            <div>
              <h2 id={titleId}>{t.assistant.widgetTitle}</h2>
              <div className="ai-status-row">
                <span className={`ai-state-dot is-${visualState}`} aria-hidden="true" />
                <span className="ai-state-label" role="status" aria-live="polite">
                  {visualState === 'idle'
                    ? (!aiCapabilities.loaded
                        ? 'Checking assistant availability…'
                        : (aiCapabilities.chatbotEnabled
                            ? STATE_LABELS.idle
                            : 'Guided FAQ & Help (Live chat unavailable)'))
                    : STATE_LABELS[visualState]}
                </span>
              </div>
            </div>
          </div>

          <div className="ai-header-actions">
            <select
              aria-label="Assistant language"
              value={activeLanguage}
              onChange={(e) => setActiveLanguage(e.target.value)}
              tabIndex={isOpen ? 0 : -1}
              style={{ fontSize: '0.75rem', padding: '0.2rem 0.4rem', borderRadius: '6px' }}
            >
              <option value="English">English</option>
              <option value="Hindi">हिन्दी</option>
              <option value="Marathi">मराठी</option>
            </select>
            {isSpeaking && (
              <button
                type="button"
                className="ai-ctrl-btn"
                title="Stop speaking"
                aria-label="Stop speaking"
                tabIndex={isOpen ? 0 : -1}
                onClick={stopSpeaking}
              >
                🔇
              </button>
            )}
            {typeof onClearMessages === 'function' && messages.length > 0 && (
              <button
                type="button"
                className="ai-ctrl-btn"
                title="Clear conversation"
                aria-label="Clear conversation"
                tabIndex={isOpen ? 0 : -1}
                onClick={() => {
                  stopSpeaking();
                  setConvState('GREETING');
                  setConvIntent(null);
                  setCollected({});
                  setReadyToConfirm(false);
                  setSubmittedRef(null);
                  onClearMessages();
                }}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14H6L5 6" />
                  <path d="M10 11v6M14 11v6" />
                </svg>
              </button>
            )}
            <button
              type="button"
              className="ai-ctrl-btn"
              title="Minimize assistant"
              aria-label="Minimize assistant"
              tabIndex={isOpen ? 0 : -1}
              onClick={onClose}
            >
              −
            </button>
            <button
              type="button"
              className="ai-ctrl-btn is-close"
              title={t.assistant.closeLabel}
              aria-label={t.assistant.closeLabel}
              tabIndex={isOpen ? 0 : -1}
              onClick={onClose}
            >
              ×
            </button>
          </div>
        </header>

        {/* Non-blocking opening welcome animation banner */}
        <div className={`ai-welcome-banner${showWelcomeWave ? ' is-animating' : ''}`} aria-hidden={!showWelcomeWave}>
          <div className="ai-welcome-stage">
            <span className="ai-welcome-pulse" aria-hidden="true" />
            <span className="ai-welcome-pulse is-delay" aria-hidden="true" />
            <AiAvatarIcon size={58} state={visualState} />
          </div>
          <div className="ai-welcome-text">
            <strong>{t.assistant.senderName}</strong>
            <span>{t.assistant.greeting}</span>
          </div>
        </div>

        {/* Scrollable Conversation Area */}
        <div className="ai-assistant-messages">
          {messages.length === 0 && (
            <div className="chatbot-suggestions ai-suggestions-card">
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
          )}

          {messages.map((message) => (
            <div
              key={message.id}
              className={`ai-msg-bubble ${message.role === 'user' ? 'is-user' : 'is-bot'}${message.isError ? ' is-error' : ''}`}
            >
              <div className="ai-msg-meta">
                <strong>
                  {message.role === 'user' ? t.assistant.userLabel : t.assistant.senderName}
                </strong>
                {message.role === 'bot' && speechCaps.speechSynthesis && !message.isError && (
                  <button
                    type="button"
                    className={`ai-speak-btn${speakingMsgId === message.id && isSpeaking ? ' is-playing' : ''}`}
                    aria-label={speakingMsgId === message.id && isSpeaking ? 'Stop reading' : 'Read aloud'}
                    tabIndex={isOpen ? 0 : -1}
                    onClick={() => handleSpeakMessage(message)}
                  >
                    {speakingMsgId === message.id && isSpeaking ? 'Stop' : 'Listen'}
                  </button>
                )}
              </div>
              <p>{message.text}</p>
            </div>
          ))}

          {isSending && (
            <div className="ai-msg-bubble is-bot is-thinking">
              <div className="ai-msg-meta">
                <strong>{t.assistant.senderName}</strong>
              </div>
              <div className="ai-thinking-dots" aria-label="Thinking">
                <span />
                <span />
                <span />
              </div>
            </div>
          )}

          {isListening && (
            <div className="ai-listening-wave" role="status" aria-live="polite">
              <div className="ai-wave-bars" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
              <span>Listening for your voice question…</span>
            </div>
          )}

          {readyToConfirm && (
            <div className="chatbot-suggestions ai-suggestions-card" role="region" aria-label="Request summary">
              <p><strong>{convIntent === 'APPLICATION' ? 'Application Summary' : 'Complaint Summary'}</strong></p>
              <ul style={{ margin: '0.4rem 0', paddingLeft: '1.1rem', fontSize: '0.85rem' }}>
                {Object.entries(collected || {})
                  .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
                  .map(([k, v]) => (
                    <li key={k}><strong>{k}:</strong> {typeof v === 'object' ? JSON.stringify(v) : String(v)}</li>
                  ))}
              </ul>
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  disabled={isSubmittingRequest}
                  onClick={handleConfirmSubmission}
                >
                  {isSubmittingRequest ? 'Submitting…' : 'Confirm & Submit'}
                </button>
                <button
                  type="button"
                  disabled={isSubmittingRequest}
                  onClick={handleCancelSubmission}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {submittedRef && (
            <div className="ai-msg-bubble is-bot" role="status">
              <p><strong>Reference Number:</strong> {submittedRef}</p>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Footer Input + Microphone */}
        <footer className="ai-assistant-footer">
          {voiceError && (
            <p className="ai-voice-error" role="alert">{voiceError}</p>
          )}
          <form className="ai-input-form" onSubmit={handleFormSubmit}>
            <button
              type="button"
              className={`ai-mic-btn${isListening ? ' is-listening' : ''}`}
              aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              aria-pressed={isListening}
              title={isListening ? 'Stop listening' : 'Ask by voice'}
              tabIndex={isOpen ? 0 : -1}
              disabled={isSending}
              onClick={handleToggleMic}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
              </svg>
            </button>
            <input
              ref={inputRef}
              type="text"
              aria-label={t.assistant.inputAriaLabel}
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              placeholder={isListening ? 'Listening…' : t.assistant.inputPlaceholder}
              tabIndex={isOpen ? 0 : -1}
              disabled={isSending}
            />
            <button
              type="submit"
              className="ai-send-btn"
              tabIndex={isOpen ? 0 : -1}
              disabled={isSending || !inputValue.trim()}
            >
              {t.assistant.sendButton}
            </button>
          </form>
          <p className="ai-footer-note">
            Grounded in official workflow FAQs and your owned complaint records.
          </p>
        </footer>
      </aside>

      {/* Independent Human Mascot + Separate Horizontal "नमस्ते 🙏" Greeting Strip */}
      <div
        className={`ai-launcher-cluster${isOpen ? ' is-hidden' : ''}`}
        onMouseEnter={() => setIsLauncherHovered(true)}
        onMouseLeave={() => setIsLauncherHovered(false)}
      >
        <NamasteGreetingStrip visible={showIntroGreeting || isLauncherHovered} />

        {/* Independent floating 3D human Namaste avatar button */}
        <button
          ref={launcherRef}
          type="button"
          className={`ai-launcher-fab${isOpen ? ' is-open' : ''}${isListening ? ' is-listening' : ''}`}
          aria-label={isOpen ? t.assistant.closeLabel : t.assistant.openLabel}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onFocus={() => setIsLauncherHovered(true)}
          onBlur={() => setIsLauncherHovered(false)}
          onClick={() => {
            setShowIntroGreeting(false);
            setIsLauncherHovered(false);
            onToggle();
          }}
        >
          <span className="ai-launcher-glow" aria-hidden="true" />
          <AiAvatarIcon size={68} state={isLauncherHovered ? 'welcome' : visualState} />
        </button>
      </div>
    </div>
  );
}
