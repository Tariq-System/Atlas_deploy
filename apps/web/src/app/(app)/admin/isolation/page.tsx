'use client';

import { useState } from 'react';
import { Badge, Button, ErrorBox, Loading, Metric, PageHead, useErrorToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

export default function IsolationPage() {
  const { t, fmtNumber, fmtDateTime } = useI18n();
  const onError = useErrorToast();
  const status = useFetch<any>('/admin/isolation');
  const [check, setCheck] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      setCheck(await api('/admin/isolation/check', { method: 'POST' }));
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }

  const s = status.data;
  return (
    <>
      <PageHead eyebrow={t('nav.sec.admin')} title={t('iso.title')} lede={t('iso.lede')} actions={<Button variant="primary" onClick={run} disabled={busy}>{t('iso.run')}</Button>} />
      <ErrorBox error={status.error} onRetry={status.reload} />
      {status.loading && !s ? <Loading /> : null}
      {s ? (
        <>
          <div className="grid-3">
            <Metric label={t('iso.tables')} value={fmtNumber(s.tables.length)} hint={t('iso.tablesHint')} />
            <Metric label={t('iso.rls')} value={s.allProtected ? t('iso.enforced') : t('iso.notEnforced')} tone={s.allProtected ? 'success' : 'danger'} hint={t('iso.rlsHint')} />
            <Metric
              label={t('iso.role')}
              value={!s.applicationRole.superuser && !s.applicationRole.bypassRls ? t('iso.restricted') : t('iso.privileged')}
              tone={!s.applicationRole.superuser && !s.applicationRole.bypassRls ? 'success' : 'danger'}
              hint={t('iso.roleHint')}
            />
            <Metric
              label={t('iso.audit')}
              value={!s.auditLog.update && !s.auditLog.delete && !s.auditLog.truncate ? t('iso.appendOnly') : t('iso.modifiable')}
              tone={!s.auditLog.update && !s.auditLog.delete && !s.auditLog.truncate ? 'success' : 'danger'}
              hint={t('iso.auditHint')}
            />
          </div>

          {check ? (
            <section className="atlas-surface section" data-pad="true" aria-labelledby="h-check">
              <div className="row-between">
                <h2 id="h-check" style={{ fontSize: 17 }}>
                  {t('iso.checkResult')}
                </h2>
                <Badge tone={check.ok ? 'success' : 'danger'}>{check.ok ? t('iso.allPassed') : t('iso.failed')}</Badge>
              </div>
              <ul className="stack" style={{ paddingInlineStart: 20 }}>
                {check.checks.map((c: any) => (
                  <li key={c.name} className="check-item" data-ok={c.ok}>
                    <strong>{t(`iso.check.${c.name}`)}</strong> — {c.ok ? t('backup.ok') : t('backup.fail')}
                    {c.detail ? <span className="small"> · {c.detail}</span> : null}
                  </li>
                ))}
              </ul>
              <p className="small">{fmtDateTime(check.ranAt)}</p>
            </section>
          ) : null}

          <section className="section" aria-labelledby="h-tables">
            <h2 id="h-tables">{t('iso.tableList')}</h2>
            <div className="atlas-surface table-scroll">
              <table className="data-table">
                <caption className="sr-only">{t('iso.tableList')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('iso.table')}</th>
                    <th scope="col">{t('iso.rlsEnabled')}</th>
                    <th scope="col" className="num">
                      {t('iso.policies')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {s.tables.map((row: any) => (
                    <tr key={row.table}>
                      <td className="mono">{row.table}</td>
                      <td>
                        <Badge tone={row.rls ? 'success' : 'danger'}>{row.rls ? t('common.yes') : t('common.no')}</Badge>
                      </td>
                      <td className="num">{row.policies}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}
