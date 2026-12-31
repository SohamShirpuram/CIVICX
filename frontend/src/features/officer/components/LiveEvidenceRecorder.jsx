import React, { useCallback, useEffect, useRef, useState } from 'react';
import { officerApi } from '../services/officerApi.js';

export const START_WINDOW_SECONDS = 10;
export const MAX_VIDEO_CLIPS = 5;
export const MAX_CLIP_DURATION_SECONDS = 60;
export const MAX_CLIP_BYTES = 50 * 1024 * 1024;

export function classifyGpsAccuracy(accuracyMeters) {
  if (accuracyMeters == null || !Number.isFinite(accuracyMeters) || accuracyMeters < 0) return 'UNKNOWN';
  if (accuracyMeters <= 20) return 'GOOD';
  if (accuracyMeters <= 50) return 'LIMITED';
  return 'LOW_ACCURACY';
}

async function computeBlobSha256Hex(blob) {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  const buf = await blob.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Extension 04 — Mandatory Officer Live Video + GPS Field Evidence Recorder.
 *
 * Implements:
 * - 10-second recording-start countdown after camera & GPS session init (timeout -> retry without reload)
 * - Multiple clips (max 5, <=60s, <=50 MB), per-clip preview, delete before submit, SHA-256 client digest
 * - Live GPS monitoring via Geolocation API with GOOD/LIMITED/LOW_ACCURACY tiers
 * - Explicit officer confirmation before completion submission
 * - Honest disclaimer: GPS NEVER proves physical work completion or video authenticity.
 */
export default function LiveEvidenceRecorder({ complaint = null, onSessionCompleted = null }) {
  const referenceId = complaint?.referenceId || '';
  const [stage, setStage] = useState('READY_TO_CAPTURE');
  const [session, setSession] = useState(null);
  const [countdown, setCountdown] = useState(START_WINDOW_SECONDS);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [clips, setClips] = useState([]);
  const [gps, setGps] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('');
  const [cameraStatus, setCameraStatus] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const videoPreviewRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const countdownTimerRef = useRef(null);
  const recordTimerRef = useRef(null);
  const watchIdRef = useRef(null);
  const recordSecondsRef = useRef(0);

  const stopTimers = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  }, []);

  const stopMediaAndGps = useCallback(() => {
    stopTimers();
    try {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    } catch {
      // Ignore stop errors.
    }
    streamRef.current?.getTracks?.().forEach((t) => t.stop());
    streamRef.current = null;
    if (watchIdRef.current != null && typeof navigator !== 'undefined' && navigator.geolocation?.clearWatch) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, [stopTimers]);

  useEffect(() => () => {
    stopMediaAndGps();
    clips.forEach((c) => c.previewUrl && URL.revokeObjectURL(c.previewUrl));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const startGpsWatch = useCallback(() => {
    setGpsStatus('Acquiring GPS location…');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('GPS unavailable in this browser.');
      return;
    }
    const onPos = (pos) => {
      const { latitude, longitude, accuracy } = pos.coords || {};
      if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
        const tier = classifyGpsAccuracy(accuracy);
        setGps({
          latitude,
          longitude,
          accuracyMeters: Number.isFinite(accuracy) ? accuracy : null,
          tier,
          capturedAt: new Date().toISOString(),
        });
        setGpsStatus(`GPS acquired (±${Math.round(accuracy || 0)} m · ${tier})`);
      }
    };
    const onErr = () => {
      setGpsStatus('GPS permission denied or unavailable. Retry location before submission.');
    };
    navigator.geolocation.getCurrentPosition(onPos, onErr, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
    if (typeof navigator.geolocation.watchPosition === 'function') {
      watchIdRef.current = navigator.geolocation.watchPosition(onPos, onErr, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      });
    }
  }, []);

  const startCountdownWindow = useCallback(() => {
    stopTimers();
    setCountdown(START_WINDOW_SECONDS);
    setStage('START_COUNTDOWN');
    countdownTimerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          stopTimers();
          streamRef.current?.getTracks?.().forEach((t) => t.stop());
          streamRef.current = null;
          setCameraStatus('Timed out');
          setStage('CAPTURE_TIMEOUT');
          setError('Recording was not started within 10 seconds. Please retry to capture your work evidence.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [stopTimers]);

  const handleStartEvidenceCapture = async () => {
    setError('');
    stopMediaAndGps();
    setStage('REQUESTING_PERMISSIONS');
    setCameraStatus('Requesting camera permission…');
    startGpsWatch();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setCameraStatus('Unavailable');
      setStage('CAPTURE_FAILED');
      setError('Live camera recording is not supported in this browser. Use photo upload fallback.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
      }
      setCameraStatus('Camera active (ready)');
      if (!session && referenceId && typeof officerApi.createCaptureSession === 'function') {
        const created = await officerApi.createCaptureSession(referenceId);
        setSession(created);
      }
      startCountdownWindow();
    } catch {
      setCameraStatus('Permission denied / unavailable');
      setStage('CAPTURE_FAILED');
      setError('Camera permission was denied or unavailable. Please check permissions and retry.');
    }
  };

  const handleStartRecording = () => {
    if (!streamRef.current) {
      setError('Camera stream is not active. Click Retry Capture.');
      return;
    }
    if (clips.length >= MAX_VIDEO_CLIPS) {
      setError(`Maximum of ${MAX_VIDEO_CLIPS} video clips reached.`);
      return;
    }
    stopTimers();
    setError('');
    chunksRef.current = [];
    recordSecondsRef.current = 0;
    setRecordSeconds(0);

    try {
      const rec = new MediaRecorder(streamRef.current);
      recorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stopTimers();
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'video/webm' });
        if (blob.size === 0 || blob.size > MAX_CLIP_BYTES) {
          setError('Recorded clip was empty or exceeded 50 MB.');
          setStage('EVIDENCE_REVIEW');
          return;
        }
        const sha256 = await computeBlobSha256Hex(blob);
        const previewUrl = URL.createObjectURL(blob);
        const newClip = {
          id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          blob,
          previewUrl,
          sizeBytes: blob.size,
          durationSeconds: Math.max(1, recordSecondsRef.current),
          sha256,
          uploadStatus: 'LOCAL',
        };
        setClips((prev) => [...prev, newClip]);
        streamRef.current?.getTracks?.().forEach((t) => t.stop());
        streamRef.current = null;
        setCameraStatus('Clip captured');
        setStage('EVIDENCE_REVIEW');
      };
      rec.start();
      setStage('RECORDING_ACTIVE');
      recordTimerRef.current = setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
        if (recordSecondsRef.current >= MAX_CLIP_DURATION_SECONDS) {
          rec.stop();
        }
      }, 1000);
    } catch {
      setError('Could not start video recording. Please retry capture.');
      setStage('CAPTURE_FAILED');
    }
  };

  const handleStopRecording = () => {
    stopTimers();
    try {
      recorderRef.current?.stop?.();
    } catch {
      setStage('EVIDENCE_REVIEW');
    }
  };

  const handleDeleteClip = (clipId) => {
    setClips((prev) => {
      const target = prev.find((c) => c.id === clipId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((c) => c.id !== clipId);
    });
  };

  const handleUploadAndComplete = async () => {
    setError('');
    if (clips.length === 0) {
      setError('At least one recorded video clip is required.');
      return;
    }
    if (!gps) {
      setError('Live GPS coordinates are required before completing submission.');
      return;
    }
    if (!confirmed) {
      setError('Please confirm that these videos and location details represent actual completed work.');
      return;
    }
    if (!session?.sessionId || !referenceId) {
      setError('Active capture session missing. Click Retry Capture to start a fresh session.');
      return;
    }

    setBusy(true);
    setStage('UPLOADING');
    try {
      for (const clip of clips) {
        if (clip.uploadStatus === 'UPLOADED') continue;
        const ext = (clip.blob.type || '').includes('mp4') ? 'mp4' : 'webm';
        const file = new File([clip.blob], `evidence-${clip.id}.${ext}`, { type: clip.blob.type || 'video/webm' });
        await officerApi.uploadCaptureClip(referenceId, session.sessionId, {
          file,
          clientSha256: clip.sha256,
          durationSeconds: clip.durationSeconds,
          latitude: gps.latitude,
          longitude: gps.longitude,
          accuracyMeters: gps.accuracyMeters ?? 0,
        });
        setClips((prev) => prev.map((c) => (c.id === clip.id ? { ...c, uploadStatus: 'UPLOADED' } : c)));
      }
      setStage('VALIDATING');
      const result = await officerApi.completeCaptureSession(referenceId, session.sessionId, {
        confirmedWorkCompleted: true,
        latitude: gps.latitude,
        longitude: gps.longitude,
        accuracyMeters: gps.accuracyMeters ?? 0,
      });
      stopMediaAndGps();
      setStage('SUBMITTED');
      onSessionCompleted?.(result);
    } catch (err) {
      setStage('CAPTURE_FAILED');
      setError(err?.message || 'Evidence upload or validation failed. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="review-details" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
        <strong>Live Completion Video &amp; GPS Evidence ({referenceId || 'Complaint'})</strong>
        <div>Stage: <code>{stage}</code> · Camera: {cameraStatus || 'Idle'} · {gpsStatus || 'GPS not started'}</div>
        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
          GPS coordinates are supporting evidence only and do <strong>not</strong> prove physical work completion.
        </div>
      </div>

      {stage === 'START_COUNTDOWN' && (
        <div role="status" aria-live="assertive" style={{ padding: '8px 12px', borderRadius: 6, background: '#fef3c7', border: '1px solid #f59e0b', fontWeight: 700, fontSize: '0.86rem' }}>
          Start recording within {countdown}s (press Start Recording now).
        </div>
      )}

      {error && (
        <p role="alert" style={{ margin: 0, fontSize: '0.82rem', color: 'var(--gov-red)' }}>
          {error}
        </p>
      )}

      <video
        ref={videoPreviewRef}
        autoPlay
        muted
        playsInline
        style={{
          width: '100%',
          maxHeight: 200,
          borderRadius: 6,
          background: '#0f172a',
          display: stage === 'START_COUNTDOWN' || stage === 'RECORDING_ACTIVE' ? 'block' : 'none',
        }}
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(stage === 'READY_TO_CAPTURE' || stage === 'CAPTURE_TIMEOUT' || stage === 'CAPTURE_FAILED' || stage === 'EVIDENCE_REVIEW') && clips.length < MAX_VIDEO_CLIPS && (
          <button type="button" className="btn btn-outline btn-sm" onClick={handleStartEvidenceCapture} disabled={busy}>
            {stage === 'CAPTURE_TIMEOUT' || stage === 'CAPTURE_FAILED' ? 'Retry Capture' : 'Start Evidence Capture'}
          </button>
        )}
        {stage === 'START_COUNTDOWN' && (
          <button type="button" className="btn btn-primary btn-sm" onClick={handleStartRecording}>
            Start Recording ({countdown}s)
          </button>
        )}
        {stage === 'RECORDING_ACTIVE' && (
          <button type="button" className="btn btn-primary btn-sm" onClick={handleStopRecording}>
            Stop Recording ({recordSeconds}s / {MAX_CLIP_DURATION_SECONDS}s)
          </button>
        )}
        {stage === 'CAPTURE_TIMEOUT' && (
          <button type="button" className="btn btn-outline btn-sm" onClick={handleStartEvidenceCapture}>
            Retry Camera
          </button>
        )}
      </div>

      {clips.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>
            Recorded Clips ({clips.length}/{MAX_VIDEO_CLIPS})
          </div>
          {clips.map((c, idx) => (
            <div key={c.id} style={{ border: '1px solid var(--border-color)', borderRadius: 6, padding: 8, fontSize: '0.78rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span>
                  Clip {idx + 1} · {c.durationSeconds}s · {Math.round(c.sizeBytes / 1024)} KB · <strong>{c.uploadStatus}</strong>
                </span>
                {c.uploadStatus !== 'UPLOADED' && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDeleteClip(c.id)}>
                    Delete Clip
                  </button>
                )}
              </div>
              <video src={c.previewUrl} controls style={{ maxWidth: '100%', maxHeight: 140, borderRadius: 4 }} />
            </div>
          ))}

          <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: '0.8rem', marginTop: 4 }}>
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            <span>
              I confirm that these videos and location details represent the actual work completed at the complaint location.
            </span>
          </label>

          {stage !== 'SUBMITTED' && (
            <button type="button" className="btn btn-primary btn-sm" onClick={handleUploadAndComplete} disabled={busy || !confirmed}>
              {busy ? 'Uploading & Validating…' : 'Submit Completion Evidence'}
            </button>
          )}
        </div>
      )}

      {stage === 'SUBMITTED' && (
        <p role="status" style={{ margin: 0, fontSize: '0.82rem', color: '#166534', fontWeight: 600 }}>
          Completion video &amp; GPS evidence validated. Pending citizen verification.
        </p>
      )}
    </div>
  );
}
