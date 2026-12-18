// @ts-nocheck
'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Badge, Button, Empty, ErrorBox, Field, Loading, Metric, PageHead, Tabs } from '@/components/ui';
import { LayerBadge, ObjectLink, Person, RelationLabel, TypeBadge } from '@/components/common';
import { useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';

const MODES = ['unit', 'application', 'component', 'object', 'layer', 'type', 'relation'];
const PAGE = 50;
const NO_UNIT = '-';

/** Relationships by department, application, component, element, layer, type and relation, and the elements that have none. */
export default function RelationshipsPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState('map');
  return (
    <>
      <PageHead eyebrow={t('nav.sec.architecture')} title={t('rm.title')} lede={t('rm.lede')} />
      <Tabs
        label={t('rm.title')}
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'map', label: t('rm.tabMap') },
          { key: 'vp', label: t('rm.tabVp') },
          { key: 'lone', label: t('rm.tabLone') },
        ]}
      />
      {tab === 'map' ? <RelationshipMap /> : tab === 'vp' ? <ViewpointGraph /> : <Unconnected />}
    </>
  );
}

function RelationshipMap() {
  const { t, loc, fmtNumber, fmtDate } = useI18n();
  const { typeName } = useCatalog();
  const data = useFetch('/relationship-map');
  const comps = useFetch('/metamodel/definition-model');
  const [mode, setMode] = useState('unit');
  const [sel, setSel] = useState(null); // { key, label }
  const [f, setF] = useState({ q: '', relation: '', layer: '', type: '', unit: '' });
  const [page, setPage] = useState(0);
  const [all, setAll] = useState(false);

  const rows = data.data?.relationships ?? [];
  const unitName = useMemo(() => new Map((data.data?.units ?? []).map((u) => [u.id, loc(u.name, u.nameAr)])), [data.data, loc]);
  const compOf = useMemo(() => {
    const m = new Map();
    for (const c of comps.data ?? []) for (const k of c.types ?? []) m.set(k, { key: c.key, label: loc(c.nameEn, c.nameAr) });
    return m;
  }, [comps.data, loc]);

  /** The groups one relationship belongs to in a given way of grouping (a relationship counts once in each group, whichever end matches). */
  const groupsOf = (r, m) => {
    const ends = [r.source, r.target];
    const out = new Map();
    const add = (key, label) => out.set(key, label);
    for (const e of ends) {
      if (m === 'unit') add(e.unitId ?? NO_UNIT, e.unitId ? unitName.get(e.unitId) ?? '' : t('rm.noUnit'));
      else if (m === 'application') {
        if (e.typeKey === 'application_component') add(e.id, loc(e.name, e.nameAr));
      } else if (m === 'component') {
        const c = compOf.get(e.typeKey);
        add(c?.key ?? e.typeKey, c?.label ?? typeName(e.typeKey));
      } else if (m === 'object') add(e.id, loc(e.name, e.nameAr));
      else if (m === 'layer') add(e.layer ?? 'other', t(`layer.${e.layer ?? 'other'}`));
      else if (m === 'type') add(e.typeKey, typeName(e.typeKey));
    }
    if (m === 'relation') add(r.relation, t(`rel.${r.relation}`));
    return out;
  };

  const groups = useMemo(() => {
    const g = new Map();
    for (const r of rows)
      for (const [key, label] of groupsOf(r, mode)) {
        const e = g.get(key) ?? { key, label, n: 0 };
        e.n += 1;
        g.set(key, e);
      }
    return [...g.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
  }, [rows, mode, unitName, compOf]);

  const q = f.q.trim().toLowerCase();
  const shown = useMemo(
    () =>
      rows.filter((r) => {
        const ends = [r.source, r.target];
        if (sel && !groupsOf(r, mode).has(sel.key)) return false;
        if (f.relation && r.relation !== f.relation) return false;
        if (f.layer && !ends.some((e) => (e.layer ?? 'other') === f.layer)) return false;
        if (f.type && !ends.some((e) => e.typeKey === f.type)) return false;
        if (f.unit && !ends.some((e) => (e.unitId ?? NO_UNIT) === f.unit)) return false;
        if (q && !ends.some((e) => `${e.name} ${e.nameAr ?? ''}`.toLowerCase().includes(q))) return false;
        return true;
      }),
    [rows, sel, mode, f, q, unitName, compOf],
  );

  const relations = [...new Set(rows.map((r) => r.relation))].sort();
  const layers = [...new Set(rows.flatMap((r) => [r.source.layer ?? 'other', r.target.layer ?? 'other']))];
  const typeKeys = [...new Set(rows.flatMap((r) => [r.source.typeKey, r.target.typeKey]))].sort();
  const elements = new Set(rows.flatMap((r) => [r.source.id, r.target.id])).size;
  const set = (k, v) => {
    setF({ ...f, [k]: v });
    setPage(0);
  };
  const pickMode = (m) => {
    setMode(m);
    setSel(null);
    setPage(0);
    setAll(false);
  };
  const pick = (g) => {
    setSel(sel?.key === g.key ? null : { key: g.key, label: g.label });
    setPage(0);
  };
  const reset = () => {
    setF({ q: '', relation: '', layer: '', type: '', unit: '' });
    setSel(null);
    setPage(0);
  };
  const filtered = !!(sel || f.q || f.relation || f.layer || f.type || f.unit);
  const max = groups[0]?.n || 1;
  const visibleGroups = all ? groups : groups.slice(0, 40);
  const slice = shown.slice(page * PAGE, page * PAGE + PAGE);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));

  return (
    <>
      <ErrorBox error={data.error} onRetry={data.reload} />
      {data.loading && !data.data ? <Loading /> : null}
      {data.data ? (
        <>
          <div className="metrics rm-metrics" role="group" aria-label={t('rm.title')}>
            <Metric label={t('rm.metric.total')} value={fmtNumber(data.data.total)} />
            <Metric label={t('rm.metric.elements')} value={fmtNumber(elements)} />
            <Metric label={t('rm.metric.groups')} value={fmtNumber(groups.length)} />
            <Metric label={t('rm.metric.shown')} value={fmtNumber(shown.length)} tone={filtered ? 'warning' : undefined} />
          </div>
          {data.data.truncated ? (
            <div className="banner" data-tone="warning" role="status">
              <p>{t('rm.truncated', { n: fmtNumber(rows.length) })}</p>
            </div>
          ) : null}

          <section className="section" aria-label={t('rm.group.by')}>
            <h2>{t('rm.group.by')}</h2>
            <div className="rm-modes" role="group" aria-label={t('rm.group.by')}>
              {MODES.map((m) => (
                <Button key={m} size="sm" variant={m === mode ? 'primary' : undefined} aria-pressed={m === mode} onClick={() => pickMode(m)}>
                  {t(`rm.g.${m}`)}
                </Button>
              ))}
            </div>
            <p className="small">{t(`rm.g.${mode}.hint`)}</p>
          </section>

          <div className="rm-layout rm-stack">
            <section aria-label={t('rm.groups.title')}>
              <h2>
                {t(`rm.g.${mode}`)} ({fmtNumber(groups.length)})
              </h2>
              {!groups.length ? (
                <Empty>{t('rm.groups.empty')}</Empty>
              ) : (
                <ul className="rm-groups">
                  {visibleGroups.map((g, gi) => (
                    <li key={g.key}>
                      <button type="button" className="rm-group" data-active={sel?.key === g.key ? 'true' : undefined} aria-pressed={sel?.key === g.key} onClick={() => pick(g)}>
                        <span className="rm-group-rank" aria-hidden="true">{gi + 1}</span>
                        <span className="rm-group-name">{g.label}</span>
                        <span className="rm-group-n">{fmtNumber(g.n)}</span>
                        <span className="rm-bar" aria-hidden="true">
                          <span style={{ width: `${Math.max(3, Math.round((100 * g.n) / max))}%` }} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {groups.length > 40 ? (
                <Button size="sm" onClick={() => setAll(!all)}>
                  {all ? t('rm.groups.less') : t('rm.groups.more', { n: fmtNumber(groups.length - 40) })}
                </Button>
              ) : null}
            </section>

            <section aria-label={t('rm.list.title')}>
              <h2>{t('rm.list.title')}</h2>
              <div className="rm-filters">
                <Field label={t('rm.f.search')}>{(id) => <input id={id} className="field" value={f.q} onChange={(e) => set('q', e.target.value)} />}</Field>
                <Field label={t('rm.f.relation')}>
                  {(id) => (
                    <select id={id} className="field" value={f.relation} onChange={(e) => set('relation', e.target.value)}>
                      <option value="">{t('rm.all')}</option>
                      {relations.map((r) => (
                        <option key={r} value={r}>
                          {t(`rel.${r}`)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label={t('rm.f.layer')}>
                  {(id) => (
                    <select id={id} className="field" value={f.layer} onChange={(e) => set('layer', e.target.value)}>
                      <option value="">{t('rm.all')}</option>
                      {layers.map((l) => (
                        <option key={l} value={l}>
                          {t(`layer.${l}`)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label={t('rm.f.type')}>
                  {(id) => (
                    <select id={id} className="field" value={f.type} onChange={(e) => set('type', e.target.value)}>
                      <option value="">{t('rm.all')}</option>
                      {typeKeys.map((k) => (
                        <option key={k} value={k}>
                          {typeName(k)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label={t('rm.f.unit')}>
                  {(id) => (
                    <select id={id} className="field" value={f.unit} onChange={(e) => set('unit', e.target.value)}>
                      <option value="">{t('rm.all')}</option>
                      <option value={NO_UNIT}>{t('rm.noUnit')}</option>
                      {[...unitName.entries()].map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              </div>
              {filtered ? (
                <p className="small">
                  {sel ? (
                    <>
                      <Badge tone="info">{t(`rm.g.${mode}`)}: {sel.label}</Badge>{' '}
                    </>
                  ) : null}
                  <Button size="sm" onClick={reset}>
                    {t('rm.reset')}
                  </Button>
                </p>
              ) : null}

              {!shown.length ? (
                <Empty>{t('rm.list.empty')}</Empty>
              ) : (
                <div className="bunyan-surface table-scroll">
                  <table className="data-table">
                    <caption className="impact-cap">{t('rm.count', { n: fmtNumber(shown.length), m: fmtNumber(rows.length) })}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t('rm.col.source')}</th>
                        <th scope="col">{t('rm.col.relation')}</th>
                        <th scope="col">{t('rm.col.target')}</th>
                        <th scope="col">{t('rm.col.created')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {slice.map((r) => (
                        <tr key={r.id}>
                          <td>
                            <End e={r.source} unitName={unitName} />
                          </td>
                          <td>
                            <RelationLabel relation={r.relation} />
                            {r.label ? <span className="small"> · {r.label}</span> : null}
                          </td>
                          <td>
                            <End e={r.target} unitName={unitName} />
                          </td>
                          <td className="small">
                            <Person name={r.createdByName} /> · {fmtDate(r.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {pages > 1 ? (
                <div className="rm-pager">
                  <Button size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                    {t('rm.prev')}
                  </Button>
                  <span className="small">{t('rm.page', { n: fmtNumber(page + 1), m: fmtNumber(pages) })}</span>
                  <Button size="sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
                    {t('rm.next')}
                  </Button>
                </div>
              ) : null}
            </section>
          </div>
        </>
      ) : null}
    </>
  );
}

function End({ e, unitName }) {
  const { t } = useI18n();
  return (
    <div className="rm-end">
      <ObjectLink id={e.id} name={e.name} nameAr={e.nameAr} />
      <div className="rm-end-meta">
        <TypeBadge type={e.typeKey} />
        <span className="small">{e.unitId ? unitName.get(e.unitId) : t('rm.noUnit')}</span>
      </div>
    </div>
  );
}

/** The elements with no relationship: who made them, which department answers for them, and the likely reason they stand alone. */
function Unconnected() {
  const { t, loc, fmtNumber, fmtDate } = useI18n();
  const { typeName } = useCatalog();
  const data = useFetch('/relationship-map/unconnected');
  const [f, setF] = useState({ type: '', unit: '', origin: '', reason: '', q: '' });
  const rows = data.data?.rows ?? [];
  const units = useMemo(() => {
    const m = new Map();
    for (const r of rows) if (r.unit) m.set(r.unit.id, loc(r.unit.name, r.unit.nameAr));
    return [...m.entries()];
  }, [rows, loc]);
  const typeKeys = [...new Set(rows.map((r) => r.typeKey))].sort();
  const q = f.q.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (!f.type || r.typeKey === f.type) &&
      (!f.unit || (f.unit === NO_UNIT ? !r.unit : r.unit?.id === f.unit)) &&
      (!f.origin || r.origin === f.origin) &&
      (!f.reason || r.reasons.includes(f.reason)) &&
      (!q || `${r.name} ${r.nameAr ?? ''}`.toLowerCase().includes(q)),
  );
  const set = (k, v) => setF({ ...f, [k]: v });
  const reasonKeys = [...new Set(rows.flatMap((r) => r.reasons))];
  return (
    <>
      <ErrorBox error={data.error} onRetry={data.reload} />
      {data.loading && !data.data ? <Loading /> : null}
      {data.data ? (
        <>
          <div className="metrics rm-metrics" role="group" aria-label={t('rm.tabLone')}>
            <Metric label={t('rm.lone.metric.count')} value={fmtNumber(data.data.count)} tone={data.data.count ? 'warning' : 'success'} />
            <Metric label={t('rm.lone.metric.total')} value={fmtNumber(data.data.total)} />
            <Metric label={t('rm.lone.metric.noUnit')} value={fmtNumber(rows.filter((r) => !r.unit).length)} />
          </div>
          <p className="small">{t('rm.lone.lede')}</p>
          {!rows.length ? (
            <div className="banner" data-tone="success" role="status">
              <p>{t('rm.lone.none')}</p>
            </div>
          ) : (
            <>
              <div className="rm-filters">
                <Field label={t('rm.f.search')}>{(id) => <input id={id} className="field" value={f.q} onChange={(e) => set('q', e.target.value)} />}</Field>
                <Field label={t('rm.f.type')}>
                  {(id) => (
                    <select id={id} className="field" value={f.type} onChange={(e) => set('type', e.target.value)}>
                      <option value="">{t('rm.all')}</option>
                      {typeKeys.map((k) => (
                        <option key={k} value={k}>
                          {typeName(k)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label={t('rm.lone.f.unit')}>
                  {(id) => (
                    <select id={id} className="field" value={f.unit} onChange={(e) => set('unit', e.target.value)}>
                      <option value="">{t('rm.all')}</option>
                      <option value={NO_UNIT}>{t('rm.noUnit')}</option>
                      {units.map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label={t('rm.lone.f.origin')}>
                  {(id) => (
                    <select id={id} className="field" value={f.origin} onChange={(e) => set('origin', e.target.value)}>
                      <option value="">{t('rm.all')}</option>
                      {['direct', 'change_set', 'ai', 'import'].map((o) => (
                        <option key={o} value={o}>
                          {t(`rm.origin.${o}`)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label={t('rm.lone.f.reason')}>
                  {(id) => (
                    <select id={id} className="field" value={f.reason} onChange={(e) => set('reason', e.target.value)}>
                      <option value="">{t('rm.all')}</option>
                      {reasonKeys.map((k) => (
                        <option key={k} value={k}>
                          {t(`rm.reason.${k}`)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              </div>
              <div className="bunyan-surface table-scroll">
                <table className="data-table">
                  <caption className="impact-cap">{t('rm.count', { n: fmtNumber(shown.length), m: fmtNumber(rows.length) })}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('rm.lone.col.element')}</th>
                      <th scope="col">{t('rm.lone.col.layer')}</th>
                      <th scope="col">{t('rm.lone.col.unit')}</th>
                      <th scope="col">{t('rm.lone.col.maker')}</th>
                      <th scope="col">{t('rm.lone.col.reason')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <ObjectLink id={r.id} name={r.name} nameAr={r.nameAr} /> {r.status === 'retired' ? <Badge>{t('status.retired')}</Badge> : null}
                          <div>
                            <TypeBadge type={r.typeKey} />
                          </div>
                        </td>
                        <td>{r.layer ? <LayerBadge layer={r.layer} /> : '—'}</td>
                        <td>{r.unit ? loc(r.unit.name, r.unit.nameAr) : r.ownerText ? `${r.ownerText} ${t('rm.lone.textOnly')}` : t('rm.noUnit')}</td>
                        <td className="small">
                          <Person name={r.createdByName} />
                          <div>
                            {t(`rm.origin.${r.origin}`)}
                            {r.changeSetId ? (
                              <>
                                {' · '}
                                <Link href={`/governance/change-sets/${r.changeSetId}`}>#{fmtNumber(r.changeSetNumber ?? 0)}</Link>
                              </>
                            ) : null}
                            {' · '}
                            {fmtDate(r.createdAt)}
                          </div>
                        </td>
                        <td className="small">
                          <ul className="rm-reasons">
                            {r.reasons.map((c) => (
                              <li key={c}>{t(`rm.reason.${c}`)}</li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : null}
    </>
  );
}

const LAYER_ORDER = ['motivation', 'strategy', 'business', 'application', 'data', 'technology', 'physical', 'implementation', 'other', 'cross'];
const NODE_W = 210;
const NODE_H = 64;
const GAP_X = 46;
const MIN_W = 1000;

/** Wide elements in the middle of a row, narrow ones towards the sides, so the busy types sit where the arrows meet. */
function centerOut(keys, weight) {
  const sorted = [...keys].sort((a, b) => weight(b) - weight(a));
  const out = [];
  sorted.forEach((k, i) => (i % 2 ? out.push(k) : out.unshift(k)));
  return out;
}

const short = (txt, n) => (txt.length > n ? txt.slice(0, n - 1) + '…' : txt);
const ZOOMS = [0.6, 0.8, 1, 1.25, 1.5, 2];

/** The relationships of one viewpoint drawn at the level of object types: a node per type, a coloured arrow per kind of relationship, with how many there are. */
function ViewpointGraph() {
  const { t, loc, fmtNumber, locale } = useI18n();
  const rtl = locale === 'ar';
  const { typeName } = useCatalog();
  const data = useFetch('/relationship-map');
  const vps = useFetch('/metamodel/viewpoints');
  const [key, setKey] = useState('');
  const [pick, setPick] = useState(null); // { kind: 'node' | 'edge', id }
  const [hover, setHover] = useState(null);
  const [zoom, setZoom] = useState(2); // index in ZOOMS
  const list = vps.data?.rows ?? vps.data ?? [];
  const vp = list.find((v) => v.key === key) ?? null;

  const graph = useMemo(() => {
    if (!vp || !data.data) return null;
    const inVp = new Set(vp.types);
    const layerOf = new Map(data.data.types.map((x) => [x.key, x.layer]));
    const edges = new Map();
    const linked = new Map(); // type -> set of element ids
    const degree = new Map();
    for (const r of data.data.relationships) {
      if (!inVp.has(r.source.typeKey) || !inVp.has(r.target.typeKey)) continue;
      const id = `${r.source.typeKey}|${r.relation}|${r.target.typeKey}`;
      const e = edges.get(id) ?? { id, from: r.source.typeKey, to: r.target.typeKey, relation: r.relation, n: 0, items: [] };
      e.n += 1;
      if (e.items.length < 25) e.items.push(r);
      edges.set(id, e);
      for (const x of [r.source, r.target]) (linked.get(x.typeKey) ?? linked.set(x.typeKey, new Set()).get(x.typeKey)).add(x.id);
      degree.set(r.source.typeKey, (degree.get(r.source.typeKey) ?? 0) + 1);
      degree.set(r.target.typeKey, (degree.get(r.target.typeKey) ?? 0) + 1);
    }
    const rows = new Map();
    for (const k of vp.types) {
      const l = layerOf.get(k) ?? 'other';
      (rows.get(l) ?? rows.set(l, []).get(l)).push(k);
    }
    const layers = [...LAYER_ORDER.filter((l) => rows.has(l)), ...[...rows.keys()].filter((l) => !LAYER_ORDER.includes(l))];
    const sorted = [...edges.values()].sort((a, b) => b.n - a.n);
    const layerIdx = new Map();
    const widest = Math.max(...layers.map((l) => rows.get(l).length));
    const W = Math.max(MIN_W, widest * (NODE_W + GAP_X) + GAP_X + 40);
    // a row that holds an arrow between two of its own types needs room above its nodes for the arc
    const arcRows = new Set(sorted.filter((e) => layerOf.get(e.from) === layerOf.get(e.to)).map((e) => layerOf.get(e.from) ?? 'other'));
    const pos = new Map();
    const bands = [];
    let y = 20;
    layers.forEach((l) => {
      const room = arcRows.has(l) ? 130 : 56;
      const top = y;
      const ny = top + room + NODE_H / 2;
      const ks = centerOut(rows.get(l), (k) => degree.get(k) ?? 0);
      ks.forEach((k, j) => pos.set(k, { x: ((j + 1) * W) / (ks.length + 1), y: ny, layer: l }));
      const height = room + NODE_H + 46;
      bands.push({ layer: l, top, height });
      layerIdx.set(l, bands.length - 1);
      y = top + height + 54;
    });
    // ports: arrows that meet one node leave it side by side instead of from the same point
    const ports = new Map();
    const side = (e, end) => {
      const a = pos.get(e.from);
      const b = pos.get(e.to);
      if (a.y === b.y) return 'top';
      return (end === 'from') === (a.y < b.y) ? 'bottom' : 'top';
    };
    for (const e of sorted) for (const end of ['from', 'to']) {
      const k = `${e[end]}|${side(e, end)}`;
      (ports.get(k) ?? ports.set(k, []).get(k)).push(`${e.id}|${end}`);
    }
    const portX = (e, end) => {
      const list = ports.get(`${e[end]}|${side(e, end)}`);
      const i = list.indexOf(`${e.id}|${end}`);
      const step = Math.min(30, (NODE_W - 60) / Math.max(1, list.length - 1 || 1));
      return pos.get(e[end]).x + (i - (list.length - 1) / 2) * step;
    };
    const relations = [...new Set(sorted.map((e) => e.relation))];
    return { edges: sorted, linked, pos, layers, bands, relations, degree, W, height: y - 20, portX };
  }, [vp, data.data]);

  /** A smooth curve from one node to the other, with the label at its middle. */
  const curve = (e, i) => {
    const a = graph.pos.get(e.from);
    const b = graph.pos.get(e.to);
    if (e.from === e.to) {
      const x = a.x + (rtl ? -1 : 1) * (NODE_W / 2 - 34) + (i % 3) * (rtl ? -6 : 6);
      const y = a.y - NODE_H / 2;
      const dir = rtl ? -1 : 1;
      return { d: `M ${x} ${y} C ${x + dir * 6} ${y - 58}, ${x + dir * 72} ${y - 58}, ${x + dir * 60} ${y}`, lx: x + dir * 33, ly: y - 62 };
    }
    const x1 = graph.portX(e, 'from');
    const x2 = graph.portX(e, 'to');
    if (a.y === b.y) {
      const y = a.y - NODE_H / 2;
      const lift = 44 + Math.min(62, Math.abs(x2 - x1) / 4) + (i % 3) * 8;
      return { d: `M ${x1} ${y} C ${x1} ${y - lift}, ${x2} ${y - lift}, ${x2} ${y}`, lx: (x1 + x2) / 2, ly: y - lift * 0.75 - 2 };
    }
    const down = a.y < b.y;
    const y1 = down ? a.y + NODE_H / 2 : a.y - NODE_H / 2;
    const y2 = down ? b.y - NODE_H / 2 : b.y + NODE_H / 2;
    const dy = (y2 - y1) * 0.55;
    return { d: `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`, lx: (x1 + x2) / 2 + ((i % 3) - 1) * 22, ly: (y1 + y2) / 2 + ((i % 2) * 2 - 1) * 14 };
  };
  const focus = hover ?? pick;
  const lit = (e) => !focus || (focus.kind === 'edge' ? focus.id === e.id : e.from === focus.id || e.to === focus.id);
  const litNode = (k) => !focus || (focus.kind === 'node' ? focus.id === k || graph.edges.some((e) => lit(e) && (e.from === k || e.to === k)) : graph.edges.some((e) => e.id === focus.id && (e.from === k || e.to === k)));
  const chosen = pick?.kind === 'edge' ? graph?.edges.find((e) => e.id === pick.id) : null;
  const byOrigin = ['archimate', 'togaf', 'nora', 'custom'];
  const toggle = (p) => setPick(pick?.id === p.id ? null : p);
  const keyAct = (p) => (ev) => (ev.key === 'Enter' || ev.key === ' ') && (ev.preventDefault(), toggle(p));

  return (
    <>
      <ErrorBox error={data.error || vps.error} onRetry={() => { data.reload(); vps.reload(); }} />
      {(data.loading && !data.data) || (vps.loading && !vps.data) ? <Loading /> : null}
      <section className="section rm-vp-pick" aria-label={t('rm.vp.choose')}>
        <Field label={t('rm.vp.choose')} hint={t('rm.vp.hint')}>
          {(id) => (
            <select
              id={id}
              className="field"
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                setPick(null);
                setHover(null);
              }}
            >
              <option value="">{t('rm.vp.none')}</option>
              {byOrigin.map((o) => {
                const items = list.filter((v) => (v.origin ?? 'custom') === o);
                return items.length ? (
                  <optgroup key={o} label={t(`origin.${o}`)}>
                    {items.map((v) => (
                      <option key={v.key} value={v.key}>
                        {loc(v.nameEn, v.nameAr)}
                      </option>
                    ))}
                  </optgroup>
                ) : null;
              })}
            </select>
          )}
        </Field>
      </section>

      {!vp ? (
        <div className="rm-welcome">
          <svg viewBox="0 0 240 120" aria-hidden="true" className="rm-welcome-art">
            <path d="M40 90 C 70 20, 110 20, 120 60 S 170 100, 205 30" className="rm-w-line" />
            <circle cx="40" cy="90" r="14" className="rm-w-a" />
            <circle cx="120" cy="60" r="14" className="rm-w-b" />
            <circle cx="205" cy="30" r="14" className="rm-w-c" />
          </svg>
          <p>{t('rm.vp.empty')}</p>
        </div>
      ) : null}
      {vp && graph ? (
        <>
          <div className="rm-vp-head">
            <div>
              <Badge tone="accent">{t(`origin.${vp.origin ?? 'custom'}`)}</Badge>
              <h2>{loc(vp.nameEn, vp.nameAr)}</h2>
            </div>
            <div className="rm-kpis" role="group" aria-label={t('rm.vp.choose')}>
              <div className="rm-kpi" data-k="types">
                <strong>{fmtNumber(vp.types.length)}</strong>
                <span>{t('rm.vp.types')}</span>
              </div>
              <div className="rm-kpi" data-k="kinds">
                <strong>{fmtNumber(graph.edges.length)}</strong>
                <span>{t('rm.vp.kinds')}</span>
              </div>
              <div className="rm-kpi" data-k="links">
                <strong>{fmtNumber(graph.edges.reduce((a, e) => a + e.n, 0))}</strong>
                <span>{t('rm.vp.links')}</span>
              </div>
              <div className="rm-kpi" data-k="gap" data-warn={vp.types.some((k) => !graph.linked.has(k)) ? 'true' : undefined}>
                <strong>{fmtNumber(vp.types.filter((k) => !graph.linked.has(k)).length)}</strong>
                <span>{t('rm.vp.unlinked')}</span>
              </div>
            </div>
          </div>
          {!graph.edges.length ? (
            <div className="banner" data-tone="warning" role="status">
              <p>{t('rm.vp.noLinks')}</p>
            </div>
          ) : null}
          {graph.relations.length ? (
            <ul className="rm-legend" aria-label={t('rm.vp.legendTitle')}>
              {graph.relations.map((r) => (
                <li key={r} data-rel={r}>
                  <span className="rm-swatch" aria-hidden="true" />
                  <RelationLabel relation={r} />
                </li>
              ))}
            </ul>
          ) : null}
          <div className="rm-tools" role="group" aria-label={t('rm.vp.zoom')}>
            <Button size="sm" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)} aria-label={t('rm.vp.zoomOut')}>
              −
            </Button>
            <span className="rm-zoom" aria-live="polite">{fmtNumber(Math.round(ZOOMS[zoom] * 100))}%</span>
            <Button size="sm" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)} aria-label={t('rm.vp.zoomIn')}>
              +
            </Button>
            <Button size="sm" onClick={() => setZoom(2)}>
              {t('rm.vp.fit')}
            </Button>
            {pick ? (
              <Button size="sm" onClick={() => setPick(null)}>
                {t('rm.vp.clear')}
              </Button>
            ) : null}
          </div>
          <div className="bunyan-surface rm-graph-wrap">
            <svg className="rm-graph" style={{ width: `${ZOOMS[zoom] * 100}%`, minWidth: Math.round(graph.W * ZOOMS[zoom] * 0.62) }} viewBox={`0 0 ${graph.W} ${graph.height}`} role="group" aria-label={t('rm.vp.aria', { name: loc(vp.nameEn, vp.nameAr) })}>
              {graph.bands.map((b) => (
                <g key={b.layer}>
                  <rect x="8" y={b.top} width={graph.W - 16} height={b.height} rx="22" className="rm-band" data-layer={b.layer} />
                  <text x={rtl ? graph.W - 30 : 30} y={b.top + 30} textAnchor={rtl ? 'end' : 'start'} className="rm-band-label" data-layer={b.layer}>
                    {t(`layer.${b.layer}`)}
                  </text>
                </g>
              ))}
              {graph.edges.map((e, i) => {
                const p = curve(e, i);
                const label = `${t(`rel.${e.relation}`)} · ${fmtNumber(e.n)}`;
                const w = label.length * 6.6 + 20;
                const on = lit(e);
                return (
                  <g key={e.id} className="rm-edge" data-rel={e.relation} data-dim={on ? undefined : 'true'} data-on={pick?.id === e.id ? 'true' : undefined} style={{ '--i': i }}>
                    <path d={p.d} pathLength="1" className="rm-edge-line" markerEnd={`url(#rm-arrow-${e.relation})`} style={{ strokeWidth: 1.8 + Math.min(4, Math.log2(e.n + 1) * 1.0) }} />
                    {focus && on ? <path d={p.d} className="rm-edge-flow" /> : null}
                    <path
                      d={p.d}
                      className="rm-edge-hit"
                      tabIndex={0}
                      role="button"
                      aria-pressed={pick?.id === e.id}
                      aria-label={`${typeName(e.from)} ${t(`rel.${e.relation}`)} ${typeName(e.to)} ${e.n}`}
                      onClick={() => toggle({ kind: 'edge', id: e.id })}
                      onKeyDown={keyAct({ kind: 'edge', id: e.id })}
                      onMouseEnter={() => setHover({ kind: 'edge', id: e.id })}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover({ kind: 'edge', id: e.id })}
                      onBlur={() => setHover(null)}
                    />
                    <g className="rm-pill" transform={`translate(${p.lx - w / 2}, ${p.ly - 12})`}>
                      <rect width={w} height="24" rx="12" />
                      <text x={w / 2} y="16" textAnchor="middle">
                        {label}
                      </text>
                    </g>
                  </g>
                );
              })}
              {vp.types.map((k, ni) => {
                const p = graph.pos.get(k);
                const n = graph.linked.get(k)?.size ?? 0;
                const name = typeName(k);
                const tx = rtl ? NODE_W - 24 : 24;
                return (
                  <g
                    key={k}
                    className="rm-node"
                    data-layer={p.layer}
                    data-empty={n ? undefined : 'true'}
                    data-on={pick?.id === k ? 'true' : undefined}
                    data-dim={litNode(k) ? undefined : 'true'}
                    style={{ '--i': ni }}
                    transform={`translate(${p.x - NODE_W / 2}, ${p.y - NODE_H / 2})`}
                    tabIndex={0}
                    role="button"
                    aria-pressed={pick?.id === k}
                    aria-label={`${name} ${n}`}
                    onClick={() => toggle({ kind: 'node', id: k })}
                    onKeyDown={keyAct({ kind: 'node', id: k })}
                    onMouseEnter={() => setHover({ kind: 'node', id: k })}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover({ kind: 'node', id: k })}
                    onBlur={() => setHover(null)}
                  >
                    <title>{name}</title>
                    <rect className="rm-node-card" width={NODE_W} height={NODE_H} rx="16" />
                    <rect className="rm-stripe" x={rtl ? NODE_W - 9 : 0} y="10" width="9" height={NODE_H - 20} rx="4.5" />
                    <text x={tx} y="27" textAnchor={rtl ? 'end' : 'start'} className="rm-node-name">
                      {short(name, 19)}
                    </text>
                    <text x={tx} y="47" textAnchor={rtl ? 'end' : 'start'} className="rm-node-n">
                      {n ? t('rm.vp.nodeN', { n: fmtNumber(n) }) : t('rm.vp.nodeNone')}
                    </text>
                    <g transform={`translate(${rtl ? 30 : NODE_W - 30}, ${NODE_H / 2})`} className="rm-count">
                      <circle r="16" />
                      <text y="4.5" textAnchor="middle">
                        {fmtNumber(graph.degree.get(k) ?? 0)}
                      </text>
                    </g>
                  </g>
                );
              })}
              <defs>
                {graph.relations.map((r) => (
                  <marker key={r} id={`rm-arrow-${r}`} viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="context-stroke" />
                  </marker>
                ))}
              </defs>
            </svg>
          </div>
          <p className="small">{t('rm.vp.legend')}</p>

          {chosen ? (
            <section className="section" aria-label={t('rm.vp.selected')}>
              <h2 className="rm-sel-title">
                <TypeBadge type={chosen.from} /> <span className="rm-sel-rel" data-rel={chosen.relation}><RelationLabel relation={chosen.relation} /></span> <TypeBadge type={chosen.to} /> <span className="small">({fmtNumber(chosen.n)})</span>
              </h2>
              <div className="bunyan-surface table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">{t('rm.col.source')}</th>
                      <th scope="col">{t('rm.col.target')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chosen.items.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <ObjectLink id={r.source.id} name={r.source.name} nameAr={r.source.nameAr} />
                        </td>
                        <td>
                          <ObjectLink id={r.target.id} name={r.target.name} nameAr={r.target.nameAr} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {chosen.n > chosen.items.length ? <p className="small">{t('rm.vp.firstOnly', { n: fmtNumber(chosen.items.length), m: fmtNumber(chosen.n) })}</p> : null}
            </section>
          ) : null}

          <section className="section" aria-label={t('rm.vp.kinds')}>
            <h2>{t('rm.vp.table')}</h2>
            <div className="bunyan-surface table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">{t('rm.col.source')}</th>
                    <th scope="col">{t('rm.col.relation')}</th>
                    <th scope="col">{t('rm.col.target')}</th>
                    <th scope="col">{t('rm.vp.count')}</th>
                  </tr>
                </thead>
                <tbody>
                  {graph.edges.map((e) => (
                    <tr key={e.id} data-selected={pick?.id === e.id ? 'true' : undefined}>
                      <td>
                        <TypeBadge type={e.from} />
                      </td>
                      <td>
                        <span className="rm-sel-rel" data-rel={e.relation}>
                          <RelationLabel relation={e.relation} />
                        </span>
                      </td>
                      <td>
                        <TypeBadge type={e.to} />
                      </td>
                      <td>
                        <Button size="sm" onClick={() => setPick({ kind: 'edge', id: e.id })}>
                          {fmtNumber(e.n)}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}
