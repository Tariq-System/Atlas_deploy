// Architecture decision records: lifecycle, validation rules and the sensitivity of a weighted comparison.
// Pure functions, shared by the API (which enforces them) and the web app (which shows them).
// Source of the rules: the EAO reference (module 2, rules VR-003, 004, 005, 009, 012), adapted to the scope of the project.

export const DECISION_STATES = ['draft', 'in_review', 'approved', 'implemented', 'verified', 'superseded', 'rejected'] as const;
export type DecisionState = (typeof DECISION_STATES)[number];

export const DECISION_ACTIONS = ['submit', 'return', 'approve', 'reject', 'implement', 'verify'] as const;
export type DecisionAction = (typeof DECISION_ACTIONS)[number];

/** Which state each action starts from, and the state it ends in (`approve` ends in `in_review` until enough approvals are in). */
export const DECISION_TRANSITIONS: Record<DecisionAction, { from: DecisionState; to: DecisionState }> = {
  submit: { from: 'draft', to: 'in_review' },
  return: { from: 'in_review', to: 'draft' },
  approve: { from: 'in_review', to: 'approved' },
  reject: { from: 'in_review', to: 'rejected' },
  implement: { from: 'approved', to: 'implemented' },
  verify: { from: 'implemented', to: 'verified' },
};

/** States from which nothing leaves. */
export const DECISION_FINAL: DecisionState[] = ['superseded', 'rejected'];
/** States a decision can be superseded from. */
export const DECISION_SUPERSEDABLE: DecisionState[] = ['approved', 'implemented', 'verified'];

/** Approvals a decision needs: a structural one changes boundaries, data ownership, a contract or a core technology. */
export const APPROVALS_REQUIRED = { structural: 2, other: 1 } as const;

export const DECISION_CHARACTERISTICS = [
  'maintainability',
  'testability',
  'deployability',
  'scalability',
  'availability',
  'security',
  'extensibility',
  'performance',
  'interoperability',
  'cost',
] as const;

/** TOGAF ADM phases, plus the requirements management cycle at the centre. */
export const ADM_PHASES = ['preliminary', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'requirements'] as const;

export interface DecisionOption {
  name: string;
  description: string;
  consequences?: string;
  /** One score per criterion (1 to 5), in the order of the criteria. */
  scores?: number[];
}

export interface DecisionCriterion {
  name: string;
  weight: number;
}

export interface DecisionInput {
  title?: string;
  context?: string;
  options?: DecisionOption[];
  decision?: string;
  rationale?: string;
  consequences?: string;
  tradeoffs?: string;
  characteristics?: string[];
  structural?: boolean;
  criteria?: DecisionCriterion[];
  admPhase?: string | null;
  revisitDate?: string | null;
  elementIds?: string[];
}

export interface Violation {
  rule: string;
  severity: 'block' | 'warn';
  code: string;
}

/** Absolute wording that claims more than a decision can prove (rule VR-004). */
const ABSOLUTE = /\b(best|only|always|never|silver bullet|perfect|guaranteed)\b|الأفضل|الوحيد|دائماً|دائما|أبداً|أبدا|مضمون|مثالي/i;

const len = (s: unknown) => String(s ?? '').trim().length;

/**
 * Check a decision before it is submitted for review. `block` violations stop the submission, `warn` ones are shown
 * and can be accepted. Codes are the keys of the messages shown to the user.
 */
