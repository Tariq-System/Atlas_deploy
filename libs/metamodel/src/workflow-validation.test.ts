import { describe, expect, it } from 'vitest';
import { WORKFLOW_TEMPLATES, WorkflowDefinition, validateWorkflow } from './workflow';

const clone = (key: string): WorkflowDefinition => JSON.parse(JSON.stringify(WORKFLOW_TEMPLATES.find((w) => w.key === key)));
const codes = (d: WorkflowDefinition, level?: 'error' | 'warning') => validateWorkflow(d).filter((f) => !level || f.level === level).map((f) => f.code);

describe('checking a workflow definition before it is published', () => {
  it('accepts every ready-made workflow without an error', () => {
    for (const w of WORKFLOW_TEMPLATES) expect(codes(w, 'error'), w.key).toEqual([]);
  });

  it('refuses a state nothing leads to, and a state with no way out', () => {
    const d = clone('standard_change');
    d.states.push({ key: 'island', en: 'Island', ar: 'جزيرة' });
    const c = validateWorkflow(d);
    expect(c.find((f) => f.code === 'state_unreachable')?.ref).toBe('island');
    expect(c.find((f) => f.code === 'dead_end')?.ref).toBe('island');
  });

  it('refuses a path that reaches applied without an approval', () => {
    const d = clone('standard_change');
    d.transitions.push({ key: 'shortcut', from: ['in_review'], to: 'applied', action: 'apply', en: 'Shortcut', ar: 'اختصار', roles: ['administrator'] });
    expect(codes(d, 'error')).toContain('approval_bypass');
  });

  it('allows the return of a change set to its author, which is a cycle', () => {
    expect(codes(clone('standard_change'), 'error')).toEqual([]);
    expect(clone('standard_change').transitions.some((t) => t.action === 'return' && t.to === 'draft')).toBe(true);
  });

  it('needs what the engine relies on: a draft to start, an applied end, a submit step and an approval', () => {
    const d = clone('standard_change');
    d.initial = 'in_review';
    d.states = d.states.filter((s) => s.key !== 'applied');
    d.transitions = d.transitions.filter((t) => t.action !== 'submit' && t.action !== 'approve' && t.to !== 'applied');
    const c = codes(d, 'error');
    for (const k of ['initial_not_draft', 'no_applied', 'no_submit', 'no_approval']) expect(c).toContain(k);
  });

  it('refuses unknown states, roles and actions, duplicate keys and a missing name', () => {
    const d = clone('standard_change');
    d.transitions[0].to = 'nowhere';
    d.transitions[1].roles = ['wizard' as never];
    d.transitions[2].action = 'explode' as never;
    d.states[1].key = 'draft';
    d.en = '';
    const c = codes(d, 'error');
    for (const k of ['transition_unknown_state', 'role_invalid', 'action_invalid', 'state_duplicate', 'name_missing']) expect(c).toContain(k);
  });

  it('warns, without refusing, when an approval does not require a different person', () => {
    const d = clone('standard_change');
    d.transitions.find((t) => t.action === 'approve')!.distinct = false;
    expect(codes(d, 'error')).toEqual([]);
    expect(codes(d, 'warning')).toContain('approve_not_distinct');
  });
});
