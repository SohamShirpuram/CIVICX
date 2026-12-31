/**
 * Browser SpeechRecognition & SpeechSynthesis helpers for Talk to GURU AI.
 *
 * Explicitly transparent:
 * - Browser voice APIs are client-side fallbacks (no server STT/TTS claimed).
 * - Does not claim continuous real-time audio streaming.
 * - Never accesses Web Storage or transmits credentials.
 */

export const SPEECH_LANG_TAGS = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

export function toLangCode(language = 'English') {
  if (language === 'Marathi' || language === 'mr') return 'mr';
  if (language === 'Hindi' || language === 'hi') return 'hi';
  return 'en';
}

export function toSpeechLocale(language = 'English') {
  const code = toLangCode(language);
  return SPEECH_LANG_TAGS[code] || 'en-IN';
}

export function detectSpeechCapabilities(win = typeof window !== 'undefined' ? window : null) {
  if (!win) {
    return { speechRecognition: false, speechSynthesis: false, mediaRecorder: false };
  }
  return {
    speechRecognition: Boolean(win.SpeechRecognition || win.webkitSpeechRecognition),
    speechSynthesis: Boolean(win.speechSynthesis && typeof win.SpeechSynthesisUtterance === 'function'),
    mediaRecorder: Boolean(win.MediaRecorder),
  };
}

export function pickBestVoice(voices, language = 'English') {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const targetLocale = toSpeechLocale(language).toLowerCase();
  const targetPrefix = toLangCode(language).toLowerCase();

  const exact = voices.find((v) => String(v?.lang || '').toLowerCase() === targetLocale);
  if (exact) return exact;

  const prefix = voices.find((v) => String(v?.lang || '').toLowerCase().startsWith(targetPrefix));
  if (prefix) return prefix;

  return null;
}

export function mapSpeechErrorToCode(rawError) {
  const err = String(rawError || '').toLowerCase();
  if (err === 'not-allowed' || err === 'service-not-allowed') return 'MIC_DENIED';
  if (err === 'audio-capture') return 'MIC_UNAVAILABLE';
  if (err === 'no-speech') return 'NO_SPEECH';
  if (err === 'network') return 'NETWORK_ERROR';
  if (err === 'aborted') return 'STOPPED';
  return 'SPEECH_ERROR';
}

/**
 * Ensures only one utterance plays at a time (cancels prior speech before speaking).
 */
export function createSpeechPlaybackController({
  getSynth = () => (typeof window !== 'undefined' ? window.speechSynthesis : null),
  createUtterance = (text) =>
    typeof window !== 'undefined' && typeof window.SpeechSynthesisUtterance === 'function'
      ? new window.SpeechSynthesisUtterance(text)
      : null,
} = {}) {
  let lastText = '';
  let lastLang = 'en';

  function stop() {
    const synth = getSynth();
    if (synth && typeof synth.cancel === 'function') {
      try {
        synth.cancel();
      } catch {
        // Ignore browser cancellation errors.
      }
    }
  }

  function play(text, language = 'en', { onStart, onEnd, onError } = {}) {
    const clean = String(text || '').trim();
    if (!clean) return false;
    const synth = getSynth();
    if (!synth || typeof synth.speak !== 'function') {
      onError?.('TTS_UNAVAILABLE');
      return false;
    }
    const utterance = createUtterance(clean);
    if (!utterance) {
      onError?.('TTS_UNAVAILABLE');
      return false;
    }
    stop(); // Prevent overlapping playback.
    lastText = clean;
    lastLang = toLangCode(language);
    utterance.lang = toSpeechLocale(lastLang);
    if (typeof synth.getVoices === 'function') {
      const voice = pickBestVoice(synth.getVoices(), lastLang);
      if (voice) utterance.voice = voice;
    }
    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onError?.('TTS_UNAVAILABLE');
    try {
      synth.speak(utterance);
      return true;
    } catch {
      onError?.('TTS_UNAVAILABLE');
      return false;
    }
  }

  function replay(callbacks = {}) {
    if (!lastText) return false;
    return play(lastText, lastLang, callbacks);
  }

  return { play, replay, stop };
}

