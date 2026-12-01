import { Role } from './permissions';

export type WorkflowAction = 'submit' | 'approve' | 'reject' | 'return' | 'withdraw' | 'apply' | 'assess';

export interface WorkflowState {
  key: string;
  en: string;
  ar: string;
  final?: boolean;
}

export interface WorkflowTransition {
  key: string;
  from: string[];
  to: string;
  action: WorkflowAction;
  en: string;
  ar: string;
  roles: Role[];
  /** Only the author of the subject may perform it (submit, withdraw). */
  authorOnly?: boolean;
  /** Actor must differ from the author and from earlier approvers (segregation of duties). */
  distinct?: boolean;
  /** The change set is applied to the repository when the transition completes. */
  autoApply?: boolean;
  /** A comment is mandatory. */
  needsComment?: boolean;
}

export interface WorkflowDefinition {
  key: string;
  en: string;
  ar: string;
  descriptionEn: string;
  descriptionAr: string;
  initial: string;
  states: WorkflowState[];
  transitions: WorkflowTransition[];
}

const ARCH_ADMIN: Role[] = ['administrator', 'architect'];
const ANY_EDITOR: Role[] = ['administrator', 'architect', 'contributor', 'department_manager'];

const draft: WorkflowState = { key: 'draft', en: 'Draft', ar: 'مسودة' };
const approved: WorkflowState = { key: 'approved', en: 'Approved', ar: 'معتمد' };
const applied: WorkflowState = { key: 'applied', en: 'Applied', ar: 'مطبّق', final: true };
const rejected: WorkflowState = { key: 'rejected', en: 'Rejected', ar: 'مرفوض', final: true };
const withdrawn: WorkflowState = { key: 'withdrawn', en: 'Withdrawn', ar: 'مسحوب', final: true };

const withdraw = (from: string[]): WorkflowTransition => ({
  key: 'withdraw',
  from,
  to: 'withdrawn',
  action: 'withdraw',
  en: 'Withdraw',
  ar: 'اسحب',
  roles: ANY_EDITOR,
  authorOnly: true,
});

const reject = (from: string[]): WorkflowTransition => ({
  key: 'reject',
  from,
  to: 'rejected',
  action: 'reject',
  en: 'Reject',
  ar: 'ارفض',
  roles: ARCH_ADMIN,
  needsComment: true,
});

const sendBack = (from: string[]): WorkflowTransition => ({
  key: 'return',
  from,
  to: 'draft',
  action: 'return',
  en: 'Return for changes',
  ar: 'أعد للتعديل',
  roles: ARCH_ADMIN,
  needsComment: true,
});

