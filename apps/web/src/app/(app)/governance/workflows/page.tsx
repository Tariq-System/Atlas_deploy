'use client';

import { Badge, ErrorBox, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

export default function WorkflowsPage() {
  const { t, loc } = useI18n();
  const { can } = useMe();
  const { toast } = useToast();
  const onError = useErrorToast();
  const list = useFetch<any[]>('/governance/workflows');

  async function toggle(key: string, enabled: boolean) {
    try {
      await api(`/governance/workflows/${key}`, { method: 'PUT', body: { enabled } });
      toast(t('wf.saved'));
      list.reload();
    } catch (e) {
      onError(e);
    }
  }

  return (
    <>
      <PageHead eyebrow={t('nav.sec.governance')} title={t('wf.title')} lede={t('wf.lede')} />
      <ErrorBox error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? <Loading /> : null}
      <div className="stack">
        {(list.data ?? []).map((w) => (
          <section key={w.key} className="atlas-surface" data-pad="true" aria-labelledby={`wf-${w.key}`}>
            <div className="row-between">
              <div>
                <h2 id={`wf-${w.key}`} style={{ fontSize: 17 }}>
                  {loc(w.en, w.ar)}
                </h2>
                <p className="small">{loc(w.descriptionEn, w.descriptionAr)}</p>
              </div>
              <div className="row">
                {w.isDefault ? <Badge tone="success">{t('wf.default')}</Badge> : null}
                {!w.enabled ? <Badge tone="warning">{t('wf.disabled')}</Badge> : null}
                {can('workflow.manage') && !w.isDefault ? (
                  <button type="button" className="atlas-btn" data-size="sm" onClick={() => toggle(w.key, !w.enabled)}>
                    {w.enabled ? t('wf.disable') : t('wf.enable')}
                  </button>
                ) : null}
              </div>
            </div>
            <div className="flow" role="list" aria-label={t('wf.states')} style={{ margin: '12px 0' }}>
              {w.states.map((s: any) => (
                <span key={s.key} role="listitem" className="state" data-final={!!s.final} data-current={s.key === w.initial}>
                  {loc(s.en, s.ar)}
                  {w.usage.find((u: any) => u.state === s.key) ? ` · ${w.usage.find((u: any) => u.state === s.key).count}` : ''}
                </span>
              ))}
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <caption className="sr-only">{t('wf.transitions')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('wf.transition')}</th>
                    <th scope="col">{t('wf.from')}</th>
                    <th scope="col">{t('wf.to')}</th>
                    <th scope="col">{t('wf.roles')}</th>
                    <th scope="col">{t('wf.rules')}</th>
                  </tr>
                </thead>
                <tbody>
                  {w.transitions.map((tr: any) => (
                    <tr key={tr.key}>
                      <td>{loc(tr.en, tr.ar)}</td>
                      <td>{tr.from.map((f: string) => loc(w.states.find((s: any) => s.key === f)?.en, w.states.find((s: any) => s.key === f)?.ar)).join(' / ')}</td>
                      <td>{loc(w.states.find((s: any) => s.key === tr.to)?.en, w.states.find((s: any) => s.key === tr.to)?.ar)}</td>
                      <td>{tr.roles.map((r: string) => t(`role.${r}`)).join(', ')}</td>
                      <td>
                        <div className="pill-list">
                          {tr.authorOnly ? <Badge>{t('wf.authorOnly')}</Badge> : null}
                          {tr.distinct ? <Badge tone="accent">{t('wf.distinct')}</Badge> : null}
                          {tr.needsComment ? <Badge>{t('wf.needsComment')}</Badge> : null}
                          {tr.autoApply ? <Badge tone="success">{t('wf.autoApply')}</Badge> : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
