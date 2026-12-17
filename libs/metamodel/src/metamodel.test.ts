import { describe, expect, it } from 'vitest';
import { checkDecision, sensitivity, can } from './index';
import {
  ATTR_OWNER,
  DEFINITION_COMPONENTS,
  EXTENSION_TEMPLATES,
  OBJECT_TYPES,
  RELATIONSHIP_TYPES,
  VIEWPOINTS,
  WORKFLOW_TEMPLATES,
  autoLayout,
  checkTransition,
  expandTemplate,
  parseRole,
  validateAttributes,
  validateRelationship,
  RELATION_KINDS,
  completeness,
  coverage,
} from './index';

const hasArabic = (s: string) => /[؀-ۿ]/.test(s);

describe('metamodel catalogue (matches the Bunyan selected-points file)', () => {
  it('has 57 object types', () => expect(OBJECT_TYPES).toHaveLength(57));
  it('has 138 relationship types', () => expect(RELATIONSHIP_TYPES).toHaveLength(138));
  it('has 67 viewpoints', () => expect(VIEWPOINTS).toHaveLength(67));
  it('has 47 definition-model components', () => expect(DEFINITION_COMPONENTS).toHaveLength(47));

  it('has unique keys everywhere', () => {
    for (const list of [OBJECT_TYPES, RELATIONSHIP_TYPES, VIEWPOINTS, DEFINITION_COMPONENTS]) {
      expect(new Set(list.map((x) => x.key)).size).toBe(list.length);
    }
  });

  it('references only known object types', () => {
    const keys = new Set(OBJECT_TYPES.map((t) => t.key));
    for (const v of VIEWPOINTS) for (const t of v.types) expect(keys.has(t), `${v.key}:${t}`).toBe(true);
    for (const c of DEFINITION_COMPONENTS) for (const t of c.types) expect(keys.has(t), `${c.key}:${t}`).toBe(true);
    for (const r of RELATIONSHIP_TYPES) {
      expect(keys.has(r.source)).toBe(true);
      expect(keys.has(r.target)).toBe(true);
      expect(RELATION_KINDS).toContain(r.relation);
    }
  });

  it('covers every object type in the definition model exactly once', () => {
    const used = DEFINITION_COMPONENTS.flatMap((c) => c.types);
    expect(new Set(used).size).toBe(used.length);
    expect(new Set(used)).toEqual(new Set(OBJECT_TYPES.map((t) => t.key)));
  });

  it('has Arabic and English names for everything', () => {
    for (const list of [OBJECT_TYPES, RELATIONSHIP_TYPES, VIEWPOINTS, DEFINITION_COMPONENTS]) {
      for (const x of list) {
        expect(x.en.length).toBeGreaterThan(0);
        expect(hasArabic(x.ar), x.key).toBe(true);
      }
    }
  });

  it('templates expand with valid references', () => {
    for (const t of EXTENSION_TEMPLATES) {
      const e = expandTemplate(t);
      expect(e.relationshipTypes.length).toBe(t.relationshipTypes.length);
      for (const r of e.relationshipTypes) expect(hasArabic(r.ar)).toBe(true);
    }
  });
});

describe('relationship validation', () => {
  const rules = RELATIONSHIP_TYPES;
  const types = new Set(OBJECT_TYPES.map((t) => t.key));
  const rels = new Set<string>(RELATION_KINDS);

  it('accepts an allowed relationship', () => {
    expect(validateRelationship({ relation: 'serving', sourceType: 'application_service', targetType: 'business_process' }, rules, types, rels).ok).toBe(true);
  });
  it('rejects a relationship that is not in the metamodel and suggests valid ones', () => {
    const r = validateRelationship({ relation: 'composition', sourceType: 'application_service', targetType: 'business_process' }, rules, types, rels);
    expect(r.ok).toBe(false);
    expect(r.code).toBe('not_allowed');
    expect(r.suggestions).toContain('serving');
  });
  it('rejects self relationships and duplicates', () => {
    const base = { relation: 'flow', sourceType: 'business_process', targetType: 'business_process' };
    expect(validateRelationship({ ...base, sourceId: 'a', targetId: 'a' }, rules, types, rels).code).toBe('self_relationship');
    expect(
      validateRelationship({ ...base, sourceId: 'a', targetId: 'b' }, rules, types, rels, [{ relation: 'flow', sourceId: 'a', targetId: 'b' }]).code,
    ).toBe('duplicate');
  });
  it('rejects unknown types and relations', () => {
    expect(validateRelationship({ relation: 'zzz', sourceType: 'node', targetType: 'node' }, rules, types, rels).code).toBe('unknown_relation');
    expect(validateRelationship({ relation: 'flow', sourceType: 'nope', targetType: 'node' }, rules, types, rels).code).toBe('unknown_source_type');
  });
});

