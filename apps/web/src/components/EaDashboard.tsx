'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Empty, ErrorBox, Loading } from '@/components/ui';
import { useCatalog } from '@/lib/catalog';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

type Bucket = 'all' | 'overdue' | 'attention' | 'onTrack' | 'done';
const BUCKETS: { key: Bucket; tone: 'danger' | 'warning' | 'success' | 'accent' | 'neutral' }[] = [
  { key: 'all', tone: 'neutral' },
  { key: 'overdue', tone: 'danger' },
  { key: 'attention', tone: 'warning' },
  { key: 'onTrack', tone: 'success' },
  { key: 'done', tone: 'accent' },
];
const WINDOWS = [7, 30, 90];

interface Project {
  kind: 'project' | 'inventory' | 'change_set';
  href: string;
  code?: string;
  titleAr?: string;
  id: string;
  seq: number;
  title: string;
  departmentNameAr: string;
  departmentNameEn: string;
  amount: number;
  spent: number;
  idleDays: number;
  reason: string;
  bucket?: Exclude<Bucket, 'all'>;
}
interface Lic {
  id: string;
  name: string;
  cost: number;
  departmentNameAr: string | null;
  departmentNameEn: string | null;
  nextPaymentDate: string | null;
  daysToPayment: number | null;
  expiryDate: string | null;
  daysToExpiry: number | null;
}
interface Dash {
  scope: 'mine' | 'all';
  asOf: string;
  rules: { adviceLateDays: number; clarificationStaleDays: number; notStartedLateDays: number };
  projects: { total: number; counts: Record<Bucket, number>; items: Record<Bucket, Project[]>; amount: number; spent: number };
  licenses: { total: number; paymentsOverdue: number; paymentsDue: number; paymentsAmount: number; expired: number; expiringSoon: number; payments: Lic[]; expiry: Lic[] };
  repository: {
    days: number;
    newObjects: number;
    newSystems: number;
    newRelationships: number;
    systems: { id: string; name: string; nameAr: string | null; createdAt: string; createdByName: string | null }[];
    relationships: { id: string; relation: string; sourceId: string; sourceName: string; sourceNameAr: string | null; targetId: string; targetName: string; targetNameAr: string | null; createdAt: string }[];
    byType: { typeKey: string; n: number }[];
  };
}

/**
 * The dashboard of a member of the advisory office: projects that are late, need intervention or run well, payments and licences
 * of the whole corporation, and what changed in the repository. Everything is read from the database by `/dashboard/ea`.
 */
