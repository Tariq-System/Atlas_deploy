// @ts-nocheck
'use client';
import { useI18n } from '@/i18n';

/** The rules a decision is checked against before it goes to review, grouped by what they ask for. `when` limits a rule to the decisions it applies to. */
const GROUPS = [
  { key: 'basics', rules: ['decision_title_short', 'decision_context_short', 'decision_text_short', 'decision_consequences_short'] },
  { key: 'reasoning', rules: ['decision_rationale_short', 'decision_options_missing', 'decision_tradeoffs_missing', 'decision_absolute_claim'] },
  { key: 'links', rules: ['decision_characteristics_missing', 'decision_elements_missing', 'decision_phase_missing', 'decision_revisit_missing', 'decision_revisit_past'] },
  { key: 'comparison', rules: ['decision_weights_invalid', 'decision_scores_incomplete', 'decision_structural_needs_analysis'], when: { decision_weights_invalid: 'criteria', decision_scores_incomplete: 'criteria', decision_structural_needs_analysis: 'structural' } },
];

/**
 * The completeness check as a checklist: what a decision still needs before it can be sent for review, what is only advice,
 * and what is already in place, with the share of rules met.
 */
export function DecisionChecks({ violations, structural, hasCriteria }) {
  const { t, fmtNumber } = useI18n();
  const bad = new Map(violations.map((v) => [v.code, v]));
  const applies = (g, code) => {
    const w = g.when?.[code];
    return !w || (w === 'criteria' ? hasCriteria : structural);
  };
  const groups = GROUPS.map((g) => ({ ...g, items: g.rules.filter((c) => applies(g, c)).map((c) => ({ code: c, v: bad.get(c) })) })).filter((g) => g.items.length);
  const all = groups.flatMap((g) => g.items);
  const met = all.filter((i) => !i.v).length;
  const blocks = all.filter((i) => i.v?.severity === 'block').length;
  const warns = all.filter((i) => i.v?.severity === 'warn').length;
  const pct = all.length ? Math.round((100 * met) / all.length) : 100;
  const ready = blocks === 0;

  return (
    <div className="dchk">
      <div className="dchk-head" data-ready={ready ? 'true' : 'false'}>
        <div className="vpc-ring big" style={{ '--p': `${pct}%` }} role="img" aria-label={t('dec.chk.pct', { n: fmtNumber(pct) })}>
          <span>{fmtNumber(pct)}%</span>
        </div>
        <div className="dchk-sum">
          <strong>{ready ? t('dec.chk.ready') : t('dec.chk.notReady', { n: fmtNumber(blocks) })}</strong>
          <p>{ready ? (warns ? t('dec.chk.readyWarn', { n: fmtNumber(warns) }) : t('dec.checks.ok')) : t('dec.checks.block')}</p>
          <ul className="dchk-chips" aria-label={t('dec.chk.summary')}>
            <li data-k="ok">{t('dec.chk.met', { n: fmtNumber(met), m: fmtNumber(all.length) })}</li>
            {blocks ? <li data-k="block">{t('dec.chk.blocks', { n: fmtNumber(blocks) })}</li> : null}
            {warns ? <li data-k="warn">{t('dec.chk.warns', { n: fmtNumber(warns) })}</li> : null}
          </ul>
        </div>
      </div>

      <div className="dchk-groups">
        {groups.map((g) => {
          const gm = g.items.filter((i) => !i.v).length;
          return (
            <section key={g.key} className="dchk-group" aria-label={t(`dec.chk.g.${g.key}`)}>
              <h3>
                {t(`dec.chk.g.${g.key}`)} <small>{t('dec.chk.met', { n: fmtNumber(gm), m: fmtNumber(g.items.length) })}</small>
              </h3>
              <ul>
                {g.items.map(({ code, v }) => (
                  <li key={code} data-state={v ? (v.severity === 'block' ? 'block' : 'warn') : 'ok'}>
                    <span className="dchk-mark" aria-hidden="true">
                      {v ? (v.severity === 'block' ? '✕' : '!') : '✓'}
                    </span>
                    <div>
                      <strong>{t(`dec.chk.r.${code}`)}</strong>
                      <span className="sr-only">{v ? (v.severity === 'block' ? t('dec.chk.blockState') : t('dec.chk.warnState')) : t('dec.chk.okState')}</span>
                      {v ? (
                        <p>
                          {t(`dec.v.${code}`)} <small>({v.rule})</small>
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