describe('attribute validation', () => {
  it('flags wrong values', () => {
    const defs = [{ ...ATTR_OWNER, required: true }, { key: 'n', en: 'n', ar: 'ن', type: 'number' as const }];
    expect(validateAttributes(defs, {})).toEqual([{ key: 'owner', code: 'required' }]);
    expect(validateAttributes(defs, { owner: 'x', n: 'a' })).toEqual([{ key: 'n', code: 'not_a_number' }]);
  });
});

describe('auto layout', () => {
  it('ranks a chain top to bottom and handles cycles', () => {
    const pos = autoLayout(
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      [
        { source: 'a', target: 'b' },
        { source: 'b', target: 'c' },
        { source: 'c', target: 'a' },
      ],
    );
    expect(pos.a.y).toBeLessThan(pos.b.y);
    expect(pos.b.y).toBeLessThan(pos.c.y);
  });
  it('places siblings side by side without overlap', () => {
    const pos = autoLayout([{ id: 'r' }, { id: 'x' }, { id: 'y' }], [
      { source: 'r', target: 'x' },
      { source: 'r', target: 'y' },
    ]);
    expect(pos.x.y).toBe(pos.y.y);
    expect(Math.abs(pos.x.x - pos.y.x)).toBeGreaterThanOrEqual(180);
  });
});

describe('workflow state machine', () => {
  const std = WORKFLOW_TEMPLATES.find((w) => w.key === 'standard_change')!;
  const ctx = { authorId: 'u1', approverIds: [], allowSelfApproval: false, approverRoles: ['administrator', 'architect'] as any };
  it('blocks self approval (segregation of duties)', () => {
    const r = checkTransition(std, 'in_review', 'approve', { id: 'u1', role: 'architect' }, ctx);
    expect(r.code).toBe('segregation_of_duties');
  });
  it('allows an independent architect to approve', () => {
    expect(checkTransition(std, 'in_review', 'approve', { id: 'u2', role: 'architect' }, ctx).ok).toBe(true);
  });
  it('blocks viewers and wrong states', () => {
    expect(checkTransition(std, 'in_review', 'approve', { id: 'u3', role: 'viewer' }, ctx).code).toBe('role_not_allowed');
    expect(checkTransition(std, 'draft', 'approve', { id: 'u2', role: 'architect' }, ctx).code).toBe('wrong_state');
  });
  it('requires a comment to reject', () => {
    expect(checkTransition(std, 'in_review', 'reject', { id: 'u2', role: 'architect' }, ctx).code).toBe('comment_required');
    expect(checkTransition(std, 'in_review', 'reject', { id: 'u2', role: 'architect' }, ctx, 'no').ok).toBe(true);
  });
  it('two-stage needs two different approvers', () => {
    const two = WORKFLOW_TEMPLATES.find((w) => w.key === 'two_stage')!;
    const c2 = { ...ctx, approverIds: ['u2'] };
    expect(checkTransition(two, 'review_2', 'approve_2', { id: 'u2', role: 'architect' }, c2).code).toBe('segregation_of_duties');
    expect(checkTransition(two, 'review_2', 'approve_2', { id: 'u4', role: 'administrator' }, c2).ok).toBe(true);
  });
  it('all templates reference valid states', () => {
    for (const w of WORKFLOW_TEMPLATES) {
      const keys = new Set(w.states.map((s) => s.key));
      expect(keys.has(w.initial)).toBe(true);
      for (const t of w.transitions) {
        expect(keys.has(t.to), `${w.key}:${t.key}`).toBe(true);
        for (const f of t.from) expect(keys.has(f), `${w.key}:${t.key}`).toBe(true);
      }
    }
  });
});

describe('role parsing for the users spreadsheet', () => {
  it('maps the spreadsheet role texts', () => {
    expect(parseRole('Administrator')).toBe('administrator');
    expect(parseRole('Viewer (read only)')).toBe('viewer');
    expect(parseRole('Auditor (reads everything and the audit log)')).toBe('auditor');
  });
});