export function checkDecision(d: DecisionInput, today: string): Violation[] {
  const out: Violation[] = [];
  const block = (rule: string, code: string) => out.push({ rule, severity: 'block', code });
  const warn = (rule: string, code: string) => out.push({ rule, severity: 'warn', code });

  if (len(d.title) < 5) block('REQ-AD-001', 'decision_title_short');
  if (len(d.context) < 20) block('REQ-AD-001', 'decision_context_short');
  if (len(d.decision) < 10) block('REQ-AD-001', 'decision_text_short');
  if (len(d.rationale) < 40) block('P-04', 'decision_rationale_short');
  if (len(d.consequences) < 10) block('REQ-AD-001', 'decision_consequences_short');
  if (!d.characteristics?.length) block('REQ-AD-001', 'decision_characteristics_missing');
  if (!d.elementIds?.length) block('REQ-AD-005', 'decision_elements_missing');
  if (!d.admPhase) block('REQ-AD-005', 'decision_phase_missing');

  // VR-003: a decision with one option, or with no trade-off line, is not a decision
  const options = d.options ?? [];
  if (options.length < 2 || options.some((o) => len(o.name) < 2 || len(o.description) < 5)) block('VR-003', 'decision_options_missing');
  if (len(d.tradeoffs) < 15) block('VR-003', 'decision_tradeoffs_missing');

  // revisit date (mandatory field, VR-009)
  if (!d.revisitDate) block('REQ-AD-008', 'decision_revisit_missing');
  else if (d.revisitDate <= today) warn('VR-009', 'decision_revisit_past');

  // weighted comparison: optional, but a structural decision needs one (VR-005, simplified) and the weights must add up (VR-012)
  const criteria = d.criteria ?? [];
  if (criteria.length) {
    const sum = criteria.reduce((a, c) => a + Number(c.weight || 0), 0);
    if (Math.abs(sum - 1) > 0.001 || criteria.some((c) => !(Number(c.weight) > 0) || len(c.name) < 2)) block('VR-012', 'decision_weights_invalid');
    const complete = options.every((o) => Array.isArray(o.scores) && o.scores.length === criteria.length && o.scores.every((s) => Number.isInteger(s) && s >= 1 && s <= 5));
    if (!complete) block('REQ-TE-004', 'decision_scores_incomplete');
  }
  if (d.structural && (criteria.length < 2 || !hasScores(options, criteria.length))) block('VR-005', 'decision_structural_needs_analysis');

  // VR-004: absolute claims
  if (ABSOLUTE.test(`${d.rationale ?? ''} ${d.decision ?? ''}`)) warn('VR-004', 'decision_absolute_claim');
  return out;
}

const hasScores = (options: DecisionOption[], n: number) => options.length >= 2 && options.every((o) => Array.isArray(o.scores) && o.scores.length === n);

export interface Sensitivity {
  totals: { index: number; name: string; total: number }[];
  winner: number;
  /** Gap between the first and the second option, as a share of the first. */
  margin: number;
  /** Cases where shifting one weight by 20 per cent changes the winner. */
  flips: { criterion: string; shift: '+20%' | '-20%'; winner: number }[];
  stable: boolean;
}

function weighted(weights: number[], options: DecisionOption[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  return options.map((o) => weights.reduce((a, w, i) => a + (w / sum) * Number(o.scores?.[i] ?? 0), 0));
}

const best = (totals: number[]) => totals.reduce((bi, t, i) => (t > totals[bi] ? i : bi), 0);

/** Rank the options and test whether the ranking survives a 20 per cent shift of each weight (KPI-03). */
export function sensitivity(criteria: DecisionCriterion[], options: DecisionOption[]): Sensitivity | null {
  if (criteria.length < 1 || options.length < 2 || !hasScores(options, criteria.length)) return null;
  const base = criteria.map((c) => Number(c.weight));
  const totals = weighted(base, options);
  const winner = best(totals);
  const sorted = [...totals].sort((a, b) => b - a);
  const margin = sorted[0] > 0 ? Math.round(((sorted[0] - sorted[1]) / sorted[0]) * 1000) / 1000 : 0;
  const flips: Sensitivity['flips'] = [];
  criteria.forEach((c, i) => {
    for (const [factor, shift] of [[1.2, '+20%'], [0.8, '-20%']] as const) {
      const w = base.map((x, j) => (j === i ? x * factor : x));
      const t = weighted(w, options);
      const win = best(t);
      if (win !== winner) flips.push({ criterion: c.name, shift, winner: win });
    }
  });
  return {
    totals: options.map((o, index) => ({ index, name: o.name, total: Math.round(totals[index] * 1000) / 1000 })),
    winner,
    margin,
    flips,
    stable: flips.length === 0,
  };
}
