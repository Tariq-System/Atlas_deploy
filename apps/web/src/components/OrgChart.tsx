// @ts-nocheck
'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button, Icon } from '@/components/ui';
import { Person } from '@/components/common';
import { Avatar, CountUp, Ring, useMoney, useReady } from '@/components/Viz';
import { useI18n } from '@/i18n';

/**
 * The organization as a chart: the corporation on top, its departments in rows under it, and the sub-departments hanging
 * under the department they belong to. Every detail of the old table is still here: manager, primary and secondary advisor,
 * annual budget, remaining, profile, open consultations, and the edit button.
 */

const KIND_ICON: Record<string, string> = {
  organization: 'building',
  deputy: 'shield',
  assistant_deputy: 'shield',
  supervisor: 'user',
  general_department: 'building',
  department: 'layers',
  office: 'clipboard',
  center: 'globe',
  committee: 'users',
  institute: 'book',
  unit: 'layout',
};
const KIND_COLOR: Record<string, string> = {
  organization: '#0a1b33',
  deputy: '#1e4a9a',
  assistant_deputy: '#1e4a9a',
  supervisor: '#3b82f6',
  general_department: '#1e4a9a',
  department: '#19a39a',
  office: '#8a6ee8',
  center: '#c27a00',
  committee: '#a05fb5',
  institute: '#2da36a',
  unit: '#7d8da6',
};
const colorOf = (k: string) => KIND_COLOR[k] ?? '#7d8da6';
const iconOf = (k: string) => KIND_ICON[k] ?? 'layout';

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : part > 0 ? 100 : 0);
const toneOf = (p: number) => (p >= 100 ? 'danger' : p >= 80 ? 'warning' : 'ok');

/** The figures a unit shows: a unit with units below it shows the total of its whole branch. */
function money(d: any) {
  return d.hasChildren
    ? { budget: d.rollupBudget, committed: d.rollupCommitted, spent: d.rollupSpent, remaining: d.rollupRemaining }
    : { budget: d.budget, committed: d.committed, spent: d.spent, remaining: d.remaining };
}

function UseBar({ value, tone, delay = 0 }: { value: number; tone: string; delay?: number }) {
  const ready = useReady();
  return (
    <span className="oc-use" data-tone={tone} role="presentation">
      <span style={{ width: ready ? `${Math.min(100, value)}%` : '0%', transitionDelay: `${delay}ms` }} />
    </span>
  );
}

function Figures({ d, compact }: { d: any; compact?: boolean }) {
  const { t } = useI18n();
  const { short, full } = useMoney();
  const m = money(d);
  const use = pct(m.committed, m.budget);
  const tone = toneOf(use);
  return (
    <div className="oc-money" data-compact={compact ? '1' : undefined}>
      <div className="oc-fig" title={full(m.budget)}>
        <span>{t('dept.budget')}</span>
        <b>{short(m.budget)}</b>
      </div>
      <div className="oc-fig" data-neg={m.remaining < 0 ? '1' : undefined} title={full(m.remaining)}>
        <span>{t('dept.remaining')}</span>
        <b>{short(m.remaining)}</b>
      </div>
      <div className="oc-fig-use">
        <UseBar value={use} tone={tone} />
        <em data-tone={tone}>{use}%</em>
      </div>
    </div>
  );
}

