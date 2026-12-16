// @ts-nocheck
'use client';
import Link from 'next/link';
import { useState } from 'react';
import { RelationLabel, TypeBadge } from '@/components/common';
import { Badge, Loading } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

/** Impact analysis: what is connected to this element, grouped by distance. Use it before changing or retiring something. */
export function ImpactPanel({ id }) {
  const { t, loc, fmtNumber } = useI18n();
  const [depth, setDepth] = useState(2);
  const res = useFetch(`/repository/objects/${id}/impact?depth=${depth}`);
  const data = res.data;
  const groups = {};
  for (const n of data?.nodes ?? []) (groups[n.distance] ||= []).push(n);

  return (
    <section className="section" aria-labelledby="h-impact">
      <h2 id="h-impact">{t('impact.title')}</h2>
      <p className="lede">{t('impact.lede')}</p>
      <div className="impact-bar">
        <label htmlFor="impact-depth">{t('impact.depth')}</label>
        <select id="impact-depth" className="field" value={depth} onChange={(e) => setDepth(Number(e.target.value))}>
          {[1, 2, 3, 4].map((d) => (
            <option key={d} value={d}>{fmtNumber(d)}</option>
          ))}
        </select>
        {data ? <Badge tone={data.total > 10 ? 'warn' : 'accent'}>{t('impact.total', { n: fmtNumber(data.total) })}</Badge> : null}
      </div>
      {res.loading && !data ? <Loading /> : null}
      {data && data.total === 0 ? <p className="check-ok">{t('impact.empty')}</p> : null}
      {data?.truncated ? <p className="small">{t('impact.truncated')}</p> : null}
      {Object.keys(groups).map((d) => (
        <div className="bunyan-surface table-scroll impact-group" key={d}>
          <table className="data-table">
            <caption className="impact-cap">
              {Number(d) === 1 ? t('impact.direct') : t('impact.indirect', { n: fmtNumber(Number(d)) })} · {fmtNumber(groups[d].length)}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t('impact.element')}</th>
                <th scope="col">{t('impact.type')}</th>
                <th scope="col">{t('impact.via')}</th>
              </tr>
            </thead>
            <tbody>
              {groups[d].map((n) => (
                <tr key={n.id}>
                  <td><Link href={`/repository/${n.id}`}>{loc(n.name, n.nameAr)}</Link></td>
                  <td><TypeBadge type={n.typeKey} /></td>
                  <td><RelationLabel relation={n.relation} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
