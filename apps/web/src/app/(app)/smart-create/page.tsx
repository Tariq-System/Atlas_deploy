// @ts-nocheck
'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { DeleteProposalDialog } from '@/components/DeleteProposal';
import { ProposalNotice } from '@/components/ProposalNotice';
import { Badge, Button, Empty, ErrorBox, Field, Icon, LimitNote, Loading, PageHead, useErrorToast } from '@/components/ui';
import { api, ApiError, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

const MAX_DESCRIPTION = 1500;
const MAX_SECONDS = 90;
const VOICE_LANGUAGES = [
  ['ar', 'العربية'],
  ['en', 'English'],
  ['fr', 'Français'],
];
const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
const STATUS_TONE = { draft: 'info', submitted: 'warning', applied: 'success', discarded: undefined };

/**
 * Voice input for the description: records from the microphone, sends the recording to the server (which holds the key of the
 * speech-to-text service) and hands the text back. The text is added to the box, so it can be read and changed before generating.
 */
function VoiceInput({ onText, disabled }) {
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

export default function SmartCreatePage() {
  const { t, loc, fmtNumber, fmtDate } = useI18n();
  const { can } = useMe();
  const router = useRouter();
  const onError = useErrorToast();
  const status = useFetch('/smart-create/status');
  const depts = useFetch('/departments');
  const list = useFetch('/smart-create/proposals');
  const [form, setForm] = useState({ title: '', description: '', mainDepartmentId: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState('');
  const [warning, setWarning] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [removing, setRemoving] = useState(null);

  const rows = depts.data?.rows ?? [];
  const aiOff = status.data && !status.data.aiEnabled;
  const set = (k, v) => {
    setForm({ ...form, [k]: v });
    // a changed request needs a new check
    if (warning && (k === 'title' || k === 'description')) {
      setWarning(null);
      setConfirmed(false);
    }
  };
  // the spoken text joins what is already written, and stops at the length limit of the box
  const addSpoken = (text) => {
    setForm((f) => {
      const next = `${f.description.trim()} ${text}`.trim();
      return { ...f, description: next.slice(0, MAX_DESCRIPTION) };
    });
    setErrors((e) => ({ ...e, description: undefined }));
    if (warning) {
      setWarning(null);
      setConfirmed(false);
    }
  };
  const validate = () => {
    const e = {};
    if (!form.title.trim()) e.title = t('sc.required');
    if (!form.description.trim()) e.description = t('sc.required');
    if (!form.mainDepartmentId) e.mainDepartmentId = t('sc.required');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const body = () => ({
    title: form.title.trim(),
    description: form.description.trim(),
    mainDepartmentId: form.mainDepartmentId,
  });

  const generate = async () => {
    if (!validate()) return;
    setBusy(true);
    try {
      // 1. before the model is asked: does a system with this name or mission already exist?
      if (!confirmed) {
        setPhase(t('sc.phase.check'));
        const check = await api('/smart-create/check', { method: 'POST', body: { title: form.title.trim(), description: form.description.trim() } });
        if (check.warning) {
          setWarning(check);
          setBusy(false);
          setPhase('');
          return;
        }
      }
      // 2. the proposal
      setPhase(t('sc.phase.generate'));
      const p = await api('/smart-create/proposals', { method: 'POST', body: { ...body(), confirmSimilar: confirmed } });
      router.push(`/smart-create/${p.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'similar_system_exists') setWarning({ matches: e.params.matches ?? [], ai: e.params.ai ?? null, drafts: e.params.drafts ?? [] });
      else onError(e);
      setBusy(false);
      setPhase('');
    }
  };

  const deptOption = (d) => (
    <option key={d.id} value={d.id}>
      {loc(d.nameEn, d.nameAr)}
    </option>
  );

  return (
    <>
      <PageHead eyebrow={t('nav.sec.architecture')} title={t('sc.title')} lede={t('sc.lede')} />
      <ProposalNotice />
      {aiOff ? (
        <div className="banner" data-tone="danger" role="alert">
          <p>{t('sc.ai.off')}</p>
        </div>
      ) : null}

      {can('changeset.create') ? (
        <section className="section" aria-labelledby="sc-form-h">
          <h2 id="sc-form-h">{t('sc.form.title')}</h2>
          <div className="bunyan-surface" style={{ padding: 16, display: 'grid', gap: 12 }}>
            <Field label={`${t('sc.f.title')} *`} error={errors.title}>
              {(id) => <input id={id} className="field" value={form.title} maxLength={200} required aria-required="true" onChange={(e) => set('title', e.target.value)} />}
            </Field>
            <Field label={`${t('sc.f.description')} *`} hint={t('sc.f.description.hint')} error={errors.description}>
              {(id) => (
                <>
                  <textarea id={id} className="field" rows={7} value={form.description} maxLength={MAX_DESCRIPTION} required aria-required="true" aria-describedby="sc-desc-count" onChange={(e) => set('description', e.target.value)} />
                  <span id="sc-desc-count">
                    <LimitNote value={form.description} max={MAX_DESCRIPTION} />
                  </span>
                  {status.data?.sttEnabled ? <VoiceInput disabled={busy} onText={addSpoken} /> : null}
                </>
              )}
            </Field>
            <Field label={`${t('sc.f.main')} *`} error={errors.mainDepartmentId}>
              {(id) => (
                <select id={id} className="field" value={form.mainDepartmentId} required aria-required="true" onChange={(e) => set('mainDepartmentId', e.target.value)}>
                  <option value="">{t('sc.f.main.choose')}</option>
                  {rows.map(deptOption)}
                </select>
              )}
            </Field>

            {warning ? (
              <div className="banner" data-tone="warning" role="alert">
                <div>
                  <p>
                    <strong>{t('sc.dup.title')}</strong> {t('sc.dup.body')}
                  </p>
                  <ul>
                    {(warning.matches ?? []).map((m) => (
                      <li key={m.id}>
                        <Link href={`/repository/${m.id}`}>{loc(m.name, m.nameAr)}</Link> <Badge tone={m.match === 'exact' ? 'danger' : 'warning'}>{t(m.match === 'exact' ? 'sc.dup.exact' : 'sc.dup.similar')}</Badge>
                      </li>
                    ))}
                    {(warning.drafts ?? []).map((d) => (
                      <li key={d.id}>
                        <Link href={`/smart-create/${d.id}`}>{t('sc.dup.draft', { n: fmtNumber(d.number) })}</Link>
                      </li>
                    ))}
                  </ul>
                  {warning.ai && warning.ai.verdict !== 'ok' ? (
                    <p>
                      {t('sc.dup.ai')} {warning.ai.reason}{' '}
                      {warning.ai.related ? <Link href={`/repository/${warning.ai.related.id}`}>{loc(warning.ai.related.name, warning.ai.related.nameAr)}</Link> : null}
                    </p>
                  ) : null}
                  <label className="check-row">
                    <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> {t('sc.dup.confirm')}
                  </label>
                </div>
              </div>
            ) : null}

            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <Button variant="primary" disabled={busy || aiOff || (warning && !confirmed)} onClick={generate}>
                <Icon name="plus" /> {t('sc.generate')}
              </Button>
              {busy ? (
                <span role="status" aria-live="polite" className="small">
                  {phase}
                </span>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section" aria-labelledby="sc-list-h">
        <h2 id="sc-list-h">{t('sc.list.title')}</h2>
        {list.loading && !list.data ? <Loading /> : list.error ? <ErrorBox error={list.error} onRetry={list.reload} /> : !list.data.rows.length ? (
          <Empty>{t('sc.list.empty')}</Empty>
        ) : (
          <div className="bunyan-surface table-scroll">
            <table className="data-table">
              <caption className="impact-cap">{t('sc.list.count', { n: fmtNumber(list.data.rows.length) })}</caption>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">{t('sc.col.title')}</th>
                  <th scope="col">{t('sc.col.status')}</th>
                  <th scope="col">{t('sc.col.department')}</th>
                  <th scope="col">{t('sc.col.with')}</th>
                  <th scope="col">{t('sc.col.changeSet')}</th>
                  <th scope="col">{t('sc.col.date')}</th>
                  <th scope="col">{t('sc.col.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {list.data.rows.map((p) => (
                  <tr key={p.id}>
                    <td>{fmtNumber(p.number)}</td>
                    <td>
                      <Link href={`/smart-create/${p.id}`}>{p.title}</Link>
                    </td>
                    <td>
                      <Badge tone={STATUS_TONE[p.status]}>{t(`sc.status.${p.status}`)}</Badge>
                    </td>
                    <td>{loc(p.mainNameEn, p.mainNameAr)}</td>
                    <td>{p.status === 'draft' ? t('sc.with.author', { name: p.createdByName }) : p.status === 'submitted' ? t('sc.with.approvers') : p.status === 'applied' ? t('sc.with.done') : t('sc.with.none')}</td>
                    <td>{p.changeSetId ? <Link href={`/governance/change-sets/${p.changeSetId}`}>#{fmtNumber(p.changeSetNumber)}</Link> : '-'}</td>
                    <td>{fmtDate(p.createdAt)}</td>
                    <td>
                      {p.canDelete ? (
                        <Button size="sm" onClick={() => setRemoving(p)} aria-label={`${t('sc.delete.button')} ${p.title}`}>
                          <Icon name="trash" /> {t('sc.delete.button')}
                        </Button>
                      ) : p.status === 'submitted' ? (
                        <span className="small muted">{t('sc.delete.wait')}</span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {removing ? (
          <DeleteProposalDialog
            proposal={removing}
            onClose={() => setRemoving(null)}
            onDone={() => {
              setRemoving(null);
              list.reload();
            }}
          />
        ) : null}
      </section>
    </>
  );
}
