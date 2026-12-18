// @ts-nocheck
'use client';
import { sensitivity } from '@bunyan/metamodel';
import { Badge, Button, Empty, Icon } from './ui';
import { useI18n } from '@/i18n';

const SCALE = [1, 2, 3, 4, 5];
const roundWeight = (x) => Math.round(x * 1000) / 1000;

/**
 * The weighted comparison of a decision: criteria with weights as percentages (which must add up to 100%), a score from 1 to 5 for
 * every option on every criterion, and the result worked out live: the total of each option, the one in front, and whether the
 * ranking holds when a weight moves by 20 per cent. The weights are kept as fractions of 1, as the server checks them.
 */
export function WeightedComparison({ editing, criteria, options, onChange }) {
  const { t, fmtNumber } = useI18n();
  const filled = options.map((o) => ({ ...o, scores: criteria.map((_, c) => Number(o.scores?.[c] ?? 3)) }));
  const sum = criteria.reduce((a, c) => a + Number(c.weight || 0), 0);
  const sumPct = Math.round(sum * 100);
  const ok = Math.abs(sum - 1) <= 0.001;
  const usable = criteria.length > 0 && options.length >= 2 && criteria.every((c) => Number(c.weight) > 0);
  const res = usable ? sensitivity(criteria.map((c) => ({ name: c.name, weight: Number(c.weight) })), filled) : null;
  const optName = (o, i) => o.name?.trim() || t('dec.cmp.unnamed', { n: fmtNumber(i + 1) });

  if (!editing && (!criteria.length || !options.length)) return <Empty>{t('dec.compare.none')}</Empty>;

  const setCriteria = (next, nextOptions) => onChange(next, nextOptions ?? options);
  const setWeight = (k, pct) => setCriteria(criteria.map((c, j) => (j === k ? { ...c, weight: roundWeight(Math.min(100, Math.max(0, Number(pct) || 0)) / 100) } : c)));
  const setName = (k, name) => setCriteria(criteria.map((c, j) => (j === k ? { ...c, name } : c)));
  const add = () => setCriteria([...criteria, { name: '', weight: 0 }], options.map((o) => ({ ...o, scores: [...criteria.map((_, c) => Number(o.scores?.[c] ?? 3)), 3] })));
  const remove = (k) => setCriteria(criteria.filter((_, j) => j !== k), options.map((o) => ({ ...o, scores: criteria.map((_, c) => Number(o.scores?.[c] ?? 3)).filter((_, j) => j !== k) })));
  const even = () => {
    // whole percentages that add up to exactly 100
    const n = criteria.length;
    const base = Math.floor(100 / n);
    const extra = 100 - base * n;
    setCriteria(criteria.map((c, j) => ({ ...c, weight: (base + (j < extra ? 1 : 0)) / 100 })));
  };
  const normalize = () => {
    const total = criteria.reduce((a, c) => a + Number(c.weight || 0), 0);
    if (!total) return even();
    const raw = criteria.map((c) => (100 * Number(c.weight || 0)) / total);
    const floors = raw.map(Math.floor);
    let left = 100 - floors.reduce((a, b) => a + b, 0);
    raw
      .map((v, j) => ({ j, frac: v - Math.floor(v) }))
      .sort((a, b) => b.frac - a.frac)
      .forEach(({ j }) => {
        if (left > 0) {
          floors[j] += 1;
          left -= 1;
        }
      });
    setCriteria(criteria.map((c, j) => ({ ...c, weight: floors[j] / 100 })));
  };
  const setScore = (i, k, v) => onChange(criteria, options.map((o, j) => (j === i ? { ...o, scores: criteria.map((_, c) => (c === k ? v : Number(o.scores?.[c] ?? 3))) } : o)));

  const best = res ? res.winner : -1;
  const second = res ? [...res.totals].sort((a, b) => b.total - a.total)[1] : null;

  return (
    <div className="wcmp">
      <details className="wcmp-how">
        <summary>{t('dec.cmp.howTitle')}</summary>
        <p>{t('dec.cmp.how')}</p>
        <p className="small">{t('dec.cmp.scale')}</p>
      </details>

      <section className="wcmp-block" aria-label={t('dec.s.comparison')}>
        <div className="wcmp-head">
          <h3>{t('dec.cmp.criteria')}</h3>
          <div className="wcmp-sum" data-ok={ok ? 'true' : 'false'} role="status">
            <div className="wcmp-bar" aria-hidden="true">
              <span style={{ width: `${Math.min(100, sumPct)}%` }} />
              <i style={{ insetInlineStart: '100%' }} />
            </div>
            <strong>{ok ? t('dec.cmp.sumOk') : t('dec.cmp.sumOff', { n: fmtNumber(sumPct) })}</strong>
          </div>
        </div>

        {criteria.length ? (
          <ul className="wcmp-crit">
            {criteria.map((c, k) => (
              <li key={k}>
                {editing ? (
                  <>
                    <input className="field" aria-label={t('dec.crit.name')} placeholder={t('dec.crit.name')} value={c.name} maxLength={120} onChange={(e) => setName(k, e.target.value)} />
                    <label className="wcmp-weight">
                      <input className="field" type="number" min="0" max="100" step="5" inputMode="numeric" aria-label={t('dec.cmp.weightPct')} value={Math.round(Number(c.weight || 0) * 100)} onChange={(e) => setWeight(k, e.target.value)} />
                      <span>%</span>
                    </label>
                    <Button size="sm" onClick={() => remove(k)} aria-label={t('dec.crit.remove')}>
                      <Icon name="trash" />
                    </Button>
                  </>
                ) : (
                  <>
                    <strong>{c.name}</strong>
                    <span className="wcmp-pct">{fmtNumber(Math.round(Number(c.weight || 0) * 100))}%</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="small">{t('dec.cmp.noCriteria')}</p>
        )}

        {editing ? (
          <div className="wcmp-tools">
            {criteria.length < 8 ? (
              <Button onClick={add}>
                <Icon name="plus" /> {t('dec.crit.add')}
              </Button>
            ) : null}
            {criteria.length > 1 ? <Button onClick={even}>{t('dec.cmp.even')}</Button> : null}
            {criteria.length > 0 && !ok ? <Button variant="primary" onClick={normalize}>{t('dec.cmp.normalize')}</Button> : null}
          </div>
        ) : null}
      </section>

      {criteria.length && options.length ? (
        <section className="wcmp-block" aria-label={t('dec.cmp.scores')}>
          <h3>{t('dec.cmp.scores')}</h3>
          <div className="table-scroll">
            <table className="wcmp-table">
              <caption className="sr-only">{t('dec.score.hint')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('dec.s.options')}</th>
                  {criteria.map((c, k) => (
                    <th key={k} scope="col">
                      <span>{c.name || fmtNumber(k + 1)}</span>
                      <small>{fmtNumber(Math.round(Number(c.weight || 0) * 100))}%</small>
                    </th>
                  ))}
                  <th scope="col">{t('dec.cmp.total')}</th>
                </tr>
              </thead>
              <tbody>
                {filled.map((o, i) => {
                  const total = res ? res.totals[i]?.total : null;
                  return (
                    <tr key={i} data-best={best === i ? 'true' : undefined}>
                      <th scope="row">
                        {optName(options[i], i)} {best === i ? <Badge tone="success">{t('dec.winner')}</Badge> : null}
                      </th>
                      {criteria.map((c, k) => (
                        <td key={k}>
                          {editing ? (
                            <div className="wcmp-scale" role="radiogroup" aria-label={t('dec.cmp.score', { opt: optName(options[i], i), crit: c.name || fmtNumber(k + 1) })}>
                              {SCALE.map((n) => (
                                <button key={n} type="button" role="radio" aria-checked={o.scores[k] === n} data-v={n} data-on={o.scores[k] === n ? 'true' : undefined} title={t(`dec.cmp.s${n}`)} onClick={() => setScore(i, k, n)}>
                                  {fmtNumber(n)}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="wcmp-cell" data-v={o.scores[k]} title={t(`dec.cmp.s${o.scores[k]}`)}>
                              {fmtNumber(o.scores[k])}
                            </span>
                          )}
                        </td>
                      ))}
                      <td>
                        {total !== null && total !== undefined ? (
                          <div className="wcmp-total">
                            <strong>{fmtNumber(Math.round(total * 100) / 100)}</strong>
                            <div className="wcmp-meter" aria-hidden="true">
                              <span style={{ width: `${Math.max(4, Math.round((total / 5) * 100))}%` }} data-best={best === i ? 'true' : undefined} />
                            </div>
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="wcmp-legend" aria-label={t('dec.cmp.scaleTitle')}>
            {SCALE.map((n) => (
              <li key={n} data-v={n}>
                <b>{fmtNumber(n)}</b> {t(`dec.cmp.s${n}`)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="wcmp-verdict" data-state={res ? (res.stable ? 'stable' : 'weak') : 'none'} aria-live="polite">
        {res ? (
          <>
            <strong>{t('dec.cmp.winner', { name: optName(options[best], best) })}</strong>
            <p>
              {second ? t('dec.cmp.margin', { n: fmtNumber(Math.round(res.margin * 100)) }) : ''} {res.stable ? t('dec.cmp.stable') : t('dec.cmp.flips', { n: fmtNumber(res.flips.length) })}
            </p>
            {!ok ? <p className="small">{t('dec.cmp.needSum')}</p> : null}
          </>
        ) : (
          <p>{t('dec.cmp.needTwo')}</p>
        )}
      </section>
    </div>
  );
}
