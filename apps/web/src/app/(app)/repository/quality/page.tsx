// @ts-nocheck
'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Collapsible } from '@/components/Collapsible';
import { ElementHelp } from '@/components/ElementHelp';
import { TypeBadge } from '@/components/common';
import { Button, ErrorBox, Icon, Loading, PageHead, Pager, Tabs } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';

const CHECKS = ['isolated', 'noOwner', 'ownerNotLinked', 'namingRule', 'noDescription', 'stale'];
const BANDS = ['critical', 'poor', 'fair', 'good', 'excellent'];
const DIMS = ['attributes', 'connection', 'owner', 'description', 'freshness'];
const FLAGS = ['isolated', 'noOwner', 'ownerNotLinked', 'noDescription', 'stale', 'namingRule'];
const PAGE = 25;

const bandOf = (score) => (score < 50 ? 'critical' : score < 70 ? 'poor' : score < 85 ? 'fair' : score < 95 ? 'good' : 'excellent');

/** The score as a ring: the arc length is the score, the colour is the rating. */
function Ring({ score, band, label }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg className="q-ring" viewBox="0 0 120 120" role="img" aria-label={label} data-band={band}>
      <circle cx="60" cy="60" r={r} className="q-ring-track" />
      <circle cx="60" cy="60" r={r} className="q-ring-arc" strokeDasharray={`${(c * Math.max(0, Math.min(100, score))) / 100} ${c}`} transform="rotate(-90 60 60)" />
    </svg>
  );
}

function Bar({ value, band }) {
  return (
    <span className="q-bar" aria-hidden="true" data-band={band ?? bandOf(value)}>
      <span style={{ inlineSize: `${Math.max(0, Math.min(100, value))}%` }} />
    </span>
  );
}

