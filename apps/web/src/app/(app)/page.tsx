'use client';

import Link from 'next/link';
import { ErrorBox, Loading, Metric, PageHead } from '@/components/ui';
import { Person, StateBadge } from '@/components/common';
import { useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

interface Stats {
  objects: number;
  relationships: number;
  diagrams: number;
  withoutOwner: number;
}

export default function CommandCentre() {
  const { t, fmtNumber, fmtDateTime } = useI18n();
  const { me, can } = useMe();
  const stats = useFetch<Stats>('/repository/stats');
  const overview = useFetch<any>('/metamodel/overview');
  const summary = useFetch<Record<string, number>>('/governance/summary');
  const inbox = useFetch<{ awaitingMe: any[]; mine: any[]; recent: any[] }>('/governance/inbox');
  const tasks = useFetch<{ rows: any[] }>('/tasks?status=open&limit=5');
  const audit = useFetch<any>(can('audit.read') ? '/admin/audit/verify' : null);
  const isolation = useFetch<any>(can('isolation.view') ? '/admin/isolation' : null);

  if (stats.loading && !stats.data) return <Loading />;
  const pending = (summary.data?.in_review ?? 0) + (summary.data?.review_1 ?? 0) + (summary.data?.review_2 ?? 0) + (summary.data?.impact_assessment ?? 0);

  return (
    <>
      <PageHead eyebrow={t('dash.eyebrow')} title={t('dash.title')} lede={t('dash.lede', { count: fmtNumber(stats.data?.objects ?? 0) })} />
      <ErrorBox error={stats.error} onRetry={stats.reload} />

      <section className="section" aria-labelledby="h-repo">
        <h2 id="h-repo">{t('dash.repository')}</h2>
        <div className="grid-3">
          <Metric label={t('dash.objects')} value={fmtNumber(stats.data?.objects ?? 0)} href="/repository" hint={t('dash.objectsHint')} tone="accent" />
          <Metric label={t('dash.relationships')} value={fmtNumber(stats.data?.relationships ?? 0)} hint={t('dash.relationshipsHint')} />
          <Metric label={t('dash.diagrams')} value={fmtNumber(stats.data?.diagrams ?? 0)} href="/diagrams" hint={t('dash.diagramsHint')} />
          <Metric
            label={t('dash.withoutOwner')}
            value={fmtNumber(stats.data?.withoutOwner ?? 0)}
            hint={t('dash.withoutOwnerHint')}
            tone={(stats.data?.withoutOwner ?? 0) > 0 ? 'warning' : 'success'}
            href="/questionnaires"
          />
        </div>
      </section>

      <section className="section" aria-labelledby="h-meta">
        <h2 id="h-meta">{t('dash.metamodel')}</h2>
        <div className="grid-3">
          <Metric label={t('mm.objectTypes')} value={overview.data?.objectTypes === undefined ? '—' : fmtNumber(overview.data?.objectTypes)} href="/metamodel?tab=types" hint={t('mm.objectTypesHint')} />
          <Metric label={t('mm.relationshipTypes')} value={overview.data?.relationshipTypes === undefined ? '—' : fmtNumber(overview.data?.relationshipTypes)} href="/metamodel?tab=relationships" hint={t('mm.relationshipTypesHint')} />
          <Metric label={t('mm.viewpoints')} value={overview.data?.viewpoints === undefined ? '—' : fmtNumber(overview.data?.viewpoints)} href="/metamodel?tab=viewpoints" hint={t('mm.viewpointsHint')} />
          <Metric label={t('mm.components')} value={overview.data?.definitionComponents === undefined ? '—' : fmtNumber(overview.data?.definitionComponents)} href="/metamodel?tab=definition" hint={t('mm.componentsHint')} />
        </div>
      </section>

      <section className="section" aria-labelledby="h-gov">
        <h2 id="h-gov">{t('dash.governance')}</h2>
        <div className="grid-3">
          <Metric label={t('dash.awaitingMe')} value={fmtNumber(inbox.data?.awaitingMe.length ?? 0)} href="/approvals" tone={(inbox.data?.awaitingMe.length ?? 0) > 0 ? 'warning' : 'success'} hint={t('dash.awaitingMeHint')} />
          <Metric label={t('dash.inReview')} value={fmtNumber(pending)} href="/governance/change-sets" hint={t('dash.inReviewHint')} />
          <Metric label={t('dash.applied')} value={fmtNumber(summary.data?.applied ?? 0)} hint={t('dash.appliedHint')} tone="success" />
          <Metric label={t('dash.openTasks')} value={fmtNumber(tasks.data?.rows.length ?? 0)} href="/tasks" hint={t('dash.openTasksHint')} />
        </div>
        <div className="grid-2">
          <div className="atlas-surface" data-pad="true">
            <div className="row-between">
              <h3>{t('dash.waiting')}</h3>
              <Link href="/approvals">{t('common.viewAll')}</Link>
            </div>
            {inbox.data && inbox.data.awaitingMe.length === 0 ? <p className="small">{t('dash.nothingWaiting')}</p> : null}
            <ul className="rel-list" style={{ marginTop: 8 }}>
              {(inbox.data?.awaitingMe ?? []).slice(0, 5).map((c) => (
                <li key={c.id}>
                  <span className="mono">#{c.number}</span>
                  <Link href={`/governance/change-sets/${c.id}`}>{c.title}</Link>
                  <StateBadge state={c.status} />
                  <span className="small">
                    <Person name={c.authorName} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="atlas-surface" data-pad="true">
            <div className="row-between">
              <h3>{t('dash.myTasks')}</h3>
              <Link href="/tasks">{t('common.viewAll')}</Link>
            </div>
            {tasks.data && tasks.data.rows.length === 0 ? <p className="small">{t('dash.noTasks')}</p> : null}
            <ul className="rel-list" style={{ marginTop: 8 }}>
              {(tasks.data?.rows ?? []).map((task) => (
                <li key={task.id}>
                  <span>{task.title}</span>
                  {task.dueDate ? <span className="small">{t('task.due')}: {fmtDateTime(task.dueDate)}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {can('audit.read') || can('isolation.view') ? (
        <section className="section" aria-labelledby="h-sec">
          <h2 id="h-sec">{t('dash.security')}</h2>
          <div className="grid-3">
            {audit.data ? (
              <Metric
                label={t('dash.auditChain')}
                value={audit.data.ok ? t('audit.chainOk') : t('audit.chainBroken')}
                tone={audit.data.ok ? 'success' : 'danger'}
                hint={t('dash.auditChainHint', { n: fmtNumber(audit.data.entries) })}
                href="/admin/audit"
              />
            ) : null}
            {isolation.data ? (
              <Metric
                label={t('dash.isolation')}
                value={isolation.data.allProtected ? t('iso.enforced') : t('iso.notEnforced')}
                tone={isolation.data.allProtected ? 'success' : 'danger'}
                hint={t('dash.isolationHint', { n: fmtNumber(isolation.data.tables.length) })}
                href="/admin/isolation"
              />
            ) : null}
            <Metric
              label={t('dash.mfa')}
              value={me.mfaEnabled ? t('common.on') : t('common.off')}
              tone={me.mfaEnabled ? 'success' : 'warning'}
              hint={t('dash.mfaHint')}
              href="/security"
            />
          </div>
        </section>
      ) : (
        <section className="section">
          <div className="grid-3">
            <Metric label={t('dash.mfa')} value={me.mfaEnabled ? t('common.on') : t('common.off')} tone={me.mfaEnabled ? 'success' : 'warning'} hint={t('dash.mfaHint')} href="/security" />
          </div>
        </section>
      )}
    </>
  );
}