function People({ d, withAdvisors = true }: { d: any; withAdvisors?: boolean }) {
  const { t } = useI18n();
  const rows = [
    { k: 'm', label: t('dept.manager'), name: d.managerName },
    ...(withAdvisors ? [{ k: 'a', label: t('dept.advisor'), name: d.advisorName }, { k: 's', label: t('dept.secondaryAdvisor'), name: d.secondaryAdvisorName }] : []),
  ];
  return (
    <ul className="oc-people">
      {rows.map((r) => (
        <li key={r.k} data-empty={r.name ? undefined : '1'}>
          <Avatar name={r.name} size={26} />
          <span className="oc-people-t">
            <small>{r.label}</small>
            <Person name={r.name} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Foot({ d, manage, onEdit }: { d: any; manage: boolean; onEdit: (d: any) => void }) {
  const { t } = useI18n();
  return (
    <footer className="oc-foot">
      {d.hasProfile ? <Badge tone="success">{t('dept.profileReady')}</Badge> : <Badge>{t('dept.profileMissing')}</Badge>}
      {d.openConsults > 0 ? (
        <Badge tone="accent">
          {t('dept.openConsults')}: {d.openConsults}
        </Badge>
      ) : null}
      <span className="oc-foot-actions">
        <Link href={`/departments/${d.id}`} className="oc-open">
          {t('org.open')}
          <Icon name="chevron" />
        </Link>
        {manage ? (
          <Button size="sm" onClick={() => onEdit(d)}>
            <Icon name="edit" /> {t('common.edit')}
          </Button>
        ) : null}
      </span>
    </footer>
  );
}

/** One unit: a row at the top level, a card when it hangs under another. Clicking it shows what is under it. */
function Unit({ d, kids, ctx, depth, index }: any) {
  const { loc, t, fmtNumber } = useI18n();
  const sub = kids.get(d.id) ?? [];
  const hit = ctx.hits ? ctx.hits.has(d.id) : false;
  const open = ctx.open.has(d.id) || ctx.forceOpen.has(d.id);
  const top = depth === 0;
  const m = money(d);
  const use = pct(m.committed, m.budget);
  const { short, full } = useMoney();
  const showBody = top ? open : true;
  const count = d.branchUnits ?? sub.length;
  const Head: any = top || sub.length ? 'button' : 'div';
  return (
    <li className="oc-u" data-depth={depth} data-open={open ? '1' : undefined} data-hit={hit ? '1' : undefined} style={{ '--c': colorOf(d.unitKind), animationDelay: `${Math.min(index, 14) * 45}ms` } as any}>
      <Head
        className="oc-u-head"
        {...(top || sub.length ? { type: 'button', 'aria-expanded': open, onClick: () => ctx.flip(d.id) } : {})}
      >
        <span className="oc-u-ico" aria-hidden="true">
          <Icon name={iconOf(d.unitKind)} />
        </span>
        <span className="oc-u-title">
          <b>{loc(d.nameEn, d.nameAr)}</b>
          <small>{t(`org.kind.${d.unitKind || 'unit'}`)}</small>
        </span>
        {top ? (
          <span className="oc-u-mgr">
            <Avatar name={d.managerName} size={30} />
            <span>
              <small>{t('dept.manager')}</small>
              <Person name={d.managerName} />
            </span>
          </span>
        ) : null}
        {top ? (
          <span className="oc-u-mini" title={`${t('dept.budget')}: ${full(m.budget)}`}>
            <b>{short(m.budget)}</b>
            <UseBar value={use} tone={toneOf(use)} />
          </span>
        ) : null}
        {d.openConsults > 0 ? <Badge tone="accent">{d.openConsults}</Badge> : null}
        {sub.length ? (
          <span className="oc-count" title={`${t('org.subs')}: ${count}`}>
            <b>{fmtNumber(count)}</b>
            <small>{t('org.subsShort')}</small>
          </span>
        ) : null}
        {top || sub.length ? (
          <span className="oc-chev" aria-hidden="true">
            <Icon name="chevron" />
          </span>
        ) : null}
      </Head>
      {showBody ? (
        <div className="oc-u-body">
          <div className="oc-u-detail">
            <People d={d} />
            <Figures d={d} />
          </div>
          <Foot d={d} manage={ctx.manage} onEdit={ctx.onEdit} />
        </div>
      ) : null}
      {open && sub.length ? (
        <div className="oc-u-subs">
          <p className="oc-u-subs-t">
            {t('org.subs')} <b>{fmtNumber(count)}</b>
          </p>
          <ul className="oc-u-grid">
            {sub.map((k: any, i: number) => (
              <Unit key={k.id} d={k} kids={kids} ctx={ctx} depth={depth + 1} index={i} />
            ))}
          </ul>
        </div>
      ) : null}
    </li>
  );
}

export function OrgChart({ rows, manage, onEdit }: { rows: any[]; manage: boolean; onEdit: (d: any) => void }) {
  const { t, loc, fmtNumber } = useI18n();
  const { short, full } = useMoney();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());

  const { roots, kids } = useMemo(() => {
    const ids = new Set(rows.map((r) => r.id));
    const kids = new Map<string, any[]>();
    const roots: any[] = [];
    for (const r of rows) {
      if (r.parentId && ids.has(r.parentId)) (kids.get(r.parentId) ?? kids.set(r.parentId, []).get(r.parentId)).push(r);
      else roots.push(r);
    }
    return { roots, kids };
  }, [rows]);

  // search: a unit matches by its own name, manager or advisor, or by a unit below it; the way to a match opens by itself
  const { hits, forceOpen, visible } = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return { hits: null, forceOpen: new Set<string>(), visible: null };
    const hits = new Set<string>();
    const forceOpen = new Set<string>();
    const visible = new Set<string>();
    const walk = (d: any): boolean => {
      const own = `${d.nameEn} ${d.nameAr} ${d.managerName ?? ''} ${d.advisorName ?? ''}`.toLowerCase().includes(needle);
      let below = false;
      for (const k of kids.get(d.id) ?? []) if (walk(k)) below = true;
      if (own) hits.add(d.id);
      if (below) forceOpen.add(d.id);
      if (own || below) visible.add(d.id);
      return own || below;
    };
    for (const r of roots) walk(r);
    return { hits, forceOpen, visible };
  }, [q, roots, kids]);

  // with a search, units that do not match are left out of the lists
  const pruned = useMemo(() => {
    if (!visible) return kids;
    const m = new Map<string, any[]>();
    for (const [k, l] of kids) m.set(k, l.filter((x) => visible.has(x.id)));
    return m;
  }, [kids, visible]);

  const ctx = {
    manage,
    onEdit,
    hits,
    forceOpen,
    open,
    flip: (id: string) =>
      setOpen((cur) => {
        const n = new Set(cur);
        n.has(id) ? n.delete(id) : n.add(id);
        return n;
      }),
  };
  const withKids = rows.filter((r) => (kids.get(r.id) ?? []).length || !r.parentId || true);

  // one top unit is the head of the page; its units follow, one under the other
  const top = roots.length === 1 ? roots[0] : null;
  let list = top ? pruned.get(top.id) ?? [] : roots;
  if (visible && !top) list = list.filter((d) => visible.has(d.id));

  if (!rows.length) return null;
  const tm = top ? money(top) : null;
  const useTop = tm ? pct(tm.committed, tm.budget) : 0;
  const general = rows.filter((r) => r.unitKind === 'general_department').length;

  return (
    <div className="oc">
      <div className="oc-bar">
        <label className="oc-search">
          <Icon name="search" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('org.search')} aria-label={t('org.search')} />
        </label>
        <span className="oc-bar-actions">
          <Button onClick={() => setOpen(new Set(withKids.map((r) => r.id)))}>{t('dept.expandAll')}</Button>
          <Button onClick={() => setOpen(new Set())}>{t('dept.collapseAll')}</Button>
        </span>
      </div>

      {top ? (
        <section className="oc-root" aria-label={loc(top.nameEn, top.nameAr)}>
          <div className="oc-root-main">
            <span className="oc-root-ico" aria-hidden="true">
              <Icon name="building" />
            </span>
            <div>
              <p className="oc-root-kind">{t('org.kind.organization')}</p>
              <h2>
                <Link href={`/departments/${top.id}`}>{loc(top.nameEn, top.nameAr)}</Link>
              </h2>
              <p className="oc-root-sub">
                {t('org.units', { n: fmtNumber((top.branchUnits ?? rows.length - 1) + 1) })} · {t('org.general', { n: fmtNumber(general) })}
              </p>
            </div>
            {manage ? (
              <Button size="sm" onClick={() => onEdit(top)}>
                <Icon name="edit" /> {t('common.edit')}
              </Button>
            ) : null}
          </div>
          <div className="oc-root-stats">
            <div title={full(tm.budget)}>
              <span>{t('dept.budget')}</span>
              <b>
                <CountUp value={tm.budget} format={short} />
              </b>
            </div>
            <div title={full(tm.committed)}>
              <span>{t('budget.committed')}</span>
              <b>
                <CountUp value={tm.committed} format={short} />
              </b>
            </div>
            <div title={full(tm.spent)}>
              <span>{t('budget.spent')}</span>
              <b>
                <CountUp value={tm.spent} format={short} />
              </b>
            </div>
            <div title={full(tm.remaining)} data-tone="gold">
              <span>{t('dept.remaining')}</span>
              <b>
                <CountUp value={tm.remaining} format={short} />
              </b>
            </div>
            <Ring pct={useTop} size={84} stroke={9} color={useTop >= 100 ? '#ff7a6e' : useTop >= 80 ? '#f2b24a' : '#5fe0d3'} sub={t('budget.utilization')} />
          </div>
        </section>
      ) : null}

      {list.length === 0 ? <p className="oc-none">{t('org.noMatch')}</p> : null}
      <ul className="oc-list" data-top={top ? '1' : undefined}>
        {list.map((d, i) => (
          <Unit key={d.id} d={d} kids={pruned} ctx={ctx} depth={0} index={i} />
        ))}
      </ul>
    </div>
  );
}
