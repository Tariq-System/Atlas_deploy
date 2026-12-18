// @ts-nocheck
'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Badge, Empty, ErrorBox, Field, Loading, PageHead, Tabs } from '@/components/ui';
import { LayerBadge, TypeBadge } from '@/components/common';
import { useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

const ORIGINS = ['archimate', 'togaf', 'nora', 'custom'];
const DOMAINS = ['motivation', 'strategy', 'business', 'application', 'data', 'technology', 'implementation', 'other', 'cross'];

/** The viewpoint catalogue: every viewpoint classified by where it comes from, the layer it covers and how much of it is modelled. */
export default function ViewpointCatalogPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState('viewpoints');
  return (
    <>
      <PageHead eyebrow={t('nav.sec.architecture')} title={t('vpc.title')} lede={t('vpc.lede')} />
      <Tabs
        label={t('vpc.title')}
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'viewpoints', label: t('vpc.tabViewpoints') },
          { key: 'definition', label: t('vpc.tabDefinition') },
        ]}
      />
      {tab === 'viewpoints' ? <ViewpointCatalog /> : <DefinitionModel />}
    </>
  );
}

/** The definition model: the components that group object types, laid out by architecture domain with how much of each is modelled. */
function DefinitionModel() {
  const { t, loc, fmtNumber } = useI18n();
  const list = useFetch('/metamodel/definition-model');
  const data = list.data ?? [];
  const lanes = DOMAINS.filter((d) => d !== 'cross')
    .map((d) => ({ domain: d, items: data.filter((c) => c.domain === d) }))
    .filter((l) => l.items.length);
  const populated = data.filter((c) => c.instanceCount > 0).length;
  const total = data.length;
  const overall = total ? Math.round((100 * populated) / total) : 0;
  return (
    <>
      <ErrorBox error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? <Loading /> : null}
      {list.data ? (
        <>
          <section className="vpc-hero" aria-label={t('vpc.summary')}>
            <div className="vpc-total">
              <strong>{fmtNumber(total)}</strong>
              <span>{t('mm.components')}</span>
            </div>
            <div className="dm-overall">
              <div className="vpc-ring big" style={{ '--p': `${overall}%` }} role="img" aria-label={t('vpc.coverageOf', { n: overall })}>
                <span>{overall}%</span>
              </div>
              <p className="small muted">{t('vpc.dmOverall')}</p>
            </div>
            <div className="vpc-health">
              <div>
                <strong>{fmtNumber(populated)}</strong>
                <span>{t('mm.populated')}</span>
              </div>
              <div>
                <strong>{fmtNumber(total - populated)}</strong>
                <span>{t('mm.notModelled')}</span>
              </div>
            </div>
          </section>
          <div className="dm-lanes">
            {lanes.map((l) => {
              const done = l.items.filter((c) => c.instanceCount > 0).length;
              const pct = Math.round((100 * done) / l.items.length);
              return (
                <section key={l.domain} className="dm-lane" data-layer={undefined} aria-labelledby={`dm-${l.domain}`}>
                  <header className="dm-lane-h">
                    <h2 id={`dm-${l.domain}`}>
                      <LayerBadge layer={l.domain} />
                    </h2>
                    <div className="dm-progress" role="img" aria-label={t('vpc.coverageOf', { n: pct })}>
                      <span style={{ width: `${pct}%` }} />
                    </div>
                    <span className="small">{t('vpc.laneCount', { done, n: l.items.length })}</span>
                  </header>
                  <div className="dm-tiles">
                    {l.items.map((c) => (
                      <article key={c.key} className="dm-tile" data-state={c.instanceCount ? (c.typesWithoutObjects ? 'partial' : 'full') : 'empty'}>
                        <div className="dm-tile-top">
                          <h3>{loc(c.nameEn, c.nameAr)}</h3>
                          <strong className="dm-count" aria-label={t('mm.objects')}>
                            {fmtNumber(c.instanceCount)}
                          </strong>
                        </div>
                        <div className="pill-list">
                          {c.types.map((k) => (
                            <TypeBadge key={k} type={k} />
                          ))}
                        </div>
                        <div className="dm-tile-foot">
                          <span className="small">{c.instanceCount ? t('vpc.dmStateFilled', { n: c.percent }) : t('mm.notModelled')}</span>
                          {c.instanceCount ? (
                            <Link className="link-btn" href={`/repository?type=${encodeURIComponent(c.types[0])}`}>
                              {t('vpc.dmOpen')}
                            </Link>
                          ) : null}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      ) : null}
    </>
  );
}

function ViewpointCatalog() {
  const { t, loc, fmtNumber } = useI18n();
  const { can } = useMe();
  const list = useFetch('/metamodel/viewpoints');
  const [q, setQ] = useState('');
  const [origin, setOrigin] = useState('');
  const [domain, setDomain] = useState('');
  const [group, setGroup] = useState('origin');
  const [coverage, setCoverage] = useState('');
  const [open, setOpen] = useState(null);

  const all = list.data ?? [];
  const rows = useMemo(
    () =>
      all.filter(
        (v) =>
          (!origin || v.origin === origin) &&
          (!domain || v.domain === domain) &&
          (!coverage || (coverage === 'full' ? v.typesWithoutObjects === 0 : coverage === 'empty' ? v.instanceCount === 0 : v.typesWithoutObjects > 0 && v.instanceCount > 0)) &&
          (!q || `${v.nameEn} ${v.nameAr} ${v.key}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [all, q, origin, domain, coverage],
  );

  // the classification matrix: origin by layer
  const matrix = useMemo(() => {
    const m = new Map();
    for (const v of all) m.set(`${v.origin}|${v.domain}`, (m.get(`${v.origin}|${v.domain}`) ?? 0) + 1);
    return m;
  }, [all]);
  const domainsUsed = DOMAINS.filter((d) => all.some((v) => v.domain === d));
  const originsUsed = ORIGINS.filter((o) => all.some((v) => v.origin === o));

  const groups = useMemo(() => {
    const keyOf = (v) => (group === 'origin' ? v.origin : group === 'domain' ? v.domain : v.typesWithoutObjects === 0 ? 'full' : v.instanceCount === 0 ? 'empty' : 'partial');
    const order = group === 'origin' ? ORIGINS : group === 'domain' ? DOMAINS : ['full', 'partial', 'empty'];
    return order.map((k) => ({ key: k, items: rows.filter((v) => keyOf(v) === k) })).filter((g) => g.items.length);
  }, [rows, group]);

  const fullCount = all.filter((v) => v.typesWithoutObjects === 0).length;
  const emptyCount = all.filter((v) => v.instanceCount === 0).length;
  const groupTitle = (k) => (group === 'origin' ? t(`origin.${k}`) : group === 'domain' ? (k === 'cross' ? t('layer.cross') : t(`layer.${k}`)) : t(`vpc.cov.${k}`));
  const reset = () => {
    setQ('');
    setOrigin('');
    setDomain('');
    setCoverage('');
  };

  return (
    <>
      <ErrorBox error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? <Loading /> : null}

      {list.data ? (
        <>
          <section className="vpc-hero" aria-label={t('vpc.summary')}>
            <div className="vpc-total">
              <strong>{fmtNumber(all.length)}</strong>
              <span>{t('vpc.total')}</span>
            </div>
            <ul className="vpc-origins">
              {originsUsed.map((o) => {
                const n = all.filter((v) => v.origin === o).length;
                return (
                  <li key={o} data-origin={o}>
                    <button type="button" className={origin === o ? 'on' : ''} aria-pressed={origin === o} onClick={() => setOrigin(origin === o ? '' : o)}>
                      <span className="vpc-dot" aria-hidden="true" />
                      <span>{t(`origin.${o}`)}</span>
                      <strong>{fmtNumber(n)}</strong>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="vpc-health">
              <div>
                <strong>{fmtNumber(fullCount)}</strong>
                <span>{t('vpc.full')}</span>
              </div>
              <div>
                <strong>{fmtNumber(emptyCount)}</strong>
                <span>{t('vpc.empty')}</span>
              </div>
            </div>
          </section>

          <section className="bunyan-surface vpc-matrix" data-pad="true" aria-labelledby="vpc-matrix-h">
            <h2 id="vpc-matrix-h" style={{ fontSize: 16 }}>
              {t('vpc.matrix')}
            </h2>
            <p className="small muted">{t('vpc.matrixHint')}</p>
            <div className="table-scroll">
              <table className="data-table">
                <caption className="sr-only">{t('vpc.matrix')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('mm.vpOrigin')}</th>
                    {domainsUsed.map((d) => (
                      <th key={d} scope="col" className="num">
                        {d === 'cross' ? t('layer.cross') : t(`layer.${d}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {originsUsed.map((o) => (
                    <tr key={o}>
                      <th scope="row">{t(`origin.${o}`)}</th>
                      {domainsUsed.map((d) => {
                        const n = matrix.get(`${o}|${d}`) ?? 0;
                        const on = origin === o && domain === d;
                        return (
                          <td key={d} className="num">
                            {n ? (
                              <button
                                type="button"
                                className={`vpc-cell${on ? ' on' : ''}`}
                                data-level={Math.min(4, n)}
                                aria-pressed={on}
                                aria-label={`${t(`origin.${o}`)} · ${d === 'cross' ? t('layer.cross') : t(`layer.${d}`)}: ${n}`}
                                onClick={() => {
                                  setOrigin(on ? '' : o);
                                  setDomain(on ? '' : d);
                                }}
                              >
                                {n}
                              </button>
                            ) : (
                              <span className="muted">·</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="filter-bar" role="search">
            <Field label={t('common.search')}>{(id) => <input id={id} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} />}</Field>
            <Field label={t('vpc.groupBy')}>
              {(id) => (
                <select id={id} className="field" value={group} onChange={(e) => setGroup(e.target.value)}>
                  <option value="origin">{t('mm.vpOrigin')}</option>
                  <option value="domain">{t('mm.layer')}</option>
                  <option value="coverage">{t('mm.vpCoverage')}</option>
                </select>
              )}
            </Field>
            <Field label={t('mm.layer')}>
              {(id) => (
                <select id={id} className="field" value={domain} onChange={(e) => setDomain(e.target.value)}>
                  <option value="">{t('common.all')}</option>
                  {domainsUsed.map((d) => (
                    <option key={d} value={d}>
                      {d === 'cross' ? t('layer.cross') : t(`layer.${d}`)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label={t('mm.vpCoverage')}>
              {(id) => (
                <select id={id} className="field" value={coverage} onChange={(e) => setCoverage(e.target.value)}>
                  <option value="">{t('common.all')}</option>
                  <option value="full">{t('vpc.cov.full')}</option>
                  <option value="partial">{t('vpc.cov.partial')}</option>
                  <option value="empty">{t('vpc.cov.empty')}</option>
                </select>
              )}
            </Field>
            {origin || domain || coverage || q ? (
              <button type="button" className="bunyan-btn" onClick={reset}>
                {t('vpc.reset')}
              </button>
            ) : null}
          </div>
          <p className="small muted" aria-live="polite">
            {t('mm.countShown', { n: rows.length })}
          </p>

          {groups.length === 0 ? (
            <div className="bunyan-surface">
              <Empty>{t('common.noResults')}</Empty>
            </div>
          ) : null}

          {groups.map((g) => (
            <section key={g.key} className="vpc-group" aria-labelledby={`vpc-g-${g.key}`} data-group={group} data-key={g.key}>
              <h2 id={`vpc-g-${g.key}`} className="vpc-group-h">
                <span className="vpc-bar" aria-hidden="true" />
                {groupTitle(g.key)}
                <span className="vpc-count">{fmtNumber(g.items.length)}</span>
              </h2>
              <div className="vpc-grid">
                {g.items.map((v) => (
                  <article key={v.key} className="vpc-card" data-origin={v.origin}>
                    <header>
                      <div className="vpc-ring" style={{ '--p': `${v.percent ?? 0}%` }} role="img" aria-label={t('vpc.coverageOf', { n: v.percent ?? 0 })}>
                        <span>{v.percent ?? 0}%</span>
                      </div>
                      <div className="vpc-title">
                        <h3>{loc(v.nameEn, v.nameAr)}</h3>
                        <div className="row">
                          <Badge>{t(`origin.${v.origin}`)}</Badge>
                          {v.domain === 'cross' ? <Badge>{t('layer.cross')}</Badge> : <LayerBadge layer={v.domain} />}
                        </div>
                      </div>
                    </header>
                    <dl className="vpc-facts">
                      <div>
                        <dt>{t('mm.vpTypes')}</dt>
                        <dd>{fmtNumber(v.types.length)}</dd>
                      </div>
                      <div>
                        <dt>{t('mm.objects')}</dt>
                        <dd>{fmtNumber(v.instanceCount)}</dd>
                      </div>
                      <div>
                        <dt>{t('vpc.missing')}</dt>
                        <dd>{fmtNumber(v.typesWithoutObjects)}</dd>
                      </div>
                    </dl>
                    <div className="pill-list">
                      {(open === v.key ? v.types : v.types.slice(0, 5)).map((k) => (
                        <TypeBadge key={k} type={k} />
                      ))}
                      {open !== v.key && v.types.length > 5 ? (
                        <button type="button" className="link-btn" onClick={() => setOpen(v.key)} aria-label={t('vpc.showAll', { n: v.types.length })}>
                          {t('vpc.more', { n: v.types.length - 5 })}
                        </button>
                      ) : null}
                    </div>
                    <footer>
                      <Link className="bunyan-btn" href="/metamodel">
                        {t('vpc.inMetamodel')}
                      </Link>
                      {can('diagram.write') ? (
                        <Link className="bunyan-btn" data-variant="primary" href={`/diagrams?viewpoint=${encodeURIComponent(v.key)}`}>
                          {t('vpc.newDiagram')}
                        </Link>
                      ) : null}
                    </footer>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </>
      ) : null}
    </>
  );
}
