// @ts-nocheck
'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { DeleteProposalDialog } from '@/components/DeleteProposal';
import { ProposalNotice } from '@/components/ProposalNotice';
import { VoiceInput } from '@/components/VoiceInput';
import { Badge, Button, Empty, ErrorBox, Field, Icon, LimitNote, Loading, PageHead, useErrorToast } from '@/components/ui';
import { api, ApiError, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

const MAX_DESCRIPTION = 1500;
const STATUS_TONE = { draft: 'info', submitted: 'warning', applied: 'success', discarded: undefined };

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
