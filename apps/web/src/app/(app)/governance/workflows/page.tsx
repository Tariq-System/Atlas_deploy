// @ts-nocheck
'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, ErrorBox, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { WorkflowsHelp } from '@/components/WorkflowsHelp';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

/** The workflows of the organization: what each one does, its versions, and and a new version of each. */
export default function WorkflowsPage() {
  const { t, loc, fmtNumber } = useI18n();
  const { can } = useMe();
  const { toast } = useToast();
  const router = useRouter();
  const onError = useErrorToast();
  const list = useFetch('/governance/workflows');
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
  return (
    <>
      <PageHead
        help="g12"
        eyebrow={t('nav.sec.governance')}
        title={t('wf.title')}
        lede={t('wf.lede')}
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

    </>
  );
}
