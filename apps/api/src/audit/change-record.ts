/**
 * The change log: every action that changes something in the system leaves ONE record with a unique number, a title, a status,
 * a source, the writer, what changed and the date. The records are written from the audit entries inside the same transaction, so
 * nothing that changes the system can skip the log, and a rolled-back action leaves no record.
 */
export interface ChangeRecordDraft {
  action: string;
  title: string;
  titleEn: string;
  status: 'applied' | 'pending' | 'failed' | 'denied';
  source: 'user' | 'ai' | 'import' | 'questionnaire' | 'system';
}

/** What is NOT a change: reading, signing in, checking, exporting, asking the model. */
const NOT_A_CHANGE = /^(auth|audit|ui|assistant|isolation)\.|(exported|viewed|verified|checked|downloaded|restore_tested|ai_assist|ai_help|ai_reviewed|transcribed|transcribe_failed|generated|generate_failed|suggested|refused|clarified|requested|escalated|revisit_due)$/;

const NOUN: Record<string, [string, string]> = {
  object: ['عنصر', 'element'],
  relationship: ['علاقة', 'relationship'],
  diagram: ['مخطط', 'diagram'],
  change_set: ['مجموعة تغييرات', 'change set'],
  decision: ['قرار معماري', 'architecture decision'],
  department: ['جهة', 'department'],
  project: ['مصروف مشروع', 'project expense'],
  license: ['ترخيص', 'license'],
  inventory: ['طلب جرد', 'inventory request'],
  metamodel: ['النموذج الوصفي', 'metamodel'],
  governance: ['سياسة الحوكمة', 'governance policy'],
  workflow: ['مسار الموافقة', 'workflow'],
  smart_create: ['مقترح الإنشاء الذكي', 'smart create proposal'],
  viewpoint_gaps: ['فجوات المناظير', 'viewpoint gaps'],
  task: ['مهمة', 'task'],
  user: ['مستخدم', 'user'],
  budget: ['الميزانية', 'budget'],
  backup: ['نسخة احتياطية', 'backup'],
  sso: ['الدخول الموحد', 'single sign-on'],
  consult: ['استشارة', 'consultation'],
  seed: ['بيانات أولية', 'seed data'],
};
const VERB: Record<string, [string, string]> = {
  created: ['إنشاء', 'Created'],
  updated: ['تعديل', 'Updated'],
  deleted: ['حذف', 'Deleted'],
  saved: ['حفظ', 'Saved'],
  restored: ['استعادة', 'Restored'],
  applied: ['تطبيق', 'Applied'],
  submitted: ['إرسال للموافقة', 'Submitted'],
  sent: ['إرسال', 'Sent'],
  returned: ['إعادة', 'Returned'],
  reassigned: ['إعادة إسناد', 'Reassigned'],
  extended: ['تمديد', 'Extended'],
  discarded: ['تجاهل', 'Discarded'],
  superseded: ['استبدال', 'Superseded'],
  published: ['نشر', 'Published'],
  item_added: ['إضافة بند إلى', 'Item added to'],
  item_removed: ['إزالة بند من', 'Item removed from'],
  item_reviewed: ['مراجعة بند في', 'Item reviewed in'],
  pruned: ['تنظيف', 'Pruned'],
  expense_added: ['إضافة', 'Added'],
  expense_removed: ['إزالة', 'Removed'],
  policy_changed: ['تعديل', 'Changed'],
  settings_changed: ['تعديل إعدادات', 'Changed settings of'],
  enabled_changed: ['تغيير تفعيل', 'Changed activation of'],
  delegates_set: ['تحديد مفوّضي', 'Set delegates of'],
  profile_saved: ['حفظ ملف', 'Saved profile of'],
  year_budget_set: ['تحديد ميزانية سنة', 'Set a year budget of'],
  year_budget_cleared: ['مسح ميزانية سنة', 'Cleared a year budget of'],
  password_change: ['تغيير كلمة مرور', 'Password changed for'],
  sessions_revoked: ['إنهاء جلسات', 'Sessions revoked for'],
  unlocked: ['فك قفل', 'Unlocked'],
  template_applied: ['تطبيق قالب على', 'Template applied to'],
  attribute_added: ['إضافة خاصية إلى', 'Attribute added to'],
  object_type_created: ['إنشاء نوع عنصر في', 'Object type created in'],
  relationship_type_created: ['إنشاء نوع علاقة في', 'Relationship type created in'],
  draft_saved: ['حفظ مسودة', 'Draft saved of'],
  draft_discarded: ['تجاهل مسودة', 'Draft discarded of'],
  version_created: ['إنشاء إصدار', 'Version created of'],
  ea_office_member: ['إضافة عضو مكتب المعمارية', 'Added EA office member'],
};

const SENT = /(submitted|sent|escalated)$/;

export function describeChange(entry: { action: string; result?: string; details?: Record<string, any> }, hasActor: boolean): ChangeRecordDraft | null {
  const action = entry.action;
  if (!action.includes('.') || NOT_A_CHANGE.test(action)) return null;
  const [domain, verbKey] = [action.slice(0, action.indexOf('.')), action.slice(action.indexOf('.') + 1)];
  const noun = NOUN[domain] ?? [domain.replace(/_/g, ' '), domain.replace(/_/g, ' ')];
  const verb = VERB[verbKey] ?? [verbKey.replace(/_/g, ' '), verbKey.replace(/_/g, ' ')];
  const d = entry.details ?? {};
  const name = String(d.name ?? d.title ?? d.nameAr ?? d.username ?? d.number ?? d.key ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const suffix = name ? ` «${name}»` : '';
  const result = entry.result ?? 'success';
  const rawSource = typeof d.source === 'string' ? d.source : '';
  const source: ChangeRecordDraft['source'] = ['user', 'ai', 'import', 'questionnaire', 'system'].includes(rawSource)
    ? (rawSource as ChangeRecordDraft['source'])
    : /^(smart_create|viewpoint_gaps)\./.test(action)
      ? 'ai'
      : !hasActor || /^(seed|backup)\./.test(action)
        ? 'system'
        : 'user';
  return {
    action,
    title: `${verb[0]} ${noun[0]}${suffix}`,
    titleEn: `${verb[1]} ${noun[1]}${name ? `: ${name}` : ''}`,
    status: result === 'failure' ? 'failed' : result === 'denied' ? 'denied' : SENT.test(verbKey) ? 'pending' : 'applied',
    source,
  };
}