/** Ready-made workflow templates taken from the architecture governance guide. */
export const WORKFLOW_TEMPLATES: WorkflowDefinition[] = [
  {
    key: 'standard_change',
    en: 'Standard change approval',
    ar: 'اعتماد التغيير القياسي',
    descriptionEn: 'One independent reviewer approves the change set, then it is applied.',
    descriptionAr: 'يعتمد مراجع مستقل مجموعة التغييرات ثم تُطبَّق.',
    initial: 'draft',
    states: [
      draft,
      { key: 'in_review', en: 'In review', ar: 'قيد المراجعة' },
      approved,
      applied,
      rejected,
      withdrawn,
    ],
    transitions: [
      { key: 'submit', from: ['draft'], to: 'in_review', action: 'submit', en: 'Submit for review', ar: 'أرسل للمراجعة', roles: ANY_EDITOR, authorOnly: true },
      { key: 'approve', from: ['in_review'], to: 'approved', action: 'approve', en: 'Approve', ar: 'اعتمد', roles: ARCH_ADMIN, distinct: true },
      reject(['in_review']),
      sendBack(['in_review']),
      withdraw(['draft', 'in_review']),
      { key: 'apply', from: ['approved'], to: 'applied', action: 'apply', en: 'Apply to the repository', ar: 'طبّق على المستودع', roles: ARCH_ADMIN, autoApply: true },
    ],
  },
  {
    key: 'two_stage',
    en: 'Two-stage approval',
    ar: 'اعتماد على مرحلتين',
    descriptionEn: 'An architect reviews first, then a second, different reviewer gives final approval.',
    descriptionAr: 'يراجع مهندس أولاً ثم يمنح مراجع آخر مختلف الاعتماد النهائي.',
    initial: 'draft',
    states: [
      draft,
      { key: 'review_1', en: 'First review', ar: 'المراجعة الأولى' },
      { key: 'review_2', en: 'Final review', ar: 'المراجعة النهائية' },
      approved,
      applied,
      rejected,
      withdrawn,
    ],
    transitions: [
      { key: 'submit', from: ['draft'], to: 'review_1', action: 'submit', en: 'Submit for review', ar: 'أرسل للمراجعة', roles: ANY_EDITOR, authorOnly: true },
      { key: 'approve_1', from: ['review_1'], to: 'review_2', action: 'approve', en: 'Approve first review', ar: 'اعتمد المراجعة الأولى', roles: ARCH_ADMIN, distinct: true },
      { key: 'approve_2', from: ['review_2'], to: 'approved', action: 'approve', en: 'Give final approval', ar: 'امنح الاعتماد النهائي', roles: ARCH_ADMIN, distinct: true },
      reject(['review_1', 'review_2']),
      sendBack(['review_1', 'review_2']),
      withdraw(['draft', 'review_1', 'review_2']),
      { key: 'apply', from: ['approved'], to: 'applied', action: 'apply', en: 'Apply to the repository', ar: 'طبّق على المستودع', roles: ARCH_ADMIN, autoApply: true },
    ],
  },
  {
    key: 'fast_track',
    en: 'Fast-track change',
    ar: 'تغيير سريع المسار',
    descriptionEn: 'One independent reviewer approves and the change set is applied at once.',
    descriptionAr: 'يعتمد مراجع مستقل واحد وتُطبَّق مجموعة التغييرات فوراً.',
    initial: 'draft',
    states: [draft, { key: 'in_review', en: 'In review', ar: 'قيد المراجعة' }, applied, rejected, withdrawn],
    transitions: [
      { key: 'submit', from: ['draft'], to: 'in_review', action: 'submit', en: 'Submit for review', ar: 'أرسل للمراجعة', roles: ANY_EDITOR, authorOnly: true },
      { key: 'approve', from: ['in_review'], to: 'applied', action: 'approve', en: 'Approve and apply', ar: 'اعتمد وطبّق', roles: ARCH_ADMIN, distinct: true, autoApply: true },
      reject(['in_review']),
      sendBack(['in_review']),
      withdraw(['draft', 'in_review']),
    ],
  },
  {
    key: 'retirement',
    en: 'Retirement of architecture elements',
    ar: 'إيقاف عناصر البنية المؤسسية',
    descriptionEn: 'An impact assessment is required before review when elements are retired.',
    descriptionAr: 'يلزم تقييم الأثر قبل المراجعة عند إيقاف العناصر.',
    initial: 'draft',
    states: [
      draft,
      { key: 'impact_assessment', en: 'Impact assessment', ar: 'تقييم الأثر' },
      { key: 'in_review', en: 'In review', ar: 'قيد المراجعة' },
      approved,
      applied,
      rejected,
      withdrawn,
    ],
    transitions: [
      { key: 'submit', from: ['draft'], to: 'impact_assessment', action: 'submit', en: 'Submit for impact assessment', ar: 'أرسل لتقييم الأثر', roles: ANY_EDITOR, authorOnly: true },
      { key: 'assess', from: ['impact_assessment'], to: 'in_review', action: 'assess', en: 'Complete impact assessment', ar: 'أكمل تقييم الأثر', roles: ARCH_ADMIN, needsComment: true },
      { key: 'approve', from: ['in_review'], to: 'approved', action: 'approve', en: 'Approve', ar: 'اعتمد', roles: ARCH_ADMIN, distinct: true },
      reject(['impact_assessment', 'in_review']),
      sendBack(['impact_assessment', 'in_review']),
      withdraw(['draft', 'impact_assessment', 'in_review']),
      { key: 'apply', from: ['approved'], to: 'applied', action: 'apply', en: 'Apply to the repository', ar: 'طبّق على المستودع', roles: ARCH_ADMIN, autoApply: true },
    ],
  },
];

export interface TransitionContext {
  authorId: string;
  /** Users who already approved at an earlier step. */
  approverIds: string[];
  allowSelfApproval: boolean;
  approverRoles: Role[];
}

export type TransitionErrorCode =
  | 'unknown_transition'
  | 'wrong_state'
  | 'role_not_allowed'
  | 'author_only'
  | 'segregation_of_duties'
  | 'comment_required';

export interface TransitionCheck {
  ok: boolean;
  code?: TransitionErrorCode;
  transition?: WorkflowTransition;
}

export function findTransition(def: WorkflowDefinition, key: string): WorkflowTransition | undefined {
  return def.transitions.find((t) => t.key === key);
}

export function availableTransitions(def: WorkflowDefinition, state: string): WorkflowTransition[] {
  return def.transitions.filter((t) => t.from.includes(state));
}

/** Pure state-machine check: can this actor perform this transition now? */
export function checkTransition(
  def: WorkflowDefinition,
  state: string,
  transitionKey: string,
  actor: { id: string; role: Role },
  ctx: TransitionContext,
  comment?: string,
): TransitionCheck {
  const transition = findTransition(def, transitionKey);
  if (!transition) return { ok: false, code: 'unknown_transition' };
  if (!transition.from.includes(state)) return { ok: false, code: 'wrong_state', transition };
  const reviewing = transition.action === 'approve' || transition.action === 'reject' || transition.action === 'return' || transition.action === 'assess' || transition.action === 'apply';
  const roleOk = transition.roles.includes(actor.role) && (!reviewing || ctx.approverRoles.includes(actor.role));
  if (!roleOk) return { ok: false, code: 'role_not_allowed', transition };
  if (transition.authorOnly && actor.id !== ctx.authorId) return { ok: false, code: 'author_only', transition };
  if (transition.distinct && !ctx.allowSelfApproval) {
    if (actor.id === ctx.authorId || ctx.approverIds.includes(actor.id)) {
      return { ok: false, code: 'segregation_of_duties', transition };
    }
  }
  if (transition.needsComment && !(comment && comment.trim().length > 0)) {
    return { ok: false, code: 'comment_required', transition };
  }
  return { ok: true, transition };
}
