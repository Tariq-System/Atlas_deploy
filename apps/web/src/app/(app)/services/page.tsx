'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Icon, PageHead } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';
import { BENCHMARK, DOMAINS, ROADMAP, SERVICES, type Coverage, type DomainKey } from '@/lib/services';
import { Collapsible } from '@/components/Collapsible';

const TONE: Record<Coverage, string> = { complete: 'success', partial: 'warning', planned: 'accent' };

export default function ServicesPage() {
  const { t, loc, locale } = useI18n();
  const [domain, setDomain] = useState<DomainKey | 'all'>('all');
  const [open, setOpen] = useState<string | null>(null);
  // the counts of the metamodel come from the database, so this page and the metamodel page always agree
  const ov = useFetch<any>('/metamodel/overview');
  const fill = (text: string) => text.replace('{types}', String(ov.data?.objectTypes ?? '…')).replace('{rels}', String(ov.data?.relationshipTypes ?? '…')).replace('{views}', String(ov.data?.viewpoints ?? '…'));
  const bi = (v: { ar: string; en: string }) => (locale === 'ar' ? v.ar : v.en);
  const list = useMemo(() => SERVICES.filter((s) => domain === 'all' || s.domain === domain), [domain]);
  const count = (c: Coverage) => SERVICES.filter((s) => s.status === c).length;

  return (
    <>
      <PageHead eyebrow={t('svc.eyebrow')} title={t('svc.title')} lede={t('svc.lede')} />

      <div className="svc-summary" role="list" aria-label={t('svc.summary')}>
        {(['complete', 'partial', 'planned'] as Coverage[]).map((c) => (
          <div key={c} className="svc-stat" role="listitem" data-tone={TONE[c]}>
            <strong>{count(c)}</strong>
            <span>{t(`svc.status.${c}`)}</span>
          </div>
        ))}
      </div>

      <div className="svc-tabs" role="tablist" aria-label={t('svc.domains')}>
        <button type="button" role="tab" aria-selected={domain === 'all'} onClick={() => setDomain('all')}>
          {t('common.all')}
        </button>
        {DOMAINS.map((d) => (
          <button key={d.key} type="button" role="tab" aria-selected={domain === d.key} onClick={() => setDomain(d.key)}>
            {bi(d.name)}
          </button>
        ))}
      </div>

      <div className="svc-grid">
        {list.map((s) => {
          const isOpen = open === s.id;
          const steps = locale === 'ar' ? s.steps.ar : s.steps.en;
          return (
            <article key={s.id} className="svc-card" data-status={s.status}>
              <header className="svc-card-head">
                <span className="svc-icon">
                  <Icon name={s.icon} />
                </span>
                <div>
                  <h2>{bi(s.name)}</h2>
                  <div className="row" style={{ gap: 6 }}>
                    <span className="bunyan-badge" data-tone={TONE[s.status]}>
                      {t(`svc.status.${s.status}`)}
                    </span>
                    {s.bench.map((b) => (
                      <span key={b} className="bunyan-badge">
                        {b}
                      </span>
                    ))}
                  </div>
                </div>
              </header>
              <p>{fill(bi(s.summary))}</p>
              {s.gap ? (
                <p className="svc-gap">
                  <Icon name="alert" /> {bi(s.gap)}
                </p>
              ) : null}
              <div className="svc-actions">
                <button type="button" className="bunyan-btn" data-size="sm" aria-expanded={isOpen} aria-controls={`steps-${s.id}`} onClick={() => setOpen(isOpen ? null : s.id)}>
                  <Icon name="help" /> {t('svc.howTo')}
                </button>
                {s.href ? (
                  <Link className="bunyan-btn" data-variant="primary" data-size="sm" href={s.href}>
                    {t('svc.open')}
                  </Link>
                ) : (
                  <span className="small muted">{t('svc.notBuilt')}</span>
                )}
              </div>
              {isOpen ? (
                <ol id={`steps-${s.id}`} className="svc-steps">
                  {steps.map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ol>
              ) : null}
            </article>
          );
        })}
      </div>

      <Collapsible id="h-bench" title={t('svc.benchTitle')}>
        <p className="lede">{t('svc.benchLede')}</p>
        <div className="bunyan-surface">
          <div className="table-scroll">
            <table className="data-table">
              <caption className="sr-only">{t('svc.benchTitle')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('svc.col.service')}</th>
                  <th scope="col">{t('svc.col.status')}</th>
                  <th scope="col">{t('svc.col.have')}</th>
                  <th scope="col">{t('svc.col.next')}</th>
                  <th scope="col" className="num">
                    {t('svc.col.phase')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {BENCHMARK.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <strong>{b.id}</strong> · {bi(b.name)}
                    </td>
                    <td>
                      <span className="bunyan-badge" data-tone={TONE[b.status]}>
                        {t(`svc.status.${b.status}`)}
                      </span>
                    </td>
                    <td>{bi(b.covered)}</td>
                    <td>{bi(b.next)}</td>
                    <td className="num">{b.phase}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Collapsible>

      <Collapsible id="h-road" title={t('svc.roadTitle')}>
        <p className="lede">{t('svc.roadLede')}</p>
        <ol className="road">
          {ROADMAP.map((p) => (
            <li key={p.n} className="road-step">
              <span className="road-n" aria-hidden="true">
                {p.n}
              </span>
              <div>
                <h3>{bi(p.name)}</h3>
                <p>{bi(p.scope)}</p>
                <p className="small">
                  <strong>{t('svc.done')}</strong> {bi(p.done)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Collapsible>
    </>
  );
}
