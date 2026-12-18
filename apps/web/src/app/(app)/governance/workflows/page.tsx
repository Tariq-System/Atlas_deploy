// @ts-nocheck
'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, Dialog, ErrorBox, Field, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { WorkflowsHelp } from '@/components/WorkflowsHelp';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

/** The workflows of the organization: what each one does, its versions, and the ways to make a new one or a new version. */
export default function WorkflowsPage() {
  const { t, loc, fmtNumber } = useI18n();
  const { can } = useMe();
  const { toast } = useToast();
  const router = useRouter();
  const onError = useErrorToast();
  const list = useFetch('/governance/workflows');
  const [create, setCreate] = useState(null); // { from, key, en, ar }
  const [busy, setBusy] = useState(false);
  const manage = can('workflow.manage');
  const rows = list.data ?? [];

  async function toggle(key, enabled) {
    try {
      await api(`/governance/workflows/${key}`, { method: 'PUT', body: { enabled } });
      toast(t('wf.saved'));
      list.reload();
    } catch (e) {
      onError(e);
    }
  }
  async function newVersion(key) {
    setBusy(true);
    try {
      await api(`/governance/workflows/${key}/versions`, { method: 'POST', body: {} });
      router.push(`/governance/workflows/${key}`);
    } catch (e) {
      onError(e);
      setBusy(false);
    }
  }
  async function submitCreate() {
    setBusy(true);
    try {
      const r = await api('/governance/workflows', { method: 'POST', body: create });
      router.push(`/governance/workflows/${r.key}`);
    } catch (e) {
      onError(e);
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead
        help="g12"
        eyebrow={t('nav.sec.governance')}
        title={t('wf.title')}
        lede={t('wf.lede')}
        actions={
          manage ? (
            <Button variant="primary" onClick={() => setCreate({ from: 'standard_change', key: '', en: '', ar: '' })}>
              {t('wfe.new')}
            </Button>
          ) : null
        }
      />
      <WorkflowsHelp />
      <ErrorBox error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? <Loading /> : null}
      <div className="stack">
        {rows.map((w) => (
          <section key={w.key} className="bunyan-surface wfe-card" data-pad="true" aria-labelledby={`wf-${w.key}`}>
            <div className="row-between">
              <div>
                <h2 id={`wf-${w.key}`} style={{ fontSize: 17 }}>
                  {loc(w.en, w.ar)}
                </h2>
                <p className="small">{loc(w.descriptionEn, w.descriptionAr)}</p>
              </div>
              <div className="row">
                <Badge tone={w.status === 'published' ? 'info' : 'warning'}>
                  {t('wfe.version', { n: fmtNumber(w.version) })} · {t(`wfe.status.${w.status}`)}
                </Badge>
                {w.isDefault ? <Badge tone="success">{t('wf.default')}</Badge> : null}
                {w.status === 'published' && !w.enabled ? <Badge tone="warning">{t('wf.disabled')}</Badge> : null}
                {w.draft ? (
                  <Badge tone={w.draft.errors ? 'danger' : 'accent'}>
                    {t('wfe.draftBadge', { n: fmtNumber(w.draft.version) })}
                    {w.draft.errors ? ` · ${t('wfe.errorsN', { n: fmtNumber(w.draft.errors) })}` : ''}
                  </Badge>
                ) : null}
              </div>
            </div>

            <div className="flow" role="list" aria-label={t('wf.states')} style={{ margin: '12px 0' }}>
              {w.states.map((s) => (
                <span key={s.key} role="listitem" className="state" data-final={!!s.final} data-current={s.key === w.initial}>
                  {loc(s.en, s.ar)}
                  {w.usage.find((u) => u.state === s.key) ? ` · ${w.usage.find((u) => u.state === s.key).count}` : ''}
                </span>
              ))}
            </div>

            <div className="row wfe-actions">
              <Link href={`/governance/workflows/${w.key}`} className="bunyan-btn" data-size="sm">
                {w.draft && manage ? t('wfe.editDraft') : t('wfe.open')}
              </Link>
              {manage && w.status === 'published' && !w.draft ? (
                <Button size="sm" disabled={busy} onClick={() => newVersion(w.key)}>
                  {t('wfe.newVersion')}
                </Button>
              ) : null}
              {manage ? (
                <Button size="sm" onClick={() => setCreate({ from: w.key, key: '', en: '', ar: '' })}>
                  {t('wfe.clone')}
                </Button>
              ) : null}
              {manage && w.status === 'published' && !w.isDefault ? (
                <Button size="sm" onClick={() => toggle(w.key, !w.enabled)}>
                  {w.enabled ? t('wf.disable') : t('wf.enable')}
                </Button>
              ) : null}
              <span className="small muted">{t('wfe.counts', { s: fmtNumber(w.states.length), x: fmtNumber(w.transitions.length) })}</span>
            </div>
          </section>
        ))}
      </div>

      {create ? (
        <Dialog
          title={t('wfe.new')}
          onClose={() => setCreate(null)}
          actions={
            <Button variant="primary" disabled={busy || !create.key.trim() || !create.en.trim() || !create.ar.trim()} onClick={submitCreate}>
              {t('wfe.createDraft')}
            </Button>
          }
        >
          <div style={{ display: 'grid', gap: 12 }}>
            <p className="small">{t('wfe.new.hint')}</p>
            <Field label={t('wfe.from')}>
              {(id) => (
                <select id={id} className="field" value={create.from} onChange={(e) => setCreate({ ...create, from: e.target.value })}>
                  {rows
                    .filter((w) => w.status === 'published')
                    .map((w) => (
                      <option key={w.key} value={w.key}>
                        {loc(w.en, w.ar)}
                      </option>
                    ))}
                </select>
              )}
            </Field>
            <Field label={t('wfe.key')} hint={t('wfe.key.hint')}>
              {(id) => <input id={id} className="field" dir="ltr" value={create.key} maxLength={40} onChange={(e) => setCreate({ ...create, key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })} />}
            </Field>
            <Field label={t('wfe.nameAr')}>{(id) => <input id={id} className="field" value={create.ar} maxLength={100} onChange={(e) => setCreate({ ...create, ar: e.target.value })} />}</Field>
            <Field label={t('wfe.nameEn')}>{(id) => <input id={id} className="field" dir="ltr" value={create.en} maxLength={100} onChange={(e) => setCreate({ ...create, en: e.target.value })} />}</Field>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}