export default function QualityPage() {
  const { t, loc, fmtNumber, fmtDate } = useI18n();
  const { getType, attrLabel } = useCatalog();
  const res = useFetch('/repository/quality');
  const [tab, setTab] = useState('elements');
  const [f, setF] = useState({ search: '', type: '', band: '', flag: '', attr: '', sort: 'worst' });
  const [offset, setOffset] = useState(0);
  const [help, setHelp] = useState(null);

  const q = res.data;
  const attrName = (typeKey, key) => {
    const a = getType(typeKey)?.attributes?.find((x) => x.key === key);
    return a ? attrLabel(a) : key;
  };
  const set = (patch) => {
    setF((p) => ({ ...p, ...patch }));
    setOffset(0);
  };
  const open = (patch) => {
    set({ search: '', type: '', band: '', flag: '', attr: '', sort: 'worst', ...patch });
    setTab('elements');
  };

  const shown = useMemo(() => {
    if (!q) return [];
    const needle = f.search.trim().toLowerCase();
    const list = q.elements.filter(
      (e) =>
        (!f.type || e.typeKey === f.type) &&
        (!f.band || e.band === f.band) &&
        (!f.flag || e.flags.includes(f.flag)) &&
        (!f.attr || e.missing.includes(f.attr)) &&
        (!needle || `${e.name} ${e.nameAr ?? ''}`.toLowerCase().includes(needle)),
    );
    const by = {
      worst: (a, b) => a.score - b.score,
      best: (a, b) => b.score - a.score,
      missing: (a, b) => b.missing.length - a.missing.length || a.score - b.score,
      name: (a, b) => loc(a.name, a.nameAr).localeCompare(loc(b.name, b.nameAr)),
      newest: (a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '') || a.score - b.score,
      oldest: (a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.score - b.score,
    }[f.sort];
    return [...list].sort(by);
  }, [q, f, loc]);

  if (res.loading && !res.data) return <Loading />;
  if (res.error) return <ErrorBox error={res.error} />;

  const grade = q.grade;
  const filtered = f.search || f.type || f.band || f.flag || f.attr;
  const typeOptions = [...q.types].sort((a, b) => loc(getType(a.typeKey)?.nameEn ?? a.typeKey, getType(a.typeKey)?.nameAr).localeCompare(loc(getType(b.typeKey)?.nameEn ?? b.typeKey, getType(b.typeKey)?.nameAr)));
  const attrOptions = f.type ? q.types.find((x) => x.typeKey === f.type)?.missing ?? [] : [];

  const exportCsv = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['name', 'name_ar', 'type', 'score', 'rating', 'attributes_filled', 'attributes_total', 'missing_attributes', 'problems', 'added_at'];
    const lines = shown.map((e) =>
      [e.name, e.nameAr, e.typeKey, e.score, e.band, e.attrFilled, e.attrPossible, e.missing.join('|'), e.flags.join('|'), e.createdAt].map(esc).join(','),
    );
    const blob = new Blob(['﻿' + [head.join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'quality-audit.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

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

      <section className="q-hero bunyan-surface" aria-label={t('quality.score')}>
        <div className="q-hero-score" data-band={grade}>
          <div className="q-ring-wrap">
            <Ring score={q.score} band={grade} label={t('quality.score.aria', { n: fmtNumber(q.score), grade: t(`quality.grade.${grade}`) })} />
            <div className="q-ring-num">
              <strong>{fmtNumber(q.score)}</strong>
              <span>{t('quality.score.outOf')}</span>
            </div>
          </div>
          <p className="q-grade" data-band={grade}>
            {t('quality.grade')}: <b>{t(`quality.grade.${grade}`)}</b>
          </p>
          <p className="small">{t('quality.scoreOf', { n: fmtNumber(q.total) })}</p>
        </div>
        <div className="q-hero-dims">
          <h2 className="q-h">{t('quality.how')}</h2>
          <p className="small">{t('quality.how.text')}</p>
          <ul className="q-dims">
            {DIMS.map((k) => {
              const d = q.dimensions.find((x) => x.key === k);
              return (
                <li key={k}>
                  <div className="q-dim-top">
                    <span>{t(`quality.dim.${k}`)}</span>
                    <span className="small">{t('quality.dim.weight', { n: fmtNumber(d.weight) })}</span>
                    <strong>{fmtNumber(d.percent)}%</strong>
                  </div>
                  <Bar value={d.percent} />
                  <span className="small">{d.failing ? t('quality.dim.failing', { n: fmtNumber(d.failing) }) : t('quality.dim.none')}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="q-bands" aria-labelledby="q-bands-h">
        <h2 id="q-bands-h" className="q-h">{t('quality.bands.title')}</h2>
        <p className="small">{t('quality.bands.hint')}</p>
        <div className="q-stack" aria-hidden="true">
          {BANDS.map((b) => (q.bands[b] ? <span key={b} data-band={b} style={{ flexGrow: q.bands[b] }} /> : null))}
        </div>
        <div className="q-band-grid">
          {BANDS.map((b) => (
            <button key={b} type="button" className="q-band" data-band={b} data-active={f.band === b && tab === 'elements'} onClick={() => open({ band: b })}>
              <strong>{fmtNumber(q.bands[b])}</strong>
              <span>{t(`quality.grade.${b}`)}</span>
              <small>{t(`quality.band.range.${b}`)}</small>
            </button>
          ))}
        </div>
      </section>

      <Tabs
        label={t('quality.tabs.label')}
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'elements', label: t('quality.tab.elements') },
          { key: 'types', label: t('quality.tab.types') },
          { key: 'attributes', label: t('quality.tab.attributes') },
          { key: 'checks', label: t('quality.tab.checks') },
        ]}
      />

      {tab === 'elements' && (
        <section className="section" aria-label={t('quality.tab.elements')}>
          <div className="q-filters bunyan-surface">
            <label className="q-f q-f-wide">
              <span>{t('common.search')}</span>
              <input className="field" aria-label={t('quality.filter.search')} type="search" value={f.search} placeholder={t('quality.filter.search')} onChange={(e) => set({ search: e.target.value })} />
            </label>
            <label className="q-f">
              <span>{t('quality.filter.type')}</span>
              <select className="field" aria-label={t('quality.filter.type')} value={f.type} onChange={(e) => set({ type: e.target.value, attr: '' })}>
                <option value="">{t('common.all')}</option>
                {typeOptions.map((x) => (
                  <option key={x.typeKey} value={x.typeKey}>{loc(getType(x.typeKey)?.nameEn ?? x.typeKey, getType(x.typeKey)?.nameAr)}</option>
                ))}
              </select>
            </label>
            <label className="q-f">
              <span>{t('quality.filter.band')}</span>
              <select className="field" aria-label={t('quality.filter.band')} value={f.band} onChange={(e) => set({ band: e.target.value })}>
                <option value="">{t('common.all')}</option>
                {BANDS.map((b) => (
                  <option key={b} value={b}>{t(`quality.grade.${b}`)}</option>
                ))}
              </select>
            </label>
            <label className="q-f">
              <span>{t('quality.filter.issue')}</span>
              <select className="field" aria-label={t('quality.filter.issue')} value={f.flag} onChange={(e) => set({ flag: e.target.value })}>
                <option value="">{t('quality.filter.any')}</option>
                {FLAGS.map((k) => (
                  <option key={k} value={k}>{t(`quality.flag.${k}`)}</option>
                ))}
              </select>
            </label>
            {f.type ? (
              <label className="q-f">
                <span>{t('quality.filter.attr')}</span>
                <select className="field" aria-label={t('quality.filter.attr')} value={f.attr} onChange={(e) => set({ attr: e.target.value })}>
                  <option value="">{t('quality.filter.any')}</option>
                  {attrOptions.map((m) => (
                    <option key={m.key} value={m.key}>{attrName(f.type, m.key)} ({fmtNumber(m.n)})</option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="q-f">
              <span>{t('quality.sort.label')}</span>
              <select className="field" aria-label={t('quality.sort.label')} value={f.sort} onChange={(e) => set({ sort: e.target.value })}>
                {['worst', 'best', 'missing', 'name', 'newest', 'oldest'].map((k) => (
                  <option key={k} value={k}>{t(`quality.sort.${k}`)}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="q-resultbar">
            <strong>{t('quality.results', { n: fmtNumber(shown.length) })}</strong>
            <span className="row">
              {filtered ? (
                <Button size="sm" onClick={() => open({})}>{t('quality.filter.clear')}</Button>
              ) : null}
              <Button size="sm" onClick={exportCsv} disabled={!shown.length}>{t('quality.export')}</Button>
            </span>
          </div>
          {shown.length === 0 ? (
            <p className="notice">{t('quality.empty')}</p>
          ) : (
            <div className="bunyan-surface table-scroll">
              <table className="data-table q-table">
                <thead>
                  <tr>
                    <th scope="col">{t('quality.col.element')}</th>
                    <th scope="col">{t('quality.col.score')}</th>
                    <th scope="col">{t('quality.col.attrs')}</th>
                    <th scope="col">{t('quality.col.missing')}</th>
                    <th scope="col">{t('quality.col.issues')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.slice(offset, offset + PAGE).map((e) => (
                    <tr key={e.id}>
                      <td>
                        <Link href={`/repository/${e.id}`}>{loc(e.name, e.nameAr)}</Link>
                        <div><TypeBadge type={e.typeKey} /></div>
                        {e.createdAt ? <div className="small q-added">{t('quality.col.added', { date: fmtDate(e.createdAt) })}</div> : null}
                      </td>
                      <td>
                        <div className="q-score-cell" data-band={e.band}>
                          <strong>{fmtNumber(e.score)}</strong>
                          <Bar value={e.score} band={e.band} />
                        </div>
                        <span className="q-chip" data-band={e.band}>{t(`quality.grade.${e.band}`)}</span>
                      </td>
                      <td>{e.attrPossible ? t('quality.attrsOf', { a: fmtNumber(e.attrFilled), b: fmtNumber(e.attrPossible) }) : <span className="small">{t('quality.noAttrs')}</span>}</td>
                      <td>
                        <span className="q-chips">
                          {e.missing.slice(0, 4).map((k) => (
                            <button key={k} type="button" className="q-chip q-chip-btn" onClick={() => open({ type: e.typeKey, attr: k })}>{attrName(e.typeKey, k)}</button>
                          ))}
                          {e.missing.length > 4 ? <span className="q-chip">{t('quality.more.chip', { n: fmtNumber(e.missing.length - 4) })}</span> : null}
                        </span>
                      </td>
                      <td>
                        <span className="q-chips">
                          {e.flags.map((k) => (
                            <span key={k} className="q-chip" data-flag={k}>{t(`quality.flag.${k}`)}</span>
                          ))}
                        </span>
                        {e.flags.length || e.missing.length ? (
                          <div className="q-help">
                            <Button size="sm" onClick={() => setHelp(e)} aria-label={`${t('qh.button')}: ${loc(e.name, e.nameAr)}`}>
                              <Icon name="help" /> {t('qh.button')}
                            </Button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager total={shown.length} offset={offset} limit={PAGE} onChange={setOffset} />
          {help ? <ElementHelp element={help} flags={help.flags} missing={help.missing} attrName={attrName} onClose={() => setHelp(null)} onFixed={res.reload} /> : null}
        </section>
      )}

      {tab === 'types' && (
        <section className="section" aria-label={t('quality.tab.types')}>
          <p className="lede">{t('quality.types.lede')}</p>
          <div className="bunyan-surface table-scroll">
            <table className="data-table q-table">
              <thead>
                <tr>
                  <th scope="col">{t('impact.type')}</th>
                  <th scope="col">{t('quality.complete.objects')}</th>
                  <th scope="col">{t('quality.types.avg')}</th>
                  <th scope="col">{t('quality.complete.percent')}</th>
                  <th scope="col">{t('quality.complete.missing')}</th>
                  <th scope="col"><span className="sr-only">{t('quality.types.show')}</span></th>
                </tr>
              </thead>
              <tbody>
                {q.types.map((c) => (
                  <tr key={c.typeKey}>
                    <td><TypeBadge type={c.typeKey} /></td>
                    <td>{fmtNumber(c.objects)}</td>
                    <td>
                      <div className="q-score-cell" data-band={c.band}>
                        <strong>{fmtNumber(c.score)}</strong>
                        <Bar value={c.score} band={c.band} />
                      </div>
                    </td>
                    <td>
                      {c.possible ? (
                        <div className="q-score-cell">
                          <strong>{fmtNumber(c.percent)}%</strong>
                          <Bar value={c.percent} />
                        </div>
                      ) : (
                        <span className="small">{t('quality.noAttrs')}</span>
                      )}
                    </td>
                    <td>
                      <span className="q-chips">
                        {c.missing.slice(0, 3).map((m) => (
                          <span key={m.key} className="q-chip">{attrName(c.typeKey, m.key)} · {fmtNumber(m.n)}</span>
                        ))}
                        {c.missing.length > 3 ? <span className="q-chip">{t('quality.more.chip', { n: fmtNumber(c.missing.length - 3) })}</span> : null}
                      </span>
                    </td>
                    <td><Button size="sm" onClick={() => open({ type: c.typeKey })}>{t('quality.types.show')}</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'attributes' && (
        <section className="section" aria-label={t('quality.tab.attributes')}>
          <p className="lede">{t('quality.attrs.lede')}</p>
          {q.attributes.length === 0 ? (
            <p className="check-ok">{t('quality.attrs.none')}</p>
          ) : (
            <div className="bunyan-surface table-scroll">
              <table className="data-table q-table">
                <thead>
                  <tr>
                    <th scope="col">{t('quality.attrs.col.attr')}</th>
                    <th scope="col">{t('quality.attrs.col.type')}</th>
                    <th scope="col">{t('quality.attrs.col.share')}</th>
                    <th scope="col"><span className="sr-only">{t('quality.attrs.show')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {q.attributes.slice(0, 200).map((a) => (
                    <tr key={`${a.typeKey}-${a.key}`}>
                      <td><strong>{attrName(a.typeKey, a.key)}</strong></td>
                      <td><TypeBadge type={a.typeKey} /></td>
                      <td>
                        <div className="q-score-cell">
                          <strong>{fmtNumber(a.percent)}%</strong>
                          <Bar value={100 - a.percent} />
                        </div>
                        <span className="small">{t('quality.attrs.of', { n: fmtNumber(a.missing), m: fmtNumber(a.objects) })}</span>
                      </td>
                      <td><Button size="sm" onClick={() => open({ type: a.typeKey, attr: a.key })}>{t('quality.attrs.show')}</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'checks' && (
        <>
          <p className="lede">{t('quality.checks.lede')}</p>
          {CHECKS.map((k) => {
            const c = q.checks[k];
            return (
              <Collapsible key={k} id={`h-${k}`} title={`${t(`quality.${k}`)} (${fmtNumber(c.count)})`} defaultOpen={c.count > 0 && k !== 'stale'}>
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
              </Collapsible>
            );
          })}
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
          <Collapsible id="h-duplicates" title={t('quality.duplicates')} defaultOpen={q.duplicates.count > 0}>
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
          <Collapsible id="h-diagramSize" title={t('quality.diagramSize')} defaultOpen={(q.diagramSize?.count ?? 0) > 0}>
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
        </>
      )}
    </>
  );
}
