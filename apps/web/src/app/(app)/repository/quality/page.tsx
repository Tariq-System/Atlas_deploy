// @ts-nocheck
'use client';
import Link from 'next/link';
import { Collapsible } from '@/components/Collapsible';
import { TypeBadge } from '@/components/common';
import { Button, ErrorBox, Loading, PageHead } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

const CHECKS = ['isolated', 'noOwner', 'ownerNotLinked', 'namingRule', 'noDescription', 'stale'];

export default function QualityPage() {
  const { t, loc, fmtNumber } = useI18n();
  const res = useFetch('/repository/quality');
  if (res.loading && !res.data) return <Loading />;
  if (res.error) return <ErrorBox error={res.error} />;
  const q = res.data;
  const tone = q.score >= 85 ? 'good' : q.score >= 60 ? 'warn' : 'bad';
  return (
    <>
      <PageHead
        eyebrow={t('nav.sec.architecture')}
        title={t('quality.title')}
        lede={t('quality.lede')}
        actions={
          <Button variant="primary" onClick={res.reload} disabled={res.loading}>
            {res.loading ? t('quality.rechecking') : t('quality.recheck')}
          </Button>
        }
      />
      <Collapsible id="h-score" title={t('quality.score')}>
        <div className="quality-score" data-tone={tone}>
          <strong>{fmtNumber(q.score)}</strong>
          <span>/ {fmtNumber(100)}</span>
          <p>{t('quality.scoreOf', { n: fmtNumber(q.total) })}</p>
        </div>
      </Collapsible>
      <Collapsible id="h-method" title={t('quality.method')}>
        <p className="lede">{t('quality.method.lede')}</p>
        {(q.methodology ?? []).map((r) => (
          <div key={r.id} className="method-rule">
            <h3>{r.id}: {t(`quality.method.${r.id}`)}</h3>
            <p className="small">{t(`quality.method.${r.id}.hint`)}</p>
            {r.count === 0 ? (
              <p className="check-ok">{t('quality.allGood')}</p>
            ) : (
              <>
                <p className="small" data-tone="warning">{t('quality.count', { n: fmtNumber(r.count), rate: fmtNumber(Math.round((1000 * r.count) / Math.max(1, q.total)) / 10) })}</p>
                <ul className="pick-list">
                  {r.sample.map((o) => (
                    <li key={o.id}><Link href={`/repository/${o.id}`}>{loc(o.name, o.nameAr)}</Link> <TypeBadge type={o.typeKey} /></li>
                  ))}
                </ul>
              </>
            )}
          </div>
        ))}
      </Collapsible>
      <Collapsible id="h-complete" title={t('quality.complete')}>
        <p className="lede">{t('quality.complete.hint', { n: fmtNumber(q.completeness.percent) })}</p>
        <div className="bunyan-surface table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{t('impact.type')}</th>
                <th scope="col">{t('quality.complete.objects')}</th>
                <th scope="col">{t('quality.complete.percent')}</th>
                <th scope="col">{t('quality.complete.missing')}</th>
              </tr>
            </thead>
            <tbody>
              {q.completeness.types.map((c) => (
                <tr key={c.typeKey}>
                  <td><TypeBadge type={c.typeKey} /></td>
                  <td>{fmtNumber(c.objects)}</td>
                  <td>{fmtNumber(c.percent)}%</td>
                  <td className="small">{c.missing.map((m) => `${m.key} (${fmtNumber(m.n)})`).join('، ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Collapsible>
      <Collapsible id="h-duplicates" title={t('quality.duplicates')}>
        <p className="lede">{t('quality.duplicates.hint')}</p>
        {q.duplicates.count === 0 ? (
          <p className="check-ok">{t('quality.allGood')}</p>
        ) : (
          <ul className="pick-list">
            {q.duplicates.sample.map((g, i) => (
              <li key={i}>
                {g.map((o) => (
                  <span key={o.id}><Link href={`/repository/${o.id}`}>{loc(o.name, o.nameAr)}</Link>{' '}</span>
                ))}
                <TypeBadge type={g[0].typeKey} />
              </li>
            ))}
          </ul>
        )}
      </Collapsible>
      <Collapsible id="h-diagramSize" title={t('quality.diagramSize')}>
        <p className="lede">{t('quality.diagramSize.hint', { n: fmtNumber(q.diagramSize?.limit ?? 40) })}</p>
        {!q.diagramSize || q.diagramSize.count === 0 ? (
          <p className="check-ok">{t('quality.allGood')}</p>
        ) : (
          <ul className="pick-list">
            {q.diagramSize.sample.map((d) => (
              <li key={d.id}>
                <Link href={`/diagrams/${d.id}`}>{d.name}</Link> <span className="small">{t('quality.diagramSize.nodes', { n: fmtNumber(d.nodes) })}</span>
              </li>
            ))}
          </ul>
        )}
      </Collapsible>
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
