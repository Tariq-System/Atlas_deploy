// @ts-nocheck
'use client';
import Link from 'next/link';
import { TypeBadge } from '@/components/common';
import { ErrorBox, Loading, PageHead } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

const CHECKS = ['isolated', 'noOwner', 'noDescription', 'stale'];

export default function QualityPage() {
  const { t, loc, fmtNumber } = useI18n();
  const res = useFetch('/repository/quality');
  if (res.loading && !res.data) return <Loading />;
  if (res.error) return <ErrorBox error={res.error} />;
  const q = res.data;
  const tone = q.score >= 85 ? 'good' : q.score >= 60 ? 'warn' : 'bad';
  return (
    <>
      <PageHead eyebrow={t('nav.sec.architecture')} title={t('quality.title')} lede={t('quality.lede')} />
      <section className="section" aria-labelledby="h-score">
        <h2 id="h-score">{t('quality.score')}</h2>
        <div className="quality-score" data-tone={tone}>
          <strong>{fmtNumber(q.score)}</strong>
          <span>/ {fmtNumber(100)}</span>
          <p>{t('quality.scoreOf', { n: fmtNumber(q.total) })}</p>
        </div>
      </section>
      {CHECKS.map((k) => {
        const c = q.checks[k];
        return (
          <section className="section" key={k} aria-labelledby={`h-${k}`}>
            <h2 id={`h-${k}`}>{t(`quality.${k}`)}</h2>
            <p className="lede">{t(`quality.${k}.hint`)}</p>
            {c.count === 0 ? (
              <p className="check-ok">{t('quality.allGood')}</p>
            ) : (
              <div className="bunyan-surface table-scroll">
                <table className="data-table">
                  <caption className="impact-cap">{t('quality.count', { n: fmtNumber(c.count), rate: fmtNumber(c.rate) })}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('impact.element')}</th>
                      <th scope="col">{t('impact.type')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.sample.map((o) => (
                      <tr key={o.id}>
                        <td><Link href={`/repository/${o.id}`}>{loc(o.name, o.nameAr)}</Link></td>
                        <td><TypeBadge type={o.typeKey} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {c.count > c.sample.length ? <p className="small">{t('quality.more', { n: fmtNumber(c.count - c.sample.length) })}</p> : null}
          </section>
        );
      })}
    </>
  );
}