const GURU_VOICE_COPY = {
  en: {
    toggleOpen: 'Talk to GURU AI (Voice Assistant)',
    toggleClose: 'Hide GURU AI Assistant',
    title: 'Talk to GURU AI',
    subtitle: 'Speak or type in Marathi, Hindi, or English. Review and confirm in the form below before submitting.',
    fallbackBadge: 'Browser Voice Fallback (Server STT/TTS not configured)',
    signInNotice: 'Sign in with your Citizen account to start a GURU AI conversation. You can still use the manual form below.',
    startMic: 'Start Speaking',
    stopMic: 'Stop Listening',
    listening: 'Listening… speak clearly, then pause or press Stop.',
    transcriptLabel: 'Recognized Transcript (editable before sending)',
    transcriptPlaceholder: 'Speak using the microphone or type your complaint here…',
    sendBtn: 'Send to GURU AI',
    sending: 'Thinking…',
    switchToText: 'Type instead',
    uploadAudioLabel: 'Or upload audio (server STT)',
    playBtn: 'Listen',
    replayBtn: 'Replay',
    stopAudioBtn: 'Stop Audio',
    applyBtn: 'Apply to Complaint Form',
    appliedNotice: 'Details copied to the form below. Please review, add any missing info, and explicitly confirm before submitting.',
    newChatBtn: 'New Conversation',
    endChatBtn: 'End',
    retryBtn: 'Retry',
    previewLabel: 'Extracted Details (Not Submitted Yet)',
    notSubmittedNote: 'Preview only — complaints are submitted only after you explicitly confirm below.',
    persistenceNote: 'Temporary in-memory session (not permanently stored; no raw audio retained).',
    errors: {
      MIC_DENIED: 'Microphone permission was denied. Please allow microphone access or type your message.',
      MIC_UNAVAILABLE: 'No microphone was found on this device. Please use text input instead.',
      UNSUPPORTED: 'Speech recognition is not supported in this browser. Please type your message or upload an audio file.',
      NO_SPEECH: 'No speech was detected. Please try again closer to the microphone or type below.',
      NETWORK_ERROR: 'Network error during speech recognition. Please retry or use text input.',
      STT_UNAVAILABLE: 'Server speech-to-text is currently unavailable (not configured). Please use the microphone fallback or type.',
      TTS_UNAVAILABLE: 'Voice playback is unavailable in this browser. The response is displayed as text.',
      SPEECH_ERROR: 'Could not recognize speech clearly. Please retry or edit/type your message.',
      STOPPED: 'Listening stopped.',
    },
  },
  hi: {
    toggleOpen: 'GURU AI से बोलें (वॉइस सहायक)',
    toggleClose: 'GURU AI सहायक छिपाएँ',
    title: 'GURU AI से बात करें',
    subtitle: 'मराठी, हिंदी या अंग्रेजी में बोलें या लिखें। सबमिट करने से पहले नीचे फॉर्म में समीक्षा और पुष्टि करें।',
    fallbackBadge: 'ब्राउज़र वॉइस फ़ॉलबैक (सर्वर STT/TTS कॉन्फ़िगर नहीं)',
    signInNotice: 'GURU AI संवाद शुरू करने के लिए अपने नागरिक खाते से साइन इन करें। आप नीचे मैनुअल फॉर्म का उपयोग कर सकते हैं।',
    startMic: 'बोलना शुरू करें',
    stopMic: 'सुनना बंद करें',
    listening: 'सुन रहे हैं… स्पष्ट बोलें, फिर रुकें या बंद दबाएँ।',
    transcriptLabel: 'पहचाना गया टेक्स्ट (भेजने से पहले संपादन योग्य)',
    transcriptPlaceholder: 'माइक्रोफ़ोन से बोलें या अपनी शिकायत यहाँ लिखें…',
    sendBtn: 'GURU AI को भेजें',
    sending: 'प्रतीक्षा करें…',
    switchToText: 'लिखकर बताएँ',
    uploadAudioLabel: 'या ऑडियो अपलोड करें (सर्वर STT)',
    playBtn: 'सुनें',
    replayBtn: 'दोबारा सुनें',
    stopAudioBtn: 'आवाज़ रोकें',
    applyBtn: 'शिकायत फॉर्म में भरें',
    appliedNotice: 'विवरण नीचे फॉर्म में कॉपी हो गया है। कृपया जांचें और सबमिट करने से पहले स्पष्ट पुष्टि करें।',
    newChatBtn: 'नया संवाद',
    endChatBtn: 'समाप्त',
    retryBtn: 'पुनः प्रयास',
    previewLabel: 'निकाला गया विवरण (अभी सबमिट नहीं हुआ)',
    notSubmittedNote: 'केवल पूर्वावलोकन — आपकी स्पष्ट पुष्टि के बाद ही शिकायत दर्ज होगी।',
    persistenceNote: 'अस्थायी मेमोरी सत्र (स्थायी रूप से सहेजा नहीं जाता; कोई कच्चा ऑडियो संग्रहीत नहीं)।',
    errors: {
      MIC_DENIED: 'माइक्रोफ़ोन अनुमति अस्वीकृत हुई। कृपया अनुमति दें या लिखकर संदेश भेजें।',
      MIC_UNAVAILABLE: 'इस डिवाइस पर माइक्रोफ़ोन नहीं मिला। कृपया लिखकर बताएँ।',
      UNSUPPORTED: 'इस ब्राउज़र में वॉइस पहचान समर्थित नहीं है। कृपया लिखें या ऑडियो अपलोड करें।',
      NO_SPEECH: 'कोई आवाज़ नहीं मिली। कृपया फिर से बोलें या नीचे लिखें।',
      NETWORK_ERROR: 'वॉइस पहचान के दौरान नेटवर्क त्रुटि हुई। कृपया पुनः प्रयास करें या लिखें।',
      STT_UNAVAILABLE: 'सर्वर स्पीच-टू-टेक्स्ट अभी उपलब्ध नहीं है। कृपया ब्राउज़र माइक या टेक्स्ट का उपयोग करें।',
      TTS_UNAVAILABLE: 'इस ब्राउज़र में वॉइस प्लेबैक उपलब्ध नहीं है। उत्तर टेक्स्ट में दिखाया गया है।',
      SPEECH_ERROR: 'आवाज़ स्पष्ट रूप से समझ नहीं आई। कृपया पुनः प्रयास करें या टेक्स्ट संपादित करें।',
      STOPPED: 'सुनना बंद किया गया।',
    },
  },
  mr: {
    toggleOpen: 'GURU AI शी बोला (आवाज सहाय्यक)',
    toggleClose: 'GURU AI सहाय्यक लपवा',
    title: 'GURU AI शी संवाद साधा',
    subtitle: 'मराठी, हिंदी किंवा इंग्रजीत बोला किंवा लिहा. सादर करण्यापूर्वी खालील फॉर्ममध्ये तपासून पुष्टी करा.',
    fallbackBadge: 'ब्राउझर आवाज पर्याय (सर्व्हर STT/TTS कॉन्फिगर नाही)',
    signInNotice: 'GURU AI संवाद सुरू करण्यासाठी तुमच्या नागरिक खात्याने साईन इन करा. तुम्ही खालील मॅन्युअल फॉर्म वापरू शकता.',
    startMic: 'बोलायला सुरुवात करा',
    stopMic: 'ऐकणे थांबवा',
    listening: 'ऐकत आहे… स्पष्ट बोला, नंतर थांबा किंवा थांबवा दाबा.',
    transcriptLabel: 'ओळखलेला मजकूर (पाठवण्यापूर्वी बदलता येईल)',
    transcriptPlaceholder: 'मायक्रोफोनने बोला किंवा तुमची तक्रार येथे लिहा…',
    sendBtn: 'GURU AI ला पाठवा',
    sending: 'प्रक्रिया सुरू…',
    switchToText: 'टाइप करा',
    uploadAudioLabel: 'किंवा ऑडिओ अपलोड करा (सर्व्हर STT)',
    playBtn: 'ऐका',
    replayBtn: 'पुन्हा ऐका',
    stopAudioBtn: 'आवाज थांबवा',
    applyBtn: 'तक्रार फॉर्ममध्ये भरा',
    appliedNotice: 'तपशील खालील फॉर्ममध्ये कॉपी झाला आहे. कृपया तपासा आणि सादर करण्यापूर्वी स्पष्ट पुष्टी करा.',
    newChatBtn: 'नवीन संवाद',
    endChatBtn: 'बंद करा',
    retryBtn: 'पुन्हा प्रयत्न',
    previewLabel: 'तयार झालेला तपशील (अजून सादर नाही)',
    notSubmittedNote: 'केवळ पूर्वावलोकन — तुमच्या स्पष्ट पुष्टीनंतरच तक्रार नोंदवली जाईल.',
    persistenceNote: 'तात्पुरते मेमरी सत्र (कायमस्वरूपी जतन नाही; कच्चा ऑडिओ ठेवला जात नाही).',
    errors: {
      MIC_DENIED: 'मायक्रोफोन परवानगी नाकारली गेली. कृपया परवानगी द्या किंवा मजकूर लिहा.',
      MIC_UNAVAILABLE: 'या उपकरणात मायक्रोफोन आढळला नाही. कृपया मजकूर लिहा.',
      UNSUPPORTED: 'या ब्राउझरमध्ये आवाज ओळख उपलब्ध नाही. कृपया टाइप करा किंवा ऑडिओ अपलोड करा.',
      NO_SPEECH: 'कोणताही आवाज आढळला नाही. कृपया पुन्हा प्रयत्न करा किंवा खाली लिहा.',
      NETWORK_ERROR: 'आवाज ओळखताना नेटवर्क त्रुटी आली. कृपया पुन्हा प्रयत्न करा किंवा लिहा.',
      STT_UNAVAILABLE: 'सर्व्हर स्पीच-टू-टेक्स्ट सध्या उपलब्ध नाही. कृपया ब्राउझर माइक किंवा मजकूर वापरा.',
      TTS_UNAVAILABLE: 'या ब्राउझरमध्ये आवाज प्लेबॅक उपलब्ध नाही. उत्तर मजकुरात दाखवले आहे.',
      SPEECH_ERROR: 'आवाज स्पष्टपणे ओळखता आला नाही. कृपया पुन्हा प्रयत्न करा किंवा मजकूर बदला.',
      STOPPED: 'ऐकणे थांबवले.',
    },
  },
};

export function getGuruVoiceCopy(language = 'English') {
  return GURU_VOICE_COPY[toLangCode(language)] || GURU_VOICE_COPY.en;
}
