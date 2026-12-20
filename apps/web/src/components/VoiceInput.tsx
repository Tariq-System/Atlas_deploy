// @ts-nocheck
'use client';
import { useEffect, useRef, useState } from 'react';
import { Button, Icon, useErrorToast } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useI18n } from '@/i18n';

const MAX_SECONDS = 90;
const VOICE_LANGUAGES = [
  ['ar', 'العربية'],
  ['en', 'English'],
  ['fr', 'Français'],
];
const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];

/**
 * Voice input for the description: records from the microphone, sends the recording to the server (which holds the key of the
 * speech-to-text service) and hands the text back. The text is added to the box, so it can be read and changed before generating.
 */
export function VoiceInput({ onText, disabled }) {
  const { t, locale, fmtNumber } = useI18n();
  const onError = useErrorToast();
  const [phase, setPhase] = useState('idle'); // idle | recording | sending
  const [seconds, setSeconds] = useState(0);
  const [language, setLanguage] = useState(locale === 'en' ? 'en' : 'ar');
  const [problem, setProblem] = useState('');
  const rec = useRef(null);
  const stream = useRef(null);
  const timer = useRef(null);
  const chunks = useRef([]);
  const sink = useRef(onText);
  sink.current = onText;

  const release = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((x) => x.stop());
    stream.current = null;
  };
  useEffect(() => release, []);

  const send = async (blob) => {
    setPhase('sending');
    try {
      const res = await fetch(`/api/proxy/smart-create/transcribe?language=${language}`, { method: 'POST', headers: { 'content-type': blob.type || 'audio/webm' }, body: blob, credentials: 'same-origin' });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new ApiError(res.status, data?.code ?? 'unknown', data?.params ?? {});
      sink.current(data.text);
    } catch (e) {
      onError(e instanceof ApiError ? e : new ApiError(0, 'network_error'));
    } finally {
      setPhase('idle');
    }
  };

  const start = async () => {
    setProblem('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setProblem(t('sc.voice.unsupported'));
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      // tell the cases apart: refused, no microphone, or one that another program is holding
      const n = e?.name;
      setProblem(t(n === 'NotFoundError' || n === 'OverconstrainedError' ? 'sc.voice.noDevice' : n === 'NotReadableError' || n === 'AbortError' ? 'sc.voice.busy' : 'sc.voice.denied'));
      return;
    }
    const mime = MIME_TYPES.find((m) => MediaRecorder.isTypeSupported(m));
    const r = new MediaRecorder(stream.current, mime ? { mimeType: mime } : undefined);
    chunks.current = [];
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = () => {
      release();
      const blob = new Blob(chunks.current, { type: r.mimeType || mime || 'audio/webm' });
      chunks.current = [];
      if (blob.size < 1200) {
        setPhase('idle');
        setProblem(t('sc.voice.tooShort'));
      } else void send(blob);
    };
    rec.current = r;
    r.start();
    setSeconds(0);
    setPhase('recording');
    timer.current = setInterval(() => {
      setSeconds((n) => {
        if (n + 1 >= MAX_SECONDS && rec.current?.state === 'recording') rec.current.stop();
        return n + 1;
      });
    }, 1000);
  };
  const stop = () => rec.current?.state === 'recording' && rec.current.stop();

  return (
    <div className="sc-voice">
      <div className="sc-voice-row">
        {phase === 'recording' ? (
          <Button variant="primary" onClick={stop} className="sc-voice-stop">
            <Icon name="stop" /> {t('sc.voice.stop')}
          </Button>
        ) : (
          <Button onClick={start} disabled={disabled || phase === 'sending'} aria-describedby="sc-voice-hint">
            <Icon name="mic" /> {t('sc.voice.start')}
          </Button>
        )}
        <label className="small sc-voice-lang">
          {t('sc.voice.lang')}{' '}
          <select className="field" aria-label={t('sc.voice.lang')} value={language} disabled={phase !== 'idle'} onChange={(e) => setLanguage(e.target.value)}>
            {VOICE_LANGUAGES.map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <span role="status" aria-live="polite" className="small sc-voice-state" data-phase={phase}>
          {phase === 'recording' ? (
            <>
              <span className="sc-rec-dot" aria-hidden="true" /> {t('sc.voice.recording', { n: fmtNumber(seconds), max: fmtNumber(MAX_SECONDS) })}
            </>
          ) : phase === 'sending' ? (
            t('sc.voice.sending')
          ) : null}
        </span>
      </div>
      {problem ? (
        <p className="small" role="alert">
          {problem}
        </p>
      ) : null}
      <p className="small muted" id="sc-voice-hint">
        {t('sc.voice.hint')}
      </p>
    </div>
  );
}

