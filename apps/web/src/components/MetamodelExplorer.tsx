// @ts-nocheck
'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Badge, Empty, ErrorBox, Icon, Loading, PageHead } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { ViewpointGaps } from '@/components/ViewpointGaps';
import { useI18n } from '@/i18n';

/**
 * One page for each thing the platform models (object types, relationship types, viewpoints, definition-model components, templates).
 * Every figure is worked out from the same lists the management tabs show, so the numbers here and there can never disagree.
 */
export type ExploreKind = 'types' | 'relationships' | 'viewpoints' | 'components' | 'templates';
export const EXPLORE_KINDS: ExploreKind[] = ['types', 'relationships', 'viewpoints', 'components', 'templates'];

const LAYERS = ['motivation', 'strategy', 'business', 'application', 'data', 'technology', 'implementation', 'other'];
const LAYER_COLOR: Record<string, string> = {
  motivation: '#e08a3c',
  strategy: '#8a6ee8',
  business: '#d4aa54',
  application: '#19a39a',
  data: '#3b82f6',
  technology: '#2da36a',
  implementation: '#c27a00',
  other: '#7d8da6',
};
const REL_COLOR: Record<string, string> = {
  composition: '#1e4a9a',
  aggregation: '#3b82f6',
  assignment: '#19a39a',
  realization: '#8a6ee8',
  serving: '#2da36a',
  access: '#c27a00',
  influence: '#e08a3c',
  association: '#7d8da6',
  triggering: '#d6372b',
  flow: '#d4aa54',
  specialization: '#a05fb5',
};
const ORIGIN_LABEL: Record<string, string> = { archimate: 'ArchiMate', togaf: 'TOGAF', nora: 'NORA' };
const FALLBACK = ['#1e4a9a', '#19a39a', '#d4aa54', '#8a6ee8', '#e08a3c', '#2da36a', '#3b82f6', '#a05fb5'];
const TAB_OF: Record<ExploreKind, string> = { types: 'types', relationships: 'relationships', viewpoints: 'viewpoints', components: 'definition', templates: 'templates' };

/* ------------------------------------------------------------------ small helpers */

function useReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  return ready;
}

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** A number that counts up to its value (it just shows the value when the person prefers no motion). */
function CountUp({ value, ms = 900 }: { value: number; ms?: number }) {
  const { fmtNumber } = useI18n();
  const [v, setV] = useState(0);
  useEffect(() => {
    if (reducedMotion() || !value) {
      setV(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      setV(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{fmtNumber(v)}</>;
}

interface Slice {
  key: string;
  label: string;
  value: number;
  color: string;
}

/** A ring split into slices. Hover (or focus) a slice or its legend line to read it in the middle; click to filter. */
function Donut({ slices, total, caption, active, onActive, onPick, picked }: { slices: Slice[]; total: number; caption: string; active: string | null; onActive: (k: string | null) => void; onPick?: (k: string) => void; picked?: string }) {
  const { fmtNumber } = useI18n();
  const ready = useReady();
  const R = 84;
  const C = 2 * Math.PI * R;
  const sum = slices.reduce((s, x) => s + x.value, 0) || 1;
  let acc = 0;
  const cur = slices.find((s) => s.key === active);
  return (
    <div className="mx-donut">
      <svg viewBox="0 0 220 220" role="img" aria-label={caption}>
        <circle cx="110" cy="110" r={R} className="mx-donut-track" />
        {slices.map((s, i) => {
          const frac = s.value / sum;
          const dash = Math.max(0, frac * C - (slices.length > 1 ? 3 : 0));
          const off = -acc * C;
          acc += frac;
          return (
            <circle
              key={s.key}
              cx="110"
              cy="110"
              r={R}
              className="mx-donut-slice"
              data-dim={active && active !== s.key ? '1' : undefined}
              data-picked={picked === s.key ? '1' : undefined}
              stroke={s.color}
              strokeDasharray={`${ready ? dash : 0} ${C}`}
              strokeDashoffset={off}
              style={{ transitionDelay: `${i * 60}ms` }}
              tabIndex={0}
              onMouseEnter={() => onActive(s.key)}
              onMouseLeave={() => onActive(null)}
              onFocus={() => onActive(s.key)}
              onBlur={() => onActive(null)}
              onClick={() => onPick && onPick(s.key)}
            >
              <title>{`${s.label}: ${fmtNumber(s.value)}`}</title>
            </circle>
          );
        })}
      </svg>
      <div className="mx-donut-mid" aria-hidden="true">
        <strong>{cur ? fmtNumber(cur.value) : <CountUp value={total} />}</strong>
        <span>{cur ? cur.label : caption}</span>
        {cur ? <em>{Math.round((cur.value / sum) * 100)}%</em> : null}
      </div>
    </div>
  );
}

function Legend({ slices, active, onActive, onPick, picked }: { slices: Slice[]; active: string | null; onActive: (k: string | null) => void; onPick?: (k: string) => void; picked?: string }) {
  const { fmtNumber } = useI18n();
  return (
    <ul className="mx-legend">
      {slices.map((s) => (
        <li key={s.key}>
          <button
            type="button"
            data-on={active === s.key || picked === s.key ? '1' : undefined}
            onMouseEnter={() => onActive(s.key)}
            onMouseLeave={() => onActive(null)}
            onFocus={() => onActive(s.key)}
            onBlur={() => onActive(null)}
            onClick={() => onPick && onPick(s.key)}
          >
            <i style={{ background: s.color }} />
            <span>{s.label}</span>
            <b>{fmtNumber(s.value)}</b>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Horizontal bars that grow in. */
function Bars({ rows, onPick, picked }: { rows: { key: string; label: string; value: number; max?: number; color?: string; note?: string }[]; onPick?: (k: string) => void; picked?: string }) {
  const { fmtNumber } = useI18n();
  const ready = useReady();
  const max = Math.max(1, ...rows.map((r) => r.max ?? r.value));
  return (
    <ul className="mx-bars">
      {rows.map((r, i) => {
        const inner = (
          <>
            <span className="mx-bar-label">{r.label}</span>
            <span className="mx-bar-track">
              <span className="mx-bar-fill" style={{ width: ready ? `${(r.value / max) * 100}%` : '0%', background: r.color || 'var(--accent-fill)', transitionDelay: `${i * 45}ms` }} />
            </span>
            <b className="mx-bar-val">{r.note ?? fmtNumber(r.value)}</b>
          </>
        );
        return (
          <li key={r.key} data-on={picked === r.key ? '1' : undefined}>
            {onPick ? (
              <button type="button" onClick={() => onPick(r.key)}>
                {inner}
              </button>
            ) : (
              <div>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Panel({ title, hint, actions, children, wide }: { title?: string; hint?: string; actions?: any; children: any; wide?: boolean }) {
  return (
    <section className="mx-panel" data-wide={wide ? '1' : undefined}>
      <header>
        <div>
          {title ? <h2>{title}</h2> : null}
          {hint ? <p>{hint}</p> : null}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

function Seg({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { key: string; label: string }[] }) {
  return (
    <div className="mx-seg" role="group">
      {options.map((o) => (
        <button key={o.key} type="button" aria-pressed={value === o.key} onClick={() => onChange(o.key)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="mx-stat" data-tone={tone}>
      <b>
        <CountUp value={value} />
      </b>
      <span>{label}</span>
    </div>
  );
}

function Hero({ kind, value, label, lede, stats, children }: any) {
  const ICON: Record<string, string> = { types: 'database', relationships: 'link', viewpoints: 'eye', components: 'layers', templates: 'clipboard' };
  return (
    <section className="mx-hero" data-kind={kind}>
      <div className="mx-hero-main">
        <span className="mx-hero-ico" aria-hidden="true">
          <Icon name={ICON[kind] || 'list'} />
        </span>
        <div>
          <p className="mx-hero-label">{label}</p>
          <p className="mx-hero-num">
            <CountUp value={value} />
          </p>
          <p className="mx-hero-lede">{lede}</p>
        </div>
      </div>
      <div className="mx-hero-stats">{stats}</div>
      {children}
    </section>
  );
}

function Switcher({ kind, counts }: { kind: ExploreKind; counts: Record<string, string> }) {
  const { t } = useI18n();
  const NAME: Record<ExploreKind, string> = { types: 'mm.objectTypes', relationships: 'mm.relationshipTypes', viewpoints: 'mm.viewpoints', components: 'mm.components', templates: 'mm.tabTemplates' };
  return (
    <nav className="mx-switch" aria-label={t('mx.switch')}>
      {EXPLORE_KINDS.map((k) => (
        <Link key={k} href={`/metamodel/explore/${k}`} aria-current={k === kind ? 'page' : undefined}>
          <span>{t(NAME[k])}</span>
          <b>{counts[k] ?? '—'}</b>
        </Link>
      ))}
    </nav>
  );
}

/** A table with a search box; long lists show the first rows and a button for the rest. */
function ListTable({ columns, rows, search, empty, step = 25 }: { columns: { key: string; label: string; cell: (r: any) => any; align?: string }[]; rows: any[]; search: string; empty: string; step?: number }) {
  const { t, fmtNumber } = useI18n();
  const [limit, setLimit] = useState(step);
  useEffect(() => setLimit(step), [rows, step]);
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <>
      <div className="table-scroll">
        <table className="data-table">
          <caption className="impact-cap">{t('mx.count', { n: fmtNumber(Math.min(limit, rows.length)), m: fmtNumber(rows.length) })}</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" style={c.align ? { textAlign: c.align } : undefined}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((r, i) => (
              <tr key={r.key ?? i}>
                {columns.map((c) => (
                  <td key={c.key} style={c.align ? { textAlign: c.align } : undefined}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit ? (
        <p className="mx-more">
          <button type="button" className="mx-link" onClick={() => setLimit(limit + step * 4)}>
            {t('mx.showMore', { n: fmtNumber(Math.min(step * 4, rows.length - limit)) })}
          </button>
        </p>
      ) : null}
    </>
  );
}

function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="mx-search">
      <Icon name="search" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

/* ------------------------------------------------------------------ the page */

export function MetamodelExplorer({ kind }: { kind: ExploreKind }) {
  const { t, fmtNumber } = useI18n();
  const overview = useFetch('/metamodel/overview');
  const templates = useFetch('/metamodel/templates');
  const o = overview.data;
  const counts: Record<string, string> = {
    types: o ? fmtNumber(o.objectTypes) : '—',
    relationships: o ? fmtNumber(o.relationshipTypes) : '—',
    viewpoints: o ? fmtNumber(o.viewpoints) : '—',
    components: o ? fmtNumber(o.definitionComponents) : '—',
    templates: templates.data ? `${fmtNumber(templates.data.filter((x: any) => x.appliedAt).length)}/${fmtNumber(templates.data.length)}` : '—',
  };
  const TITLE: Record<ExploreKind, string> = { types: 'mm.objectTypes', relationships: 'mm.relationshipTypes', viewpoints: 'mm.viewpoints', components: 'mm.components', templates: 'mm.tabTemplates' };
  return (
    <div className="mx-page">
      <PageHead
        eyebrow={t('mx.eyebrow')}
        title={t(TITLE[kind])}
        lede={t(`mx.${kind}.lede`)}
        actions={
          <>
            <Link className="bunyan-btn" data-variant="secondary" href="/metamodel">
              {t('mx.back')}
            </Link>
          </>
        }
      />
      <Switcher kind={kind} counts={counts} />
      {kind === 'types' ? <TypesView overview={o} /> : null}
      {kind === 'relationships' ? <RelationshipsView overview={o} /> : null}
      {kind === 'viewpoints' ? <ViewpointsView /> : null}
      {kind === 'components' ? <ComponentsView /> : null}
      {kind === 'templates' ? <TemplatesView res={templates} /> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ object types */

function TypesView({ overview }: any) {
  const { t, loc, fmtNumber } = useI18n();
  const res = useFetch<any[]>('/metamodel/object-types');
  const [mode, setMode] = useState('types');
  const [active, setActive] = useState<string | null>(null);
  const [layer, setLayer] = useState('');
  const [q, setQ] = useState('');
  const data = res.data;
  const stats = useMemo(() => {
    if (!data) return null;
    const by = new Map<string, any[]>();
    for (const x of data) (by.get(x.layer) ?? by.set(x.layer, []).get(x.layer)).push(x);
    const layers = [...by.entries()].map(([k, l]) => ({ k, types: l.length, objects: l.reduce((s, x) => s + x.objectCount, 0) }));
    layers.sort((a, b) => LAYERS.indexOf(a.k) - LAYERS.indexOf(b.k));
    return {
      layers,
      standard: data.filter((x) => x.isStandard).length,
      added: data.filter((x) => !x.isStandard).length,
      used: data.filter((x) => x.objectCount > 0).length,
      empty: data.filter((x) => x.objectCount === 0),
      objects: data.reduce((s, x) => s + x.objectCount, 0),
      attrs: data.reduce((s, x) => s + (x.attributes?.length ?? 0), 0),
    };
  }, [data]);
  if (res.error) return <ErrorBox error={res.error} onRetry={res.reload} />;
  if (!data || !stats) return <Loading />;
  const slices: Slice[] = stats.layers.map((l) => ({ key: l.k, label: t(`layer.${l.k}`), value: mode === 'types' ? l.types : l.objects, color: LAYER_COLOR[l.k] ?? '#7d8da6' }));
  const top = [...data].sort((a, b) => b.objectCount - a.objectCount).slice(0, 10);
  const rows = data
    .filter((x) => (!layer || x.layer === layer) && (!q || `${x.key} ${x.nameEn} ${x.nameAr}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.objectCount - a.objectCount);
  return (
    <>
      <Hero
        kind="types"
        value={data.length}
        label={t('mm.objectTypes')}
        lede={t('mx.types.what')}
        stats={
          <>
            <Stat label={t('mm.detail.standard')} value={stats.standard} />
            <Stat label={t('mm.detail.added')} value={stats.added} tone="brand" />
            <Stat label={t('mx.types.inUse')} value={stats.used} tone="success" />
            <Stat label={t('mm.detail.empty')} value={stats.empty.length} tone="warning" />
            <Stat label={t('mx.types.objects')} value={stats.objects} />
            <Stat label={t('mx.types.attrs')} value={stats.attrs} />
          </>
        }
      />
      <div className="mx-grid">
        <Panel
          title={t('mx.types.byLayer')}
          hint={t('mx.types.byLayerHint')}
          actions={<Seg value={mode} onChange={setMode} options={[{ key: 'types', label: t('mx.types.modeTypes') }, { key: 'objects', label: t('mx.types.modeObjects') }]} />}
        >
          <div className="mx-split">
            <Donut slices={slices} total={slices.reduce((s, x) => s + x.value, 0)} caption={mode === 'types' ? t('mm.objectTypes') : t('mx.types.objects')} active={active} onActive={setActive} onPick={(k) => setLayer(layer === k ? '' : k)} picked={layer} />
            <Legend slices={slices} active={active} onActive={setActive} onPick={(k) => setLayer(layer === k ? '' : k)} picked={layer} />
          </div>
        </Panel>
        <Panel title={t('mx.types.top')} hint={t('mx.types.topHint')}>
          <Bars rows={top.map((x) => ({ key: x.key, label: loc(x.nameEn, x.nameAr), value: x.objectCount, color: LAYER_COLOR[x.layer] }))} />
        </Panel>
      </div>
      {stats.empty.length ? (
        <Panel title={t('mx.types.emptyTitle', { n: fmtNumber(stats.empty.length) })} hint={t('mx.types.emptyHint')} wide>
          <div className="mx-chips">
            {stats.empty.map((x) => (
              <span key={x.key} className="mx-chip" style={{ borderColor: LAYER_COLOR[x.layer] }}>
                <i style={{ background: LAYER_COLOR[x.layer] }} />
                {loc(x.nameEn, x.nameAr)}
              </span>
            ))}
          </div>
        </Panel>
      ) : null}
      <Panel
        title={t('mx.list')}
        wide
        actions={
          <div className="mx-tools">
            <label className="mx-select">
              <span>{t('mx.layerFilter')}</span>
              <select value={layer} onChange={(e) => setLayer(e.target.value)} aria-label={t('mx.layerFilter')}>
                <option value="">{t('mx.allLayers')}</option>
                {stats.layers.map((l) => (
                  <option key={l.k} value={l.k}>
                    {t(`layer.${l.k}`)} ({fmtNumber(l.types)})
                  </option>
                ))}
              </select>
            </label>
            <Search value={q} onChange={setQ} placeholder={t('mx.search')} />
          </div>
        }
      >
        {layer ? (
          <p className="mx-filter">
            {t('mx.filteredBy')} <Badge layer={layer}>{t(`layer.${layer}`)}</Badge>{' '}
            <button type="button" className="mx-link" onClick={() => setLayer('')}>
              {t('mx.clear')}
            </button>
          </p>
        ) : null}
        <ListTable
          rows={rows}
          search={q}
          empty={t('mx.none')}
          columns={[
            { key: 'n', label: t('mm.tabTypes'), cell: (x) => <strong>{loc(x.nameEn, x.nameAr)}</strong> },
            { key: 'l', label: t('mm.layer'), cell: (x) => <Badge layer={x.layer}>{t(`layer.${x.layer}`)}</Badge> },
            { key: 'a', label: t('mm.attributes'), cell: (x) => fmtNumber(x.attributes?.length ?? 0), align: 'end' },
            { key: 'o', label: t('mm.objects'), cell: (x) => (x.objectCount ? <Link href={`/repository?type=${x.key}`}>{fmtNumber(x.objectCount)}</Link> : <span className="muted">0</span>), align: 'end' },
            { key: 's', label: t('mm.origin'), cell: (x) => (x.isStandard ? <Badge>{t('mm.standard')}</Badge> : <Badge tone="brand">{x.source === 'custom' ? t('mm.custom') : t('mm.extension')}</Badge>) },
          ]}
        />
      </Panel>
    </>
  );
}

/* ------------------------------------------------------------------ relationship types */

function RelationshipsView({ overview }: any) {
  const { t, fmtNumber } = useI18n();
  const res = useFetch<any[]>('/metamodel/relationship-types');
  const types = useFetch<any[]>('/metamodel/object-types');
  const [active, setActive] = useState<string | null>(null);
  const [cell, setCell] = useState<any>(null);
  const data = res.data;
  const layerOf = useMemo(() => new Map((types.data ?? []).map((x: any) => [x.key, x.layer])), [types.data]);
  const st = useMemo(() => {
    if (!data) return null;
    const used = data.filter((r) => r.instanceCount > 0);
    const rel = new Map<string, number>();
    const matrix = new Map<string, { rules: number }>();
    for (const r of data) {
      rel.set(r.relation, (rel.get(r.relation) ?? 0) + 1);
      const k = `${layerOf.get(r.sourceType) ?? 'other'}|${layerOf.get(r.targetType) ?? 'other'}`;
      const e = matrix.get(k) ?? matrix.set(k, { rules: 0 }).get(k);
      e.rules++;
    }
    return { rel: [...rel.entries()], used: used.length, unused: data.length - used.length, matrix };
  }, [data, layerOf]);
  if (res.error) return <ErrorBox error={res.error} onRetry={res.reload} />;
  if (!data || !st) return <Loading />;
  const noRule = Number(overview?.relationshipInstancesWithoutRule) || 0;
  const slices: Slice[] = st.rel.map(([k, v]) => ({ key: k, label: t(`rel.${k}`), value: v, color: REL_COLOR[k] ?? '#7d8da6' })).sort((a, b) => b.value - a.value);
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const maxKind = Math.max(1, ...slices.map((x) => x.value));
  const maxCell = Math.max(1, ...[...st.matrix.values()].map((c) => c.rules));
  return (
    <>
      <Hero
        kind="relationships"
        value={data.length}
        label={t('mm.relationshipTypes')}
        lede={t('mx.rel.what')}
        stats={
          <>
            <Stat label={t('mx.rel.used')} value={st.used} tone="success" />
            <Stat label={t('mx.rel.unused')} value={st.unused} tone="warning" />
            <Stat label={t('mm.detail.standard')} value={data.filter((r) => r.isStandard).length} />
            <Stat label={t('mm.detail.added')} value={data.filter((r) => !r.isStandard).length} tone="brand" />
          </>
        }
      />
      <section className="mx-recon" aria-label={t('mx.rel.reconTitle')}>
        <div className="mx-recon-side">
          <span className="mx-recon-tag">{t('mx.rel.rulesTag')}</span>
          <b className="mx-recon-num">
            <CountUp value={data.length} />
          </b>
          <p>{t('mx.rel.rulesText')}</p>
        </div>
        <div className="mx-recon-mid" aria-hidden="true">
          <svg viewBox="0 0 220 60" preserveAspectRatio="none">
            <path d="M4 30 H196" className="mx-recon-line" />
            <path d="M186 20 L208 30 L186 40" className="mx-recon-arrow" />
            <circle r="4" className="mx-recon-dot">
              <animateMotion dur="2.6s" repeatCount="indefinite" path="M4 30 H196" />
            </circle>
            <circle r="4" className="mx-recon-dot">
              <animateMotion dur="2.6s" begin="1.3s" repeatCount="indefinite" path="M4 30 H196" />
            </circle>
          </svg>
          <span>{t('mx.rel.reconArrow')}</span>
        </div>
        <div className="mx-recon-side mx-recon-open" data-tone="gold">
          <p>{t('mx.rel.instText')}</p>
          <Link href="/relationships" className="mx-recon-link">
            {t('mx.rel.openMap')}
            <Icon name="chevron" />
          </Link>
        </div>
        {noRule ? (
          <div className="mx-recon-foot">
            <p className="mx-recon-verdict" data-tone="warning">
              <Icon name="alert" /> {t('mx.rel.verdictWarn', { n: fmtNumber(noRule) })}
            </p>
          </div>
        ) : null}
      </section>
      <Panel title={t('mx.rel.byKind')} hint={t('mx.rel.byKindHint')} wide>
        <div className="mx-kinds">
          <Donut slices={slices} total={total} caption={t('mm.relationshipTypes')} active={active} onActive={setActive} />
          <ul className="mx-kind-grid">
            {slices.map((s, i) => (
              <li key={s.key}>
                <button
                  type="button"
                  className="mx-kind"
                  data-on={active === s.key ? '1' : undefined}
                  style={{ '--c': s.color, animationDelay: `${i * 40}ms` } as any}
                  onMouseEnter={() => setActive(s.key)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(s.key)}
                  onBlur={() => setActive(null)}
                >
                  <span className="mx-kind-name">
                    <i />
                    {s.label}
                  </span>
                  <b>{fmtNumber(s.value)}</b>
                  <span className="mx-kind-bar">
                    <span style={{ width: `${(s.value / maxKind) * 100}%` }} />
                  </span>
                  <em>{Math.round((s.value / total) * 100)}%</em>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </Panel>
      <Panel title={t('mx.rel.matrix')} hint={t('mx.rel.matrixHint')} wide>
        <div className="mx-matrix-wrap">
          <div className="mx-matrix" style={{ gridTemplateColumns: `max-content repeat(${LAYERS.length}, minmax(34px, 1fr))` }}>
            <span className="mx-mx-corner">{t('mx.rel.from')} ↓ / {t('mx.rel.to')} →</span>
            {LAYERS.map((l) => (
              <span key={l} className="mx-mx-head" title={t(`layer.${l}`)}>
                <i style={{ background: LAYER_COLOR[l] }} />
                <em>{t(`layer.${l}`)}</em>
              </span>
            ))}
            {LAYERS.map((a, ri) => (
              <MatrixRow key={a} a={a} ri={ri} st={st} maxCell={maxCell} cell={cell} setCell={setCell} t={t} fmtNumber={fmtNumber} />
            ))}
          </div>
        </div>
        <div className="mx-cellinfo" aria-live="polite">
          {cell ? (
            <>
              <strong>
                {t(`layer.${cell.a}`)} → {t(`layer.${cell.b}`)}
              </strong>
              <span>{t('mx.rel.cell', { rules: fmtNumber(cell.rules) })}</span>
            </>
          ) : (
            <span className="muted">{t('mx.rel.cellHint')}</span>
          )}
        </div>
      </Panel>
    </>
  );
}

function MatrixRow({ a, ri, st, maxCell, cell, setCell, t, fmtNumber }: any) {
  const ready = useReady();
  return (
    <>
      <span className="mx-mx-side" title={t(`layer.${a}`)}>
        <i style={{ background: LAYER_COLOR[a] }} />
        {t(`layer.${a}`)}
      </span>
      {LAYERS.map((b, ci) => {
        const c = st.matrix.get(`${a}|${b}`);
        const v = c ? c.rules : 0;
        const on = cell && cell.a === a && cell.b === b;
        return (
          <button
            key={b}
            type="button"
            className="mx-cell"
            data-empty={v ? undefined : '1'}
            data-on={on ? '1' : undefined}
            style={{ '--lvl': ready ? v / maxCell : 0, transitionDelay: `${(ri + ci) * 25}ms` } as any}
            onMouseEnter={() => setCell({ a, b, rules: c?.rules ?? 0 })}
            onFocus={() => setCell({ a, b, rules: c?.rules ?? 0 })}
            aria-label={`${t(`layer.${a}`)} → ${t(`layer.${b}`)}: ${fmtNumber(v)}`}
          >
            {v ? fmtNumber(v) : ''}
          </button>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ viewpoints and definition model (same shape) */

function CoverageView({ kind, path }: { kind: 'viewpoints' | 'components'; path: string }) {
  const { t, loc, fmtNumber } = useI18n();
  const res = useFetch<any[]>(path);
  const [active, setActive] = useState<string | null>(null);
  const [group, setGroup] = useState('');
  const [state, setState] = useState('all');
  const [q, setQ] = useState('');
  const [showGaps, setShowGaps] = useState(true);
  const data = res.data;
  const groupKey = kind === 'viewpoints' ? 'origin' : 'domain';
  if (res.error) return <ErrorBox error={res.error} onRetry={res.reload} />;
  if (!data) return <Loading />;
  const full = data.filter((x) => x.typesWithoutObjects === 0);
  const gaps = data.filter((x) => x.typesWithoutObjects > 0);
  const empty = data.filter((x) => !(x.instanceCount > 0));
  const groups = new Map<string, any[]>();
  for (const x of data) (groups.get(x[groupKey]) ?? groups.set(x[groupKey], []).get(x[groupKey])).push(x);
  const gname = (k: string) => (kind === 'components' ? t(`layer.${k}`) : ORIGIN_LABEL[k] ?? k);
  const gcolor = (k: string, i: number) => (kind === 'components' ? LAYER_COLOR[k] : FALLBACK[i % FALLBACK.length]);
  const avg = data.length ? Math.round(data.reduce((s, x) => s + x.percent, 0) / data.length) : 0;
  const slices: Slice[] = [
    { key: 'full', label: t('mm.vpFullyCovered'), value: full.length, color: '#2da36a' },
    { key: 'gaps', label: t('mm.vpGaps'), value: gaps.length - (kind === 'components' ? empty.filter((x) => x.typesWithoutObjects > 0).length : 0), color: '#d4aa54' },
    ...(kind === 'components' ? [{ key: 'empty', label: t('mm.notModelled'), value: empty.filter((x) => x.typesWithoutObjects > 0).length, color: '#d6372b' }] : []),
  ].filter((s) => s.value > 0);
  const rows = data
    .filter((x) => (!group || x[groupKey] === group) && (state === 'all' || (state === 'full' ? x.typesWithoutObjects === 0 : x.typesWithoutObjects > 0)))
    .filter((x) => !q || `${x.key} ${x.nameEn} ${x.nameAr}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.percent - b.percent || a.nameEn.localeCompare(b.nameEn));
  const bars = [...groups.entries()].map(([k, l], i) => ({ key: k, label: gname(k), value: l.length, color: gcolor(k, i), note: `${fmtNumber(l.filter((x) => x.typesWithoutObjects === 0).length)} / ${fmtNumber(l.length)}` }));
  return (
    <>
      <Hero
        kind={kind}
        value={data.length}
        label={t(kind === 'viewpoints' ? 'mm.viewpoints' : 'mm.components')}
        lede={t(`mx.${kind}.what`)}
        stats={
          <>
            <Stat label={t('mm.vpFullyCovered')} value={full.length} tone="success" />
            <Stat label={t('mm.vpGaps')} value={gaps.length} tone="warning" />
            <Stat label={t('mx.cov.avg')} value={avg} />
            <Stat label={t('mx.cov.objects')} value={data.reduce((s, x) => s + (x.instanceCount ?? 0), 0)} />
          </>
        }
      >
        {kind === 'viewpoints' && gaps.length > 0 ? (
          <button type="button" className="bunyan-btn" data-variant="primary" aria-expanded={showGaps} onClick={() => setShowGaps((v) => !v)}>
            <Icon name="flow" /> {t('mm.gapsOpen')} ({fmtNumber(gaps.length)})
          </button>
        ) : null}
      </Hero>
      {kind === 'viewpoints' && showGaps ? <ViewpointGaps onClose={() => setShowGaps(false)} onChanged={res.reload} /> : null}
      <div className="mx-grid">
        <Panel title={t('mx.cov.donut')} hint={t(`mx.${kind}.donutHint`)}>
          <div className="mx-split">
            <Donut slices={slices} total={data.length} caption={t(kind === 'viewpoints' ? 'mm.viewpoints' : 'mm.components')} active={active} onActive={setActive} onPick={(k) => setState(k === 'full' ? (state === 'full' ? 'all' : 'full') : state === 'gaps' ? 'all' : 'gaps')} picked={state === 'full' ? 'full' : state === 'gaps' ? 'gaps' : undefined} />
            <Legend slices={slices} active={active} onActive={setActive} onPick={(k) => setState(k === 'full' ? (state === 'full' ? 'all' : 'full') : state === 'gaps' ? 'all' : 'gaps')} picked={state === 'full' ? 'full' : state === 'gaps' ? 'gaps' : undefined} />
          </div>
        </Panel>
        <Panel title={t(kind === 'viewpoints' ? 'mx.viewpoints.byGroup' : 'mx.components.byGroup')} hint={t('mx.cov.groupHint')}>
          <Bars rows={bars} onPick={(k) => setGroup(group === k ? '' : k)} picked={group} />
        </Panel>
      </div>
      <Panel
        wide
        actions={
          <div className="mx-tools">
            <label className="mx-select">
              <span>{t(kind === 'viewpoints' ? 'mx.originFilter' : 'mx.layerFilter')}</span>
              <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label={t(kind === 'viewpoints' ? 'mx.originFilter' : 'mx.layerFilter')}>
                <option value="">{t(kind === 'viewpoints' ? 'mx.allOrigins' : 'mx.allLayers')}</option>
                {[...groups.entries()].map(([k, l]) => (
                  <option key={k} value={k}>
                    {gname(k)} ({fmtNumber(l.length)})
                  </option>
                ))}
              </select>
            </label>
            <Seg value={state} onChange={setState} options={[{ key: 'all', label: t('mx.rel.all') }, { key: 'full', label: t('mm.vpFullyCovered') }, { key: 'gaps', label: t('mm.vpGaps') }]} />
            <Search value={q} onChange={setQ} placeholder={t('mx.search')} />
          </div>
        }
      >
        {group ? (
          <p className="mx-filter">
            {t('mx.filteredBy')} <Badge>{gname(group)}</Badge>{' '}
            <button type="button" className="mx-link" onClick={() => setGroup('')}>
              {t('mx.clear')}
            </button>
          </p>
        ) : null}
        <ListTable
          rows={rows}
          search={q}
          empty={t('mx.none')}
          columns={[
            { key: 'n', label: t(kind === 'viewpoints' ? 'mm.viewpoint' : 'mm.tabDefinition'), cell: (x) => <strong>{loc(x.nameEn, x.nameAr)}</strong> },
            { key: 'g', label: t(kind === 'viewpoints' ? 'mm.origin' : 'mm.layer'), cell: (x) => (kind === 'components' ? <Badge layer={x.domain}>{gname(x.domain)}</Badge> : <Badge>{gname(x.origin)}</Badge>) },
            { key: 'c', label: t('mm.vpCoverage'), cell: (x) => <CoverBar pct={x.percent} /> },
            { key: 't', label: t('mm.vpTypes'), cell: (x) => fmtNumber(x.types.length), align: 'end' },
            { key: 'm', label: t('mx.cov.missing'), cell: (x) => (x.typesWithoutObjects ? <Badge tone="warning">{fmtNumber(x.typesWithoutObjects)}</Badge> : <Badge tone="success">0</Badge>), align: 'end' },
            { key: 'o', label: t('mm.objects'), cell: (x) => fmtNumber(x.instanceCount ?? 0), align: 'end' },
          ]}
        />
      </Panel>
    </>
  );
}

function CoverBar({ pct }: { pct: number }) {
  const ready = useReady();
  return (
    <span className="mx-cover" title={`${pct}%`}>
      <span className="mx-cover-track">
        <span className="mx-cover-fill" style={{ width: ready ? `${pct}%` : '0%', background: pct === 100 ? '#2da36a' : pct >= 50 ? '#d4aa54' : '#d6372b' }} />
      </span>
      <b>{pct}%</b>
    </span>
  );
}

function ViewpointsView() {
  return <CoverageView kind="viewpoints" path="/metamodel/viewpoints" />;
}
function ComponentsView() {
  return <CoverageView kind="components" path="/metamodel/definition-model" />;
}

/* ------------------------------------------------------------------ templates */

function TemplatesView({ res }: any) {
  const { t, loc, locale, fmtNumber } = useI18n();
  const [sel, setSel] = useState<string | null>(null);
  const [part, setPart] = useState('types');
  const data = res.data;
  if (res.error) return <ErrorBox error={res.error} onRetry={res.reload} />;
  if (!data) return <Loading />;
  const applied = data.filter((x: any) => x.appliedAt);
  const sum = (l: any[], f: (x: any) => number) => l.reduce((s, x) => s + f(x), 0);
  const fmtDate = (d: string) => new Date(d).toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' });
  const pick = (key: string, p: string) => {
    setSel(key);
    setPart(p);
    setTimeout(() => document.getElementById('mx-tpl-detail')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }), 50);
  };
  const cur = data.find((x: any) => x.key === sel);
  return (
    <>
      <Hero
        kind="templates"
        value={data.length}
        label={t('mm.tabTemplates')}
        lede={t('mx.templates.what')}
        stats={
          <>
            <Stat label={t('mx.tpl.applied')} value={applied.length} tone="success" />
            <Stat label={t('mx.tpl.available')} value={data.length - applied.length} tone="warning" />
            <Stat label={t('mx.tpl.addsTypes')} value={sum(data, (x) => x.objectTypes.length)} />
            <Stat label={t('mx.tpl.addsRels')} value={sum(data, (x) => x.relationshipTypeCount)} />
          </>
        }
      />
      <div className="mx-cards">
        {data.map((x: any, i: number) => {
          const on = !!x.appliedAt;
          return (
            <article key={x.key} className="mx-card" data-applied={on ? '1' : undefined} data-sel={sel === x.key ? '1' : undefined} style={{ animationDelay: `${i * 70}ms` }}>
              <header>
                <span className="mx-card-ico" aria-hidden="true">
                  <Icon name={on ? 'check' : 'clipboard'} />
                </span>
                <div>
                  <h3>{loc(x.nameEn, x.nameAr)}</h3>
                  <Badge tone={on ? 'success' : undefined}>{on ? t('mm.applied', { date: fmtDate(x.appliedAt) }) : t('mx.tpl.notApplied')}</Badge>
                </div>
              </header>
              <p className="mx-card-desc">{loc(x.descriptionEn, x.descriptionAr)}</p>
              <div className="mx-card-stats">
                {[
                  ['types', t('mx.tpl.addsTypes'), x.objectTypes.length],
                  ['rels', t('mx.tpl.addsRels'), x.relationshipTypeCount],
                  ['attrs', t('mx.tpl.addsAttrs'), x.extraAttributeCount],
                ].map(([k, label, n]: any) => (
                  <button key={k} type="button" data-on={sel === x.key && part === k ? '1' : undefined} onClick={() => pick(x.key, k)} aria-label={`${loc(x.nameEn, x.nameAr)}: ${label}`}>
                    <b>{fmtNumber(n)}</b>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <button type="button" className="mx-link" onClick={() => pick(x.key, 'types')}>
                {t('mx.tpl.details')}
              </button>
            </article>
          );
        })}
      </div>
      {cur ? (
        <section id="mx-tpl-detail" className="mx-panel mx-tpl-detail" aria-live="polite">
          <header>
            <div>
              <h2>{loc(cur.nameEn, cur.nameAr)}</h2>
              <p>{t('mx.tpl.detailsLede')}</p>
            </div>
            <div className="mx-tools">
              <Seg
                value={part}
                onChange={setPart}
                options={[
                  { key: 'types', label: `${t('mx.tpl.addsTypes')} (${fmtNumber(cur.objectTypes.length)})` },
                  { key: 'rels', label: `${t('mx.tpl.addsRels')} (${fmtNumber(cur.relationshipTypeCount)})` },
                  { key: 'attrs', label: `${t('mx.tpl.addsAttrs')} (${fmtNumber(cur.extraAttributeCount)})` },
                ]}
              />
              <button type="button" className="mx-link" onClick={() => setSel(null)}>
                {t('mx.tpl.close')}
              </button>
            </div>
          </header>
          {part === 'types' ? (
            <>
              <p className="mx-explain">{t('mx.tpl.explainTypes')}</p>
              <ListTable
                rows={cur.objectTypes}
                search=""
                empty={t('mx.none')}
                columns={[
                  { key: 'n', label: t('mm.tabTypes'), cell: (o) => <strong>{loc(o.nameEn, o.nameAr)}</strong> },
                  { key: 'l', label: t('mm.layer'), cell: (o) => <Badge layer={o.layer}>{t(`layer.${o.layer}`)}</Badge> },
                  { key: 'a', label: t('mm.attributes'), cell: (o) => <span className="mx-attrs">{o.attributes.map((a: any) => <span key={a.key} className="mx-chip">{loc(a.nameEn, a.nameAr)}</span>)}</span> },
                ]}
              />
            </>
          ) : null}
          {part === 'rels' ? (
            <>
              <p className="mx-explain">{t('mx.tpl.explainRels')}</p>
              <ListTable
                rows={cur.relationshipTypes}
                search=""
                empty={t('mx.none')}
                columns={[
                  { key: 'r', label: t('mm.relation'), cell: (r) => <span className="mx-relpill" style={{ background: REL_COLOR[r.relation] }}>{t(`rel.${r.relation}`)}</span> },
                  { key: 's', label: t('mm.source'), cell: (r) => loc(r.sourceEn, r.sourceAr) },
                  { key: 't', label: t('mm.target'), cell: (r) => loc(r.targetEn, r.targetAr) },
                ]}
              />
            </>
          ) : null}
          {part === 'attrs' ? (
            <>
              <p className="mx-explain">{t('mx.tpl.explainAttrs')}</p>
              <ListTable
                rows={cur.extraAttributes.flatMap((x: any) => x.attributes.map((a: any) => ({ key: `${x.typeEn}-${a.key}`, type: loc(x.typeEn, x.typeAr), a })))}
                search=""
                empty={t('mx.none')}
                columns={[
                  { key: 't', label: t('mx.tpl.onType'), cell: (r) => <strong>{r.type}</strong> },
                  { key: 'a', label: t('mx.tpl.attribute'), cell: (r) => loc(r.a.nameEn, r.a.nameAr) },
                  { key: 'k', label: t('mm.attrType'), cell: (r) => <Badge>{r.a.type}</Badge> },
                ]}
              />
            </>
          ) : null}
        </section>
      ) : (
        <p className="mx-foot muted">{t('mx.tpl.pickHint')}</p>
      )}
      <p className="mx-foot">
        <Link href="/metamodel?tab=templates" className="mx-link">
          {t('mx.tpl.applyHere')}
        </Link>
      </p>
    </>
  );
}
