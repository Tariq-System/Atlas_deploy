// @ts-nocheck
'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Badge, Empty, ErrorBox, Field, Icon, Loading, PageHead } from '@/components/ui';
import { YearRange, defaultRange } from '@/components/YearRange';
import { CountUp, Ring, useMoney, useReady } from '@/components/Viz';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

/**
 * Budget and spending as a dashboard: where the money goes, year by year, a map of the units, the ranking down the
 * hierarchy, and the months. Same figures, filters and reports as before; every chart has its table next to it.
 */

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : part > 0 ? 100 : 0);
const toneOf = (p: number): 'ok' | 'warning' | 'danger' => (p >= 100 ? 'danger' : p >= 80 ? 'warning' : 'ok');
const C = { budget: '#3b82f6', committed: '#19a39a', spent: '#d4aa54', free: '#cfd8e6', over: '#d6372b' };

function figs(r: any) {
  return r.hasChildren ? { budget: r.rollupBudget, committed: r.rollupCommitted, spent: r.rollupSpent, remaining: r.rollupRemaining } : { budget: r.budget, committed: r.committed, spent: r.spent, remaining: r.remaining };
}

/* ------------------------------------------------------------------ ranking down the hierarchy */

function StackBar({ f }: { f: { budget: number; committed: number; spent: number } }) {
  const ready = useReady();
  const scale = Math.max(f.budget, f.committed, 1);
  const spent = Math.min(f.spent, f.committed);
  const comm = Math.max(0, f.committed - spent);
  const over = Math.max(0, f.committed - f.budget);
  const w = (n: number) => (ready ? `${(n / scale) * 100}%` : '0%');
  return (
    <span className="bd-stack" role="presentation">
      <span style={{ width: w(spent), background: C.spent }} />
      <span style={{ width: w(comm - (over > 0 ? over : 0)), background: C.committed }} />
      {over > 0 ? <span style={{ width: w(over), background: C.over }} /> : null}
    </span>
  );
}

function RankRows({ nodes, kids, depth, open, flip }: any) {
  const { loc, t } = useI18n();
  const { short, full } = useMoney();
  return nodes.map((r: any) => {
    const f = figs(r);
    const use = pct(f.committed, f.budget);
    const sub = kids.get(r.id) ?? [];
    const isOpen = depth === 0 ? !open.has(r.id) : open.has(r.id);
    return (
      <div key={r.id} className="bd-rank-group">
        <div className="bd-rank" style={{ '--d': depth } as any} data-depth={depth}>
          <span className="bd-rank-name">
            {sub.length ? (
              <button type="button" className="bd-rank-toggle" aria-expanded={isOpen} aria-label={`${isOpen ? t('dept.collapse') : t('dept.expand')}: ${loc(r.nameEn, r.nameAr)}`} onClick={() => flip(r.id)}>
                <Icon name="chevron" />
              </button>
            ) : (
              <span className="bd-rank-dot" aria-hidden="true" />
            )}
            <Link href={`/departments/${r.id}`}>{loc(r.nameEn, r.nameAr)}</Link>
            {r.hasChildren ? <small className="muted">{t('dept.rollupNote', { n: r.branchUnits })}</small> : null}
          </span>
          <StackBar f={f} />
          <span className="bd-rank-num" title={full(f.budget)}>
            {short(f.budget)}
          </span>
          <span className="bd-rank-num" data-neg={f.remaining < 0 ? '1' : undefined} title={full(f.remaining)}>
            {short(f.remaining)}
          </span>
          <span className="bd-rank-use" data-tone={toneOf(use)}>
            {use}%
          </span>
        </div>
        {isOpen && sub.length ? <RankRows nodes={sub} kids={kids} depth={depth + 1} open={open} flip={flip} /> : null}
      </div>
    );
  });
}

/* ------------------------------------------------------------------ the page */