export function EaDashboard() {
  const { t, locale, fmtNumber, fmtDate } = useI18n();
  const { typeName } = useCatalog();
  const ar = locale === 'ar';
  const [days, setDays] = useState(7);
  const [bucket, setBucket] = useState<Bucket | null>(null);
  const [showAllTypes, setShowAllTypes] = useState(false);
  const res = useFetch<Dash>(`/dashboard/ea?days=${days}`);
  const d = res.data;

  // open on the bucket that matters most: the first one that has projects
  useEffect(() => {
    if (d && bucket === null) setBucket(BUCKETS.find((b) => b.key !== 'all' && d.projects.counts[b.key] > 0)?.key ?? 'all');
  }, [d, bucket]);

  if (res.error && !d) return <ErrorBox error={res.error} />;
  if (!d) return <Loading />;

  const dept = (p: { departmentNameAr: string | null; departmentNameEn: string | null }) => (ar ? p.departmentNameAr : p.departmentNameEn) || '—';
  const obj = (en: string, arName: string | null) => (ar && arName ? arName : en);
  const money = (n: number) => fmtNumber(Math.round(n));
  const shown = bucket ? d.projects.items[bucket] : [];
  const hidden = bucket ? d.projects.counts[bucket] - shown.length : 0;
  const toneOf = (p: Project) => BUCKETS.find((b) => b.key === p.bucket)?.tone ?? 'neutral';
  const dueIn = (n: number | null) => (n === null ? '—' : n < 0 ? t('ea.late', { n: fmtNumber(-n) }) : n === 0 ? t('ea.today') : t('ea.inDays', { n: fmtNumber(n) }));

  return (
    <section className="ea" aria-labelledby="ea-title">
      <header className="ea-head">
        <div>
          <h2 id="ea-title">{t('ea.title')}</h2>
          <p className="muted">{d.scope === 'all' ? t('ea.scope.all') : t('ea.scope.mine')}</p>
        </div>
        <button type="button" className="bunyan-btn" data-variant="ghost" onClick={res.reload}>
          {t('ea.refresh')}
        </button>
      </header>

      <div className="ea-kpis" role="group" aria-label={t('ea.projects')}>
        {BUCKETS.map((b) => (
          <button key={b.key} type="button" className="ea-kpi" data-tone={b.tone} aria-pressed={bucket === b.key} onClick={() => setBucket(b.key)}>
            <span className="ea-kpi-n">{fmtNumber(d.projects.counts[b.key])}</span>
            <span className="ea-kpi-l">{t(`ea.bucket.${b.key}`)}</span>
            <span className="ea-kpi-h">{t(`ea.bucket.${b.key}.hint`, { a: d.rules.adviceLateDays, c: d.rules.clarificationStaleDays, s: d.rules.notStartedLateDays })}</span>
          </button>
        ))}
      </div>

      <div className="bunyan-surface ea-panel" data-pad="true">
        <h3>
          {bucket ? t(`ea.bucket.${bucket}`) : ''} <span className="muted">({fmtNumber(bucket ? d.projects.counts[bucket] : 0)})</span>
        </h3>
        {shown.length === 0 ? (
          <Empty>{t('ea.projects.none')}</Empty>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t('ea.col.project')}</th>
                  <th>{t('ea.col.dept')}</th>
                  <th>{t('ea.col.amount')}</th>
                  <th>{t('ea.col.spent')}</th>
                  <th>{t('ea.col.idle')}</th>
                  <th>{t('ea.col.why')}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={`${p.kind}-${p.id}`}>
                    <td>
                      <span className="bunyan-badge" data-tone={p.kind === 'project' ? 'brand' : p.kind === 'inventory' ? 'accent' : 'info'}>{t(`ea.kind.${p.kind}`)}</span>{' '}
                      <Link href={p.href}>
                        {p.kind === 'inventory' ? `${p.code} · ${obj(p.title, p.titleAr ?? null)}` : `#${p.seq} ${p.title}`}
                      </Link>
                    </td>
                    <td>{dept(p)}</td>
                    <td>{p.kind === 'project' ? money(p.amount) : '—'}</td>
                    <td>{p.kind === 'project' ? money(p.spent) : '—'}</td>
                    <td>{t('ea.days', { n: fmtNumber(p.idleDays) })}</td>
                    <td>
                      <span className="bunyan-badge" data-tone={bucket === 'all' ? toneOf(p) : BUCKETS.find((b) => b.key === bucket)?.tone}>
                        {t(`ea.reason.${p.reason}`, { a: d.rules.adviceLateDays, c: d.rules.clarificationStaleDays, s: d.rules.notStartedLateDays })}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {hidden > 0 ? (
          <p className="muted">
            {t('ea.more', { n: fmtNumber(hidden) })} <Link href="/requests">{t('nav.requests')}</Link>
          </p>
        ) : null}
      </div>

      <div className="ea-grid">
        <div className="bunyan-surface ea-panel" data-pad="true">
          <h3>{t('ea.payments')}</h3>
          <p className="ea-stats">
            <span data-tone="danger">{t('ea.payments.overdue', { n: fmtNumber(d.licenses.paymentsOverdue) })}</span>
            <span data-tone="warning">{t('ea.payments.due', { n: fmtNumber(d.licenses.paymentsDue) })}</span>
            <span>{t('ea.payments.amount', { n: money(d.licenses.paymentsAmount) })}</span>
          </p>
          {d.licenses.payments.length === 0 ? (
            <Empty>{t('ea.payments.none')}</Empty>
          ) : (
            <ul className="ea-list">
              {d.licenses.payments.map((l) => (
                <li key={l.id}>
                  <Link href="/licenses?filter=attention">{l.name}</Link>
                  <span className="muted">{dept(l)}</span>
                  <span>{money(l.cost)}</span>
                  <span className="bunyan-badge" data-tone={(l.daysToPayment ?? 1) < 0 ? 'danger' : 'warning'}>
                    {dueIn(l.daysToPayment)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bunyan-surface ea-panel" data-pad="true">
          <h3>{t('ea.licenses')}</h3>
          <p className="ea-stats">
            <span data-tone="danger">{t('ea.licenses.expired', { n: fmtNumber(d.licenses.expired) })}</span>
            <span data-tone="warning">{t('ea.licenses.soon', { n: fmtNumber(d.licenses.expiringSoon) })}</span>
            <span>{t('ea.licenses.total', { n: fmtNumber(d.licenses.total) })}</span>
          </p>
          {d.licenses.expiry.length === 0 ? (
            <Empty>{t('ea.licenses.none')}</Empty>
          ) : (
            <ul className="ea-list">
              {d.licenses.expiry.map((l) => (
                <li key={l.id}>
                  <Link href="/licenses?filter=attention">{l.name}</Link>
                  <span className="muted">{dept(l)}</span>
                  <span>{l.expiryDate ? fmtDate(l.expiryDate) : '—'}</span>
                  <span className="bunyan-badge" data-tone={(l.daysToExpiry ?? 1) < 0 ? 'danger' : 'warning'}>
                    {dueIn(l.daysToExpiry)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="bunyan-surface ea-panel" data-pad="true">
        <div className="ea-head">
          <h3>{t('ea.repo')}</h3>
          <div className="tabs" role="tablist" aria-label={t('ea.repo.window')}>
            {WINDOWS.map((w) => (
              <button key={w} role="tab" type="button" className="tab" aria-selected={days === w} onClick={() => setDays(w)}>
                {t('ea.window', { n: fmtNumber(w) })}
              </button>
            ))}
          </div>
        </div>
        <p className="ea-stats">
          <span>{t('ea.repo.systems', { n: fmtNumber(d.repository.newSystems) })}</span>
          <span>{t('ea.repo.relations', { n: fmtNumber(d.repository.newRelationships) })}</span>
          <span>{t('ea.repo.objects', { n: fmtNumber(d.repository.newObjects) })}</span>
        </p>
        <div className="ea-grid">
          <div>
            <h4>{t('ea.repo.systemsTitle')}</h4>
            {d.repository.systems.length === 0 ? (
              <Empty>{t('ea.repo.none')}</Empty>
            ) : (
              <ul className="ea-list">
                {d.repository.systems.map((s) => (
                  <li key={s.id}>
                    <Link href={`/repository/${s.id}`}>{obj(s.name, s.nameAr)}</Link>
                    <span className="muted">{s.createdByName || ''}</span>
                    <span>{fmtDate(s.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h4>{t('ea.repo.relationsTitle')}</h4>
            {d.repository.relationships.length === 0 ? (
              <Empty>{t('ea.repo.none')}</Empty>
            ) : (
              <ul className="ea-list">
                {d.repository.relationships.map((r) => (
                  <li key={r.id}>
                    <Link href={`/repository/${r.sourceId}`}>{obj(r.sourceName, r.sourceNameAr)}</Link>
                    <span className="bunyan-badge">{t(`rel.${r.relation}`)}</span>
                    <Link href={`/repository/${r.targetId}`}>{obj(r.targetName, r.targetNameAr)}</Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {d.repository.byType.length ? (
          <div className="ea-types">
            <h4>{t('ea.repo.byType')}</h4>
            <ul className="ea-type-grid" aria-label={t('ea.repo.byType')}>
              {d.repository.byType.slice(0, showAllTypes ? undefined : 12).map((x) => (
                <li key={x.typeKey}>
                  <Link href={`/repository?type=${x.typeKey}`}>
                    <strong>{fmtNumber(x.n)}</strong>
                    <span>{typeName(x.typeKey)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {d.repository.byType.length > 12 ? (
              <button type="button" className="bunyan-btn" data-variant="ghost" onClick={() => setShowAllTypes((v) => !v)}>
                {showAllTypes ? t('ea.types.less') : t('ea.types.more', { n: fmtNumber(d.repository.byType.length - 12) })}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