describe('shared analytics', () => {
  it('measures completeness', () => {
    expect(completeness([{ attributes: { a: 1, b: '' } }, { attributes: { a: 2, b: 3 } }], ['a', 'b'])).toEqual({ filled: 3, total: 4, percent: 75 });
    expect(completeness([], ['a']).percent).toBe(100);
  });
  it('measures coverage of types', () => {
    const c = coverage(['x', 'y', 'z'], new Map([['x', 2], ['y', 0]]));
    expect(c).toEqual({ instanceCount: 2, typesWithoutObjects: 2, percent: 33 });
  });
});

describe('architecture decisions', () => {
  const good = {
    title: 'Adopt a modular monolith',
    context: 'The platform is small and one team owns it, so distribution adds cost without a driver.',
    options: [
      { name: 'Modular monolith', description: 'One deployable unit with clear modules', scores: [5, 4, 3] },
      { name: 'Microservices', description: 'Independent services per domain', scores: [2, 3, 5] },
    ],
    decision: 'Build the platform as a modular monolith.',
    rationale: 'One team, one release cycle and no independent scaling need, so the added operating cost of services is not justified.',
    consequences: 'Simpler operations; scaling parts independently later needs a split.',
    tradeoffs: 'We give up independent scaling and absorb a later split cost.',
    characteristics: ['maintainability'],
    structural: true,
    criteria: [{ name: 'Operability', weight: 0.4 }, { name: 'Cost', weight: 0.3 }, { name: 'Scalability', weight: 0.3 }],
    admPhase: 'D',
    revisitDate: '2027-06-01',
    elementIds: ['00000000-0000-0000-0000-000000000001'],
  };
  const codes = (d: object) => checkDecision(d as any, '2026-12-15').map((v) => v.code);

  it('accepts a complete structural decision', () => {
    expect(checkDecision(good as any, '2026-12-15').filter((v) => v.severity === 'block')).toEqual([]);
  });
  it('blocks a decision with one option or without a trade-off (VR-003)', () => {
    expect(codes({ ...good, options: [good.options[0]] })).toContain('decision_options_missing');
    expect(codes({ ...good, tradeoffs: '' })).toContain('decision_tradeoffs_missing');
  });
  it('blocks a structural decision without a weighted comparison (VR-005) and weights that do not add up (VR-012)', () => {
    expect(codes({ ...good, criteria: [], options: good.options.map((o) => ({ ...o, scores: [] })) })).toContain('decision_structural_needs_analysis');
    expect(codes({ ...good, criteria: [{ name: 'A', weight: 0.5 }, { name: 'B', weight: 0.2 }, { name: 'C', weight: 0.2 }] })).toContain('decision_weights_invalid');
  });
  it('needs elements, a phase and a revisit date; warns on a past date and on absolute wording', () => {
    expect(codes({ ...good, elementIds: [] })).toContain('decision_elements_missing');
    expect(codes({ ...good, admPhase: null })).toContain('decision_phase_missing');
    expect(codes({ ...good, revisitDate: null })).toContain('decision_revisit_missing');
    expect(checkDecision({ ...good, revisitDate: '2026-01-01' } as any, '2026-12-15').find((v) => v.code === 'decision_revisit_past')?.severity).toBe('warn');
    expect(codes({ ...good, rationale: `${good.rationale} It is the best option and always works.` })).toContain('decision_absolute_claim');
  });
  it('measures whether the ranking survives a 20 per cent shift of each weight', () => {
    const s = sensitivity(good.criteria, good.options)!;
    expect(s.winner).toBe(0);
    expect(s.margin).toBeGreaterThan(0);
    const tight = sensitivity([{ name: 'A', weight: 0.5 }, { name: 'B', weight: 0.5 }], [{ name: 'x', description: '', scores: [5, 3] }, { name: 'y', description: '', scores: [3, 5] }])!;
    expect(tight.stable).toBe(false); // a tie at equal weights: shifting one weight by 20 per cent decides the winner
    expect(tight.flips.length).toBeGreaterThan(0);
    const firm = sensitivity([{ name: 'A', weight: 0.5 }, { name: 'B', weight: 0.5 }], [{ name: 'x', description: '', scores: [5, 5] }, { name: 'y', description: '', scores: [1, 1] }])!;
    expect(firm.stable).toBe(true);
  });
  it('lets contributors, architects and administrators write decisions, not viewers', () => {
    expect(can('contributor', 'decision.write')).toBe(true);
    expect(can('architect', 'decision.write')).toBe(true);
    expect(can('administrator', 'decision.write')).toBe(true);
    expect(can('viewer', 'decision.write')).toBe(false);
  });
});
