import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createSpeechPlaybackController,
  getGuruVoiceCopy,
  mapSpeechErrorToCode,
  pickBestVoice,
  toLangCode,
  toSpeechLocale,
} from './guruSpeech.js';

const root = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('maps language codes and locales cleanly for en, hi, mr', () => {
  assert.equal(toLangCode('Marathi'), 'mr');
  assert.equal(toLangCode('Hindi'), 'hi');
  assert.equal(toLangCode('English'), 'en');
  assert.equal(toSpeechLocale('Marathi'), 'mr-IN');
  assert.equal(toSpeechLocale('Hindi'), 'hi-IN');
  assert.equal(toSpeechLocale('English'), 'en-IN');
});

test('pickBestVoice selects exact locale or language prefix and returns null when missing', () => {
  const voices = [
    { name: 'EN Voice', lang: 'en-US' },
    { name: 'HI Voice', lang: 'hi-IN' },
    { name: 'MR Voice', lang: 'mr-IN' },
  ];
  assert.equal(pickBestVoice(voices, 'Marathi').name, 'MR Voice');
  assert.equal(pickBestVoice(voices, 'Hindi').name, 'HI Voice');
  assert.equal(pickBestVoice(voices, 'English').name, 'EN Voice');
  assert.equal(pickBestVoice([{ name: 'FR', lang: 'fr-FR' }], 'Marathi'), null);
});

test('mapSpeechErrorToCode maps all browser microphone and recognition errors', () => {
  assert.equal(mapSpeechErrorToCode('not-allowed'), 'MIC_DENIED');
  assert.equal(mapSpeechErrorToCode('service-not-allowed'), 'MIC_DENIED');
  assert.equal(mapSpeechErrorToCode('audio-capture'), 'MIC_UNAVAILABLE');
  assert.equal(mapSpeechErrorToCode('no-speech'), 'NO_SPEECH');
  assert.equal(mapSpeechErrorToCode('network'), 'NETWORK_ERROR');
  assert.equal(mapSpeechErrorToCode('aborted'), 'STOPPED');
  assert.equal(mapSpeechErrorToCode('unknown-thing'), 'SPEECH_ERROR');
});

test('createSpeechPlaybackController cancels prior speech, supports replay and stop, and handles missing synth', () => {
  const calls = [];
  const synth = {
    cancel: () => calls.push('cancel'),
    speak: (u) => {
      calls.push(`speak:${u.lang}:${u.text}`);
      u.onstart?.();
      u.onend?.();
    },
    getVoices: () => [{ name: 'MR', lang: 'mr-IN' }],
  };
  const ctrl = createSpeechPlaybackController({
    getSynth: () => synth,
    createUtterance: (text) => ({ text, lang: '', voice: null }),
  });

  assert.equal(ctrl.play('Namaskar', 'mr'), true);
  assert.deepEqual(calls, ['cancel', 'speak:mr-IN:Namaskar']);

  calls.length = 0;
  assert.equal(ctrl.replay(), true);
  assert.deepEqual(calls, ['cancel', 'speak:mr-IN:Namaskar']);

  calls.length = 0;
  ctrl.stop();
  assert.deepEqual(calls, ['cancel']);

  // Missing speechSynthesis triggers honest TTS_UNAVAILABLE error
  let errCode = null;
  const noSynth = createSpeechPlaybackController({ getSynth: () => null });
  assert.equal(noSynth.play('Hello', 'en', { onError: (c) => { errCode = c; } }), false);
  assert.equal(errCode, 'TTS_UNAVAILABLE');
});

test('getGuruVoiceCopy provides complete trilingual en/hi/mr error and UI messages', () => {
  for (const lang of ['English', 'Hindi', 'Marathi']) {
    const c = getGuruVoiceCopy(lang);
    assert.ok(c.startMic && c.stopMic && c.transcriptLabel && c.applyBtn);
    for (const key of ['MIC_DENIED', 'MIC_UNAVAILABLE', 'UNSUPPORTED', 'NO_SPEECH', 'NETWORK_ERROR', 'STT_UNAVAILABLE', 'TTS_UNAVAILABLE', 'SPEECH_ERROR', 'STOPPED']) {
      assert.ok(c.errors[key], `Missing ${key} for ${lang}`);
    }
  }
});

test('TalkToGuruPanel reuses transcribeAudio, allows transcript edit, never auto-submits, and keeps manual form intact', () => {
  const api = read('api/citizenApi.js');
  const panel = read('components/TalkToGuruPanel.jsx');
  const reg = read('components/RegisterPage.jsx');
  assert.match(api, /\/api\/v1\/ai\/capabilities/);
  assert.match(api, /GURU_CHAT_DISABLED/);
  assert.match(panel, /transcribeAudio/);
  assert.match(panel, /<textarea/);
  assert.match(panel, /onApplyExtractedFields/);
  assert.match(panel, /securityWarning/);
  assert.doesNotMatch(panel, /confirmDraft\(/);
  assert.doesNotMatch(panel, /\blocalStorage\.(?:setItem|getItem|removeItem)\b/);
  assert.doesNotMatch(panel, /HF_TOKEN/);
  assert.match(reg, /<TalkToGuruPanel/);
  assert.match(reg, /<form[\s\S]*className="complaint-form"/);
});

test('staffApi exposes ROLE_ADMIN security detection helpers', () => {
  const staffApi = read('api/staffApi.js');
  assert.match(staffApi, /\/api\/v1\/admin\/security\/detections/);
  assert.match(staffApi, /\/api\/v1\/admin\/security\/audit-chain\/verify/);
});
