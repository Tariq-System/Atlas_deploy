'use client';
import Link from 'next/link';
import { Badge, Empty, Loading, PageHead } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';

const KIND_TONE: Record<string, string> = { project: 'brand', license_expiry: 'danger', license_payment: 'warning', element: 'accent', decision_review: 'info', inventory_review: 'accent' };

/**
 * The roadmap by year (waves): the current situation and what is planned. Each year lists, by title only, the projects that run in
 * it, the licences that expire or fall due in it and the elements with a target date in it. A title opens its page. The review date of an architecture decision is listed in its year, with the date and the state of the decision.
 */
export default function RoadmapPage() {
  const { t, loc, fmtNumber, fmtDate } = useI18n();
  const { typeName } = useCatalog();
  const res = useFetch<any>('/architecture/roadmap');
  const d = res.data;
  return (
    <>
      <PageHead eyebrow={t('nav.sec.architecture')} title={t('roadmap.title')} lede={t('roadmap.lede')} />
      {res.loading && !d ? <Loading /> : null}
      {d ? (
        <>
          <p className="small muted">{t('roadmap.total', { n: fmtNumber(d.total) })}</p>
          <div className="waves">
            {d.years.map((y: any) => (
              <section key={y.year} className="wave" data-current={y.year === d.currentYear ? 'true' : undefined} aria-labelledby={`y-${y.year}`}>
                <header>
                  <h2 id={`y-${y.year}`}>{y.year}</h2>
                  <span className="small muted">{y.year === d.currentYear ? t('roadmap.now') : y.year < d.currentYear ? t('roadmap.past') : t('roadmap.future')} · {fmtNumber(y.items.length)}</span>
                </header>
                {y.items.length === 0 ? <Empty>{t('roadmap.none')}</Empty> : null}
                <ul className="plain-list">
                  {y.items.map((i: any, k: number) => (
                    <li key={`${i.kind}-${i.href}-${k}`}>
                      <Badge tone={KIND_TONE[i.kind]}>{i.kind === 'element' ? typeName(i.note) : t(`roadmap.kind.${i.kind}`)}</Badge>{' '}
                      <Link href={i.href}>{i.kind === 'element' || i.kind === 'inventory_review' ? loc(i.title, i.titleAr) : i.title}</Link>
                      {i.kind === 'project' && i.note ? <span className="small muted"> · {t(`roadmap.note.${i.note}`)}</span> : null}
                      {i.kind === 'inventory_review' ? (
                        <span className="small muted">
                          {' · '}
                          {t('roadmap.review.on', { date: fmtDate(i.date) })}
                          {' · '}
                          {t(`inv.status.${i.note}`)}
                          {i.due ? <> {' '}<Badge tone="danger">{t('roadmap.review.due')}</Badge></> : null}
                        </span>
                      ) : null}
                      {i.kind === 'decision_review' ? (
                        <span className="small muted">
                          {' · '}
                          {t('roadmap.review.on', { date: fmtDate(i.date) })}
                          {' · '}
                          {t(`dec.status.${i.note}`)}
                          {i.due ? <> {' '}<Badge tone="danger">{t('roadmap.review.due')}</Badge></> : null}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}