export function BudgetDashboard() {
  const { t, loc, locale, fmtNumber } = useI18n();
  const { short, full } = useMoney();
  const now = new Date().getFullYear();
  const [range, setRange] = useState(defaultRange());
  const [year, setYear] = useState(String(now));
  const [dept, setDept] = useState('');
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());
  const [pickedYear, setPickedYear] = useState<number | null>(null);
  const [pickedMonth, setPickedMonth] = useState<number | null>(null);
  const period = useFetch(`/budget/period?from=${range.from}&to=${range.to}`);
  const detailYear = Number(year) >= range.from && Number(year) <= range.to ? year : String(range.from);
  const overview = useFetch(`/budget/overview?year=${detailYear}`);
  const timeline = useFetch(`/budget/timeline?year=${detailYear}${dept ? `&department=${dept}` : ''}`);
  const q = `from=${range.from}&to=${range.to}`;
  const totals = overview.data?.totals;
  const periodTotals = period.data?.totals;
  const yearsInRange = Array.from({ length: range.to - range.from + 1 }, (_, i) => range.from + i);
  const monthName = (m: number, style = 'long') => new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { month: style as any }).format(new Date(2000, m - 1, 1));

  // the units as a tree (the corporation on top, when there is one)
  const { roots, kids } = useMemo(() => {
    const rows = overview.data?.rows ?? [];
    const ids = new Set(rows.map((r: any) => r.id));
    const kids = new Map<string, any[]>();
    const roots: any[] = [];
    for (const r of rows) {
      if (r.parentId && ids.has(r.parentId)) (kids.get(r.parentId) ?? kids.set(r.parentId, []).get(r.parentId)).push(r);
      else roots.push(r);
    }
    const sortBy = (l: any[]) => l.sort((a, b) => figs(b).budget - figs(a).budget);
    for (const l of kids.values()) sortBy(l);
    sortBy(roots);
    return { roots, kids };
  }, [overview.data]);

  const flip = (id: string) =>
    setOpenRows((cur) => {
      const n = new Set(cur);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  // the money flow of the year
  const flow = useMemo(() => {
    if (!totals) return null;
    const spent = Math.min(totals.spent, totals.committed);
    const commOnly = Math.max(0, totals.committed - spent);
    const free = Math.max(0, totals.budget - totals.committed);
    const over = Math.max(0, totals.committed - totals.budget);
    const scale = Math.max(totals.budget, totals.committed, 1);
    return { spent, commOnly, free, over, scale };
  }, [totals]);
  const use = totals ? pct(totals.committed, totals.budget) : 0;

  const yearsMax = Math.max(1, ...(period.data?.years ?? []).map((y: any) => Math.max(y.budget, y.committed, y.spent)));
  const yInfo = (period.data?.years ?? []).find((y: any) => y.year === (pickedYear ?? Number(detailYear)));
  const months = timeline.data?.months ?? [];
  const maxMonth = Math.max(1, ...months.map((m: any) => m.spent));
  const maxCum = Math.max(1, ...months.map((m: any) => m.cumulative));
  const ready = useReady();
  const mInfo = months.find((m: any) => m.month === pickedMonth);
  const linePath = months.map((m: any, i: number) => `${i === 0 ? 'M' : 'L'}${(i + 0.5) * (100 / 12)},${100 - (m.cumulative / maxCum) * 92}`).join(' ');

  return (
    <div className="bd">
      <PageHead
        eyebrow={t('nav.sec.departments')}
        title={t('budget.title')}
        lede={t('budget.lede')}
        actions={
          <>
            <a className="bunyan-btn" href={`/api/proxy/budget/report?type=budget&${q}`}>
              <Icon name="download" /> {t('budget.reportBudget')}
            </a>
            <a className="bunyan-btn" href={`/api/proxy/budget/report?type=projects&${q}`}>
              <Icon name="download" /> {t('budget.reportProjects')}
            </a>
            <button type="button" className="bunyan-btn" onClick={() => window.print()}>
              {t('budget.print')}
            </button>
          </>
        }
      />
      <div className="bd-controls">
        <YearRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
        <Field label={t('budget.viewYear')}>
          {(id) => (
            <select id={id} className="field" value={detailYear} onChange={(e) => setYear(e.target.value)}>
              {yearsInRange.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <ErrorBox error={period.error} onRetry={period.reload} />
      <ErrorBox error={overview.error} onRetry={overview.reload} />
      {(period.loading && !period.data) || (overview.loading && !overview.data) ? <Loading /> : null}

      {/* hero: the year in one look */}
      {totals && flow ? (
        <section className="bd-hero" aria-label={t('budget.fiscalYear', { year: detailYear })}>
          <div className="bd-hero-top">
            <div>
              <p className="bd-hero-eyebrow">{t('budget.fiscalYear', { year: detailYear })}</p>
              <p className="bd-hero-num" title={full(totals.remaining)} data-neg={totals.remaining < 0 ? '1' : undefined}>
                <CountUp value={totals.remaining} format={short} />
              </p>
              <p className="bd-hero-sub">{t('dept.remaining')} · {t('budget.remainingHint')}</p>
            </div>
            <Ring pct={use} size={118} stroke={12} color={use >= 100 ? '#ff7a6e' : use >= 80 ? '#f2b24a' : '#5fe0d3'} sub={t('budget.utilization')} />
          </div>
          <div className="bd-tiles">
            {[
              ['budget', t('dept.budget'), totals.budget, t('budget.cardsFor', { year: detailYear })],
              ['committed', t('budget.committed'), totals.committed, t('budget.committedHint')],
              ['spent', t('budget.spent'), totals.spent, t('budget.spentHint')],
              ['projects', t('budget.projects'), totals.projects ?? 0, null],
            ].map(([k, label, v, hint]: any) => (
              <div key={k} className="bd-t" data-k={k} title={k === 'projects' ? undefined : full(v)}>
                <span>{label}</span>
                <b>{k === 'projects' ? <CountUp value={v} /> : <CountUp value={v} format={short} />}</b>
                {hint ? <small>{hint}</small> : null}
              </div>
            ))}
          </div>
          <div className="bd-flow">
            <p>{t('bd.flowTitle')}</p>
            <div className="bd-flow-bar" role="img" aria-label={t('bd.flowTitle')}>
              {[
                [flow.spent, C.spent, t('budget.spent')],
                [flow.commOnly, C.committed, t('bd.flow.committed')],
                [flow.over, C.over, t('bd.flow.over')],
                [flow.free, C.free, t('bd.flow.free')],
              ].map(([n, c, l]: any, i) => (
                <span key={i} title={`${l}: ${full(n)}`} style={{ width: ready ? `${(n / flow.scale) * 100}%` : '0%', background: c, transitionDelay: `${i * 120}ms` }} />
              ))}
            </div>
            <ul className="bd-flow-key">
              {[
                [flow.spent, C.spent, t('budget.spent')],
                [flow.commOnly, C.committed, t('bd.flow.committed')],
                [flow.over, C.over, t('bd.flow.over')],
                [flow.free, C.free, t('bd.flow.free')],
              ]
                .filter(([n]: any) => n > 0)
                .map(([n, c, l]: any, i) => (
                  <li key={i}>
                    <i style={{ background: c }} />
                    {l} <b>{short(n)}</b>
                  </li>
                ))}
            </ul>
          </div>
        </section>
      ) : null}
      <details className="bd-how">
        <summary>{t('budget.howTitle')}</summary>
        <p>{t('budget.howCalculated')}</p>
      </details>

      {/* year by year */}
      {period.data ? (
        <section className="bd-panel">
          <header>
            <div>
              <h2>{t('budget.perYear')}</h2>
              <p>{t('bd.yearsHint')}</p>
            </div>
            <ul className="bd-legend">
              <li><i style={{ background: C.budget }} />{t('dept.budget')}</li>
              <li><i style={{ background: C.committed }} />{t('budget.committed')}</li>
              <li><i style={{ background: C.spent }} />{t('budget.spent')}</li>
            </ul>
          </header>
          <div className="bd-years" role="list">
            {period.data.years.map((y: any, i: number) => {
              const u = pct(y.committed, y.budget);
              const on = y.year === Number(detailYear);
              return (
                <button
                  key={y.year}
                  type="button"
                  role="listitem"
                  className="bd-year"
                  data-on={on ? '1' : undefined}
                  onMouseEnter={() => setPickedYear(y.year)}
                  onMouseLeave={() => setPickedYear(null)}
                  onFocus={() => setPickedYear(y.year)}
                  onBlur={() => setPickedYear(null)}
                  onClick={() => setYear(String(y.year))}
                  aria-label={`${y.year}: ${t('dept.budget')} ${full(y.budget)}, ${t('budget.committed')} ${full(y.committed)}, ${t('budget.spent')} ${full(y.spent)}`}
                >
                  <span className="bd-year-bars">
                    {[['budget', y.budget], ['committed', y.committed], ['spent', y.spent]].map(([k, v]: any, j) => (
                      <span key={k} style={{ height: ready ? `${(v / yearsMax) * 100}%` : '0%', background: C[k], transitionDelay: `${i * 40 + j * 60}ms` }} />
                    ))}
                  </span>
                  <b>{y.year}</b>
                  <em data-tone={toneOf(u)}>{u}%</em>
                  {y.year === now ? <i className="bd-now">{t('budget.current')}</i> : null}
                </button>
              );
            })}
          </div>
          {yInfo ? (
            <div className="bd-yinfo" aria-live="polite">
              <strong>{yInfo.year}</strong>
              <span>{t('dept.budget')}: {full(yInfo.budget)}</span>
              <span>{t('budget.committed')}: {full(yInfo.committed)}</span>
              <span>{t('budget.spent')}: {full(yInfo.spent)}</span>
              <span data-neg={yInfo.remaining < 0 ? '1' : undefined}>{t('dept.remaining')}: {full(yInfo.remaining)}</span>
              <span>{t('budget.projects')}: {fmtNumber(yInfo.projects)}</span>
            </div>
          ) : null}
          {periodTotals ? (
            <p className="bd-period">
              {t('budget.periodRow', { from: range.from, to: range.to })}: {t('dept.budget')} <b>{short(periodTotals.budget)}</b> · {t('budget.committed')} <b>{short(periodTotals.committed)}</b> · {t('budget.spent')} <b>{short(periodTotals.spent)}</b> · {t('dept.remaining')} <b>{short(periodTotals.remaining)}</b>
            </p>
          ) : null}
          <details className="bd-table">
            <summary>{t('bd.showTable')}</summary>
            <div className="table-scroll">
              <table className="data-table">
                <caption className="sr-only">{t('budget.perYear')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('budget.year')}</th>
                    <th scope="col">{t('dept.budget')}</th>
                    <th scope="col">{t('budget.committed')}</th>
                    <th scope="col">{t('budget.spent')}</th>
                    <th scope="col">{t('dept.remaining')}</th>
                    <th scope="col">{t('budget.projects')}</th>
                    <th scope="col">{t('budget.utilization')}</th>
                  </tr>
                </thead>
                <tbody>
                  {period.data.years.map((y: any) => (
                    <tr key={y.year}>
                      <th scope="row">
                        {y.year} {y.year === now ? <Badge tone="accent">{t('budget.current')}</Badge> : null}
                      </th>
                      <td>{fmtNumber(y.budget)}</td>
                      <td>{fmtNumber(y.committed)}</td>
                      <td>{fmtNumber(y.spent)}</td>
                      <td>{y.remaining < 0 ? <Badge tone="danger">{fmtNumber(y.remaining)}</Badge> : fmtNumber(y.remaining)}</td>
                      <td>{fmtNumber(y.projects)}</td>
                      <td>{pct(y.committed, y.budget)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      ) : null}

      {/* by unit */}
      {overview.data ? (
        overview.data.rows.length === 0 ? (
          <Empty>{t('dept.empty')}</Empty>
        ) : (
          <>
            <section className="bd-panel">
              <header>
                <div>
                  <h2>{t('budget.perDepartment', { year: detailYear })}</h2>
                  <p>{t('bd.rankHint')}</p>
                </div>
                <ul className="bd-legend">
                  <li><i style={{ background: C.spent }} />{t('budget.spent')}</li>
                  <li><i style={{ background: C.committed }} />{t('bd.flow.committed')}</li>
                  <li><i style={{ background: C.over }} />{t('bd.flow.over')}</li>
                </ul>
              </header>
              <div className="bd-rank bd-rank-head" aria-hidden="true">
                <span>{t('dept.name')}</span>
                <span />
                <span>{t('dept.budget')}</span>
                <span>{t('dept.remaining')}</span>
                <span>{t('budget.utilization')}</span>
              </div>
              <RankRows nodes={roots.length === 1 ? [roots[0]] : roots} kids={kids} depth={0} open={openRows} flip={flip} />
            </section>
          </>
        )
      ) : null}

      {/* by month */}
      <section className="bd-panel">
        <header>
          <div>
            <h2>{t('budget.timeline')}</h2>
            <p>{t('bd.monthsHint')}</p>
          </div>
          <div className="bd-controls bd-controls-tight">
            <Field label={t('req.department')}>
              {(id) => (
                <select id={id} className="field" value={dept} onChange={(e) => setDept(e.target.value)}>
                  <option value="">{t('budget.totals')}</option>
                  {(period.data?.departments ?? []).map((r: any) => (
                    <option key={r.id} value={r.id}>
                      {loc(r.nameEn, r.nameAr)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
        </header>
        <ErrorBox error={timeline.error} onRetry={timeline.reload} />
        {timeline.data && timeline.data.spent === 0 ? <Empty>{t('budget.empty')}</Empty> : null}
        {timeline.data && timeline.data.spent > 0 ? (
          <>
            <div className="bd-months">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="bd-months-line" aria-hidden="true">
                <path d={linePath} />
              </svg>
              {months.map((m: any, i: number) => (
                <button
                  key={m.month}
                  type="button"
                  className="bd-month"
                  data-on={pickedMonth === m.month ? '1' : undefined}
                  onMouseEnter={() => setPickedMonth(m.month)}
                  onMouseLeave={() => setPickedMonth(null)}
                  onFocus={() => setPickedMonth(m.month)}
                  onBlur={() => setPickedMonth(null)}
                  aria-label={`${monthName(m.month)}: ${full(m.spent)}`}
                >
                  <span className="bd-month-col">
                    <span style={{ height: ready ? `${(m.spent / maxMonth) * 100}%` : '0%', transitionDelay: `${i * 50}ms` }} />
                  </span>
                  <small>{monthName(m.month, 'short')}</small>
                </button>
              ))}
            </div>
            <div className="bd-yinfo" aria-live="polite">
              {mInfo ? (
                <>
                  <strong>{monthName(mInfo.month)}</strong>
                  <span>{t('budget.payments')}: {fmtNumber(mInfo.payments)}</span>
                  <span>{t('budget.spent')}: {full(mInfo.spent)}</span>
                  <span>{t('budget.cumulative')}: {full(mInfo.cumulative)}</span>
                </>
              ) : (
                <span className="muted">
                  {t('budget.spent')}: <b>{short(timeline.data.spent)}</b> · {t('bd.monthsKey')}
                </span>
              )}
            </div>
            <details className="bd-table">
              <summary>{t('bd.showTable')}</summary>
              <div className="table-scroll">
                <table className="data-table">
                  <caption className="sr-only">{t('budget.timeline')}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('budget.month')}</th>
                      <th scope="col">{t('budget.payments')}</th>
                      <th scope="col">{t('budget.spent')}</th>
                      <th scope="col">{t('budget.cumulative')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {months.map((m: any) => (
                      <tr key={m.month}>
                        <td>{monthName(m.month)}</td>
                        <td>{m.payments ? fmtNumber(m.payments) : <span className="muted">—</span>}</td>
                        <td>{m.spent ? fmtNumber(m.spent) : <span className="muted">—</span>}</td>
                        <td>{fmtNumber(m.cumulative)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        ) : null}
      </section>
    </div>
  );
}
