import React, { useEffect, useRef, useState } from 'react';
import {
  endGuruConversation,
  fetchGuruStatus,
  getApiErrorMessage,
  sendGuruMessage,
  startGuruConversation,
  transcribeAudio,
} from '../api/citizenApi.js';
import {
  createSpeechPlaybackController,
  detectSpeechCapabilities,
  getGuruVoiceCopy,
  mapSpeechErrorToCode,
  toSpeechLocale,
} from '../utils/guruSpeech.js';
import { ROUTES } from '../navigation.js';

export default function TalkToGuruPanel({
  language = 'English',
  authSession = null,
  onApplyExtractedFields = null,
  onNavigate = null,
}) {
  const isCitizen = authSession?.role === 'ROLE_CITIZEN';
  const copy = getGuruVoiceCopy(language);
  const caps = detectSpeechCapabilities();

  const [isOpen, setIsOpen] = useState(false);
  const [serverStatus, setServerStatus] = useState(null);
  const [conversation, setConversation] = useState(null);
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [securityWarningMsg, setSecurityWarningMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [appliedMsg, setAppliedMsg] = useState('');

  const recRef = useRef(null);
  const textInputRef = useRef(null);
  const playbackRef = useRef(null);

  if (!playbackRef.current) {
    playbackRef.current = createSpeechPlaybackController();
  }

  useEffect(() => {
    if (!isOpen || !isCitizen) return undefined;
    const controller = new AbortController();
    fetchGuruStatus({ signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) setServerStatus(res);
      })
      .catch(() => {
        // Keep honest default fallback notice when status endpoint is unavailable.
      });
    return () => controller.abort();
  }, [isOpen, isCitizen]);

  useEffect(() => () => {
    try {
      recRef.current?.stop?.();
    } catch {
      // Ignore cleanup stop errors.
    }
    playbackRef.current?.stop?.();
  }, []);

  const ensureConversation = async () => {
    if (conversation?.conversationId && conversation.status !== 'ENDED') {
      return conversation.conversationId;
    }
    const created = await startGuruConversation(language);
    setConversation(created);
    return created.conversationId;
  };

  const handleToggleListening = () => {
    setErrorMsg('');
    setStatusMsg('');
    if (!caps.speechRecognition) {
      setErrorMsg(copy.errors.UNSUPPORTED);
      textInputRef.current?.focus();
      return;
    }
    if (isListening) {
      try {
        recRef.current?.stop?.();
      } catch {
        // Ignore stop errors.
      }
      setIsListening(false);
      setStatusMsg(copy.errors.STOPPED);
      return;
    }
    playbackRef.current?.stop?.();
    setIsSpeaking(false);
    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recRef.current = recognition;
      recognition.lang = toSpeechLocale(language);
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => {
        setIsListening(true);
        setStatusMsg(copy.listening);
      };
      recognition.onresult = (event) => {
        const text = event?.results?.[0]?.[0]?.transcript || '';
        if (text.trim()) {
          setTranscript((prev) => (prev.trim() ? `${prev.trim()} ${text.trim()}` : text.trim()));
          setStatusMsg('');
        }
      };
      recognition.onerror = (event) => {
        const code = mapSpeechErrorToCode(event?.error);
        setIsListening(false);
        if (code === 'STOPPED') {
          setStatusMsg(copy.errors.STOPPED);
        } else {
          setErrorMsg(copy.errors[code] || copy.errors.SPEECH_ERROR);
        }
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      recognition.start();
    } catch {
      setIsListening(false);
      setErrorMsg(copy.errors.MIC_UNAVAILABLE);
    }
  };

  const handleAudioFileUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setIsUploadingAudio(true);
    try {
      const res = await transcribeAudio(file, language);
      const text = res?.transcript || '';
      if (text.trim()) {
        setTranscript((prev) => (prev.trim() ? `${prev.trim()} ${text.trim()}` : text.trim()));
      } else {
        setErrorMsg(copy.errors.NO_SPEECH);
      }
    } catch (err) {
      setErrorMsg(
        err?.status === 503 || err?.code === 'UPSTREAM_UNAVAILABLE'
          ? copy.errors.STT_UNAVAILABLE
          : getApiErrorMessage(err, copy.errors.STT_UNAVAILABLE)
      );
    } finally {
      setIsUploadingAudio(false);
    }
  };

  const speakResponse = (text, lang) => {
    setErrorMsg('');
    const started = playbackRef.current?.play(text, lang, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => {
        setIsSpeaking(false);
        setErrorMsg(copy.errors.TTS_UNAVAILABLE);
      },
    });
    if (!started) {
      setIsSpeaking(false);
    }
  };

  const handleStopAudio = () => {
    playbackRef.current?.stop?.();
    setIsSpeaking(false);
  };

  const handleSend = async (event) => {
    event?.preventDefault?.();
    const text = transcript.trim();
    if (!text || isSending || !isCitizen) return;
    setErrorMsg('');
    setSecurityWarningMsg('');
    setAppliedMsg('');
    setIsSending(true);
    try {
      const convId = await ensureConversation();
      const result = await sendGuruMessage(convId, text, language);
      if (result?.state) {
        setConversation(result.state);
      }
      if (result?.securityWarning) {
        setSecurityWarningMsg(result.securityWarning);
      }
      if (!result?.blockedAsAdversarial) {
        setTranscript('');
      }
      if (result?.assistantReply && caps.speechSynthesis) {
        speakResponse(result.assistantReply, result?.state?.language || language);
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Unable to reach GURU AI right now. Please retry.'));
    } finally {
      setIsSending(false);
    }
  };

  const handleEndConversation = async () => {
    handleStopAudio();
    if (!conversation?.conversationId) return;
    try {
      await endGuruConversation(conversation.conversationId);
    } catch {
      // Clear local session state cleanly even if already expired.
    }
    setConversation(null);
    setTranscript('');
    setStatusMsg('');
    setErrorMsg('');
    setAppliedMsg('');
  };

  const handleApplyToForm = () => {
    const facts = conversation?.extractedFacts;
    if (!facts || typeof onApplyExtractedFields !== 'function') return;
    onApplyExtractedFields(facts);
    setAppliedMsg(copy.appliedNotice);
  };

  const messages = Array.isArray(conversation?.messages) ? conversation.messages : [];
  const facts = conversation?.extractedFacts || null;

  return (
    <div className="policy-dynamic-section" style={{ marginBottom: '20px' }}>
      <div className="policy-dynamic-header">
        <div>
          <h3 style={{ margin: 0 }}>{copy.title}</h3>
          <p className="field-hint" style={{ margin: '4px 0 0' }}>{copy.subtitle}</p>
        </div>
        <button
          type="button"
          className={isOpen ? 'secondary-btn' : 'primary-btn'}
          aria-expanded={isOpen}
          onClick={() => setIsOpen((v) => !v)}
        >
          {isOpen ? copy.toggleClose : copy.toggleOpen}
        </button>
      </div>

      {isOpen && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '8px' }}>
          <div style={{ fontSize: '12px', color: '#475569' }}>
            <span className="policy-version-badge">
              {serverStatus?.ttsServerConfigured && serverStatus?.sttServerConfigured
                ? 'Server Voice Active'
                : copy.fallbackBadge}
            </span>{' '}
            <span>{copy.persistenceNote}</span>
          </div>

          {!isCitizen ? (
            <div className="auth-backend-banner is-duplicate-advisory" role="status" style={{ marginBottom: 0 }}>
              <p>{copy.signInNotice}</p>
              {typeof onNavigate === 'function' && (
                <div>
                  <a href={ROUTES.LOGIN} onClick={(e) => onNavigate(e, ROUTES.LOGIN)}>
                    Sign In
                  </a>
                </div>
              )}
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <button
                  type="button"
                  className={isListening ? 'secondary-btn' : 'primary-btn'}
                  onClick={handleToggleListening}
                  aria-pressed={isListening}
                >
                  {isListening ? `⏹ ${copy.stopMic}` : `🎤 ${copy.startMic}`}
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => textInputRef.current?.focus()}
                >
                  {copy.switchToText}
                </button>
                <label className="secondary-btn" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span>{isUploadingAudio ? copy.sending : copy.uploadAudioLabel}</span>
                  <input
                    type="file"
                    accept="audio/*,.wav,.webm,.ogg,.mp4,.mp3"
                    onChange={handleAudioFileUpload}
                    disabled={isUploadingAudio}
                    style={{ display: 'none' }}
                  />
                </label>
                {isSpeaking && (
                  <button type="button" className="secondary-btn" onClick={handleStopAudio}>
                    {copy.stopAudioBtn}
                  </button>
                )}
                {conversation && (
                  <button type="button" className="tracking-clear-btn" onClick={handleEndConversation}>
                    {copy.endChatBtn}
                  </button>
                )}
              </div>

              {statusMsg && (
                <p role="status" aria-live="polite" style={{ margin: 0, fontSize: '13px', color: '#0f4c81' }}>
                  {statusMsg}
                </p>
              )}

              {securityWarningMsg && (
                <div className="auth-backend-banner is-duplicate-advisory" role="status" aria-live="polite" style={{ margin: 0 }}>
                  <p style={{ margin: 0 }}>{securityWarningMsg}</p>
                </div>
              )}

              {errorMsg && (
                <p className="form-error-banner" role="alert" style={{ margin: 0 }}>
                  {errorMsg}
                </p>
              )}

              <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label htmlFor="guruVoiceTranscript" style={{ fontSize: '13px', fontWeight: 600 }}>
                  {copy.transcriptLabel}
                </label>
                <textarea
                  id="guruVoiceTranscript"
                  ref={textInputRef}
                  rows={3}
                  maxLength={1500}
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder={copy.transcriptPlaceholder}
                />
                <div>
                  <button type="submit" className="primary-btn" disabled={isSending || !transcript.trim()}>
                    {isSending ? copy.sending : copy.sendBtn}
                  </button>
                </div>
              </form>

              {messages.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }} aria-live="polite">
                  {messages.map((msg) => (
                    <div
                      key={msg.messageId}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: msg.role === 'CITIZEN' ? '#e2e8f0' : '#f8fafc',
                        border: '1px solid #cbd5e1',
                        fontSize: '13.5px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <strong>
                          {msg.role === 'CITIZEN' ? 'You' : 'GURU AI'} ({msg.language || 'en'})
                        </strong>
                        {msg.role === 'ASSISTANT' && (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="tracking-clear-btn"
                              onClick={() => speakResponse(msg.text, msg.language)}
                            >
                              {copy.playBtn}
                            </button>
                            <button
                              type="button"
                              className="tracking-clear-btn"
                              onClick={() => playbackRef.current?.replay?.({
                                onStart: () => setIsSpeaking(true),
                                onEnd: () => setIsSpeaking(false),
                                onError: () => {
                                  setIsSpeaking(false);
                                  setErrorMsg(copy.errors.TTS_UNAVAILABLE);
                                },
                              })}
                            >
                              {copy.replayBtn}
                            </button>
                          </div>
                        )}
                      </div>
                      <p style={{ margin: 0 }}>{msg.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {facts && facts.complaintDescription && (
                <div className="review-details" style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 8, padding: 12 }}>
                  <p style={{ margin: '0 0 6px' }}><strong>{copy.previewLabel}</strong></p>
                  <p style={{ margin: '0 0 4px', fontSize: '13px' }}><strong>Description:</strong> {facts.complaintDescription}</p>
                  <p style={{ margin: '0 0 4px', fontSize: '13px' }}><strong>Candidate Dept:</strong> {facts.candidateDepartmentCode || 'Needs clarification'}</p>
                  <p style={{ margin: '0 0 4px', fontSize: '13px' }}><strong>Duration:</strong> {facts.durationText || '—'}</p>
                  <p style={{ margin: '0 0 4px', fontSize: '13px' }}><strong>Location/Landmark:</strong> {facts.localityText || facts.landmarkText || '—'}</p>
                  <p style={{ margin: '0 0 8px', fontSize: '12px', color: '#475569' }}>{copy.notSubmittedNote}</p>
                  {typeof onApplyExtractedFields === 'function' && (
                    <button type="button" className="secondary-btn" onClick={handleApplyToForm}>
                      {copy.applyBtn}
                    </button>
                  )}
                  {appliedMsg && (
                    <p role="status" style={{ margin: '8px 0 0', fontSize: '12.5px', color: '#166534' }}>
                      {appliedMsg}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
