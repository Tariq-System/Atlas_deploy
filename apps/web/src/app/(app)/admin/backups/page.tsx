'use client';

import { useState } from 'react';
import { Badge, Button, Empty, ErrorBox, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { Person } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

function size(n: number): string {
  if (n > 1_000_000) return `${(n / 1_000_000).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1000))} KB`;
}

export default function BackupsPage() {
  const { t, fmtDateTime, fmtNumber } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const list = useFetch<any[]>('/admin/backups');
  const [busy, setBusy] = useState<string | null>(null);
  const [report, setReport] = useState<any | null>(null);

  async function create() {
    setBusy('create');
    try {
      await api('/admin/backups', { method: 'POST' });
      toast(t('backup.created'));
      list.reload();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(null);
    }
  }
  async function test(id: string) {
    setBusy(id);
    try {
      const r = await api<any>(`/admin/backups/${id}/restore-test`, { method: 'POST' });
      setReport({ id, ...r });
      toast(r.ok ? t('backup.testPassed') : t('backup.testFailed'), r.ok ? 'success' : 'danger');
      list.reload();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHead
        eyebrow={t('nav.sec.admin')}
        title={t('backup.title')}
        lede={t('backup.lede')}
        actions={
          <Button variant="primary" onClick={create} disabled={busy === 'create'}>
            <Icon name="database" /> {t('backup.create')}
          </Button>
        }
      />
      <div className="banner" data-tone="info" role="note">
        <p>{t('backup.keyNotice')}</p>
      </div>
      <ErrorBox error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? <Loading /> : null}
      {list.data && list.data.length === 0 ? (
        <div className="atlas-surface">
          <Empty>{t('backup.empty')}</Empty>
        </div>
      ) : null}
      {list.data && list.data.length > 0 ? (
        <div className="atlas-surface table-scroll">
          <table className="data-table">
            <caption className="sr-only">{t('backup.title')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('backup.file')}</th>
                <th scope="col">{t('common.date')}</th>
                <th scope="col">{t('repo.changedBy')}</th>
                <th scope="col" className="num">
                  {t('backup.size')}
                </th>
                <th scope="col">{t('backup.restoreTest')}</th>
                <th scope="col">
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((b) => (
                <tr key={b.id}>
                  <td>
                    <div className="mono">{b.filename}</div>
                    <div className="small mono" title={b.sha256}>
                      SHA-256 {b.sha256.slice(0, 16)}…
                    </div>
                  </td>
                  <td>{fmtDateTime(b.createdAt)}</td>
                  <td>
                    <Person name={b.createdByName} />
                  </td>
                  <td className="num">{size(b.sizeBytes)}</td>
                  <td>
                    {b.restoreTest ? (
                      <>
                        <Badge tone={b.restoreTest.ok ? 'success' : 'danger'}>{b.restoreTest.ok ? t('backup.testPassed') : t('backup.testFailed')}</Badge>
                        <div className="small">{fmtDateTime(b.restoreTestedAt)}</div>
                      </>
                    ) : (
                      <Badge tone="warning">{t('backup.notTested')}</Badge>
                    )}
                  </td>
                  <td>
                    <div className="row">
                      <Button size="sm" onClick={() => test(b.id)} disabled={busy === b.id}>
                        {busy === b.id ? t('common.loading') : t('backup.runTest')}
                      </Button>
                      <a className="atlas-btn" data-size="sm" href={`/api/proxy/admin/backups/${b.id}/download`} download>
                        <Icon name="download" /> {t('common.download')}
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {report ? (
        <section className="atlas-surface section" data-pad="true" aria-labelledby="h-report" style={{ marginTop: 16 }}>
          <h2 id="h-report" style={{ fontSize: 17 }}>
            {t('backup.report')}
          </h2>
          <ol className="stack" style={{ paddingInlineStart: 20 }}>
            {report.steps.map((s: any) => (
              <li key={s.name} className="check-item" data-ok={s.ok}>
                <strong>{t(`backup.step.${s.name}`)}</strong> — {s.ok ? t('backup.ok') : t('backup.fail')}
                {s.detail ? <span className="small"> · {s.detail}</span> : null}
              </li>
            ))}
          </ol>
          <p className="small">{t('backup.reportSummary', { rows: fmtNumber(report.restoredRows), ms: fmtNumber(report.durationMs) })}</p>
        </section>
      ) : null}
    </>
  );
}
