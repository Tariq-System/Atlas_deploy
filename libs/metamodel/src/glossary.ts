export interface GlossaryTerm {
  en: string;
  /** Approved Arabic term (NORA guides). */
  ar: string;
  /** Accepted written forms of the approved term (article, plural, construct state). */
  forms: string[];
  /** Arabic wordings that are NOT allowed because they differ from the NORA guides. */
  forbiddenAr?: string[];
}

/** Unified glossary. Terms come from the NORA guides. Used by the language quality tests. */
export const GLOSSARY: GlossaryTerm[] = [
  {
    en: 'enterprise architecture',
    ar: 'البنية المؤسسية',
    forms: ['البنية المؤسسية', 'بنية مؤسسية'],
    forbiddenAr: ['هندسة المؤسسة', 'العمارة المؤسسية', 'الهندسة المؤسسية'],
  },
  {
    en: 'change set',
    ar: 'مجموعة تغييرات',
    forms: ['مجموعة تغييرات', 'مجموعات تغييرات', 'مجموعة التغييرات', 'مجموعات التغييرات', 'مجموعاتي', 'مجموعاتك'],
    forbiddenAr: ['حزمة تغييرات', 'حزم التغييرات', 'طقم تغييرات'],
  },
  { en: 'metamodel', ar: 'النموذج الوصفي', forms: ['النموذج الوصفي', 'نموذج وصفي'], forbiddenAr: ['الميتا مودل', 'النموذج الفوقي'] },
  { en: 'viewpoint', ar: 'منظور', forms: ['منظور', 'المنظور', 'مناظير', 'المناظير', 'منظورات'], forbiddenAr: ['وجهة نظر', 'زاوية رؤية'] },
  { en: 'repository', ar: 'المستودع', forms: ['المستودع', 'مستودع'], forbiddenAr: ['الريبو', 'المخزن'] },
  { en: 'audit log', ar: 'سجل التدقيق', forms: ['سجل التدقيق'], forbiddenAr: ['سجل المراجعة'] },
  { en: 'workflow', ar: 'سير العمل', forms: ['سير العمل'], forbiddenAr: ['تدفق العمل', 'مسار العمل الآلي'] },
  { en: 'governance', ar: 'الحوكمة', forms: ['الحوكمة', 'حوكمة'], forbiddenAr: ['الحكمانية'] },
  { en: 'segregation of duties', ar: 'الفصل بين المهام', forms: ['الفصل بين المهام'], forbiddenAr: ['فصل الواجبات', 'فصل المسؤوليات'] },
  { en: 'questionnaire', ar: 'استبيان', forms: ['استبيان', 'الاستبيان', 'استبيانات', 'الاستبيانات'], forbiddenAr: ['استمارة'] },
  { en: 'notification', ar: 'إشعار', forms: ['إشعار', 'الإشعارات', 'إشعارات', 'الإشعار'], forbiddenAr: ['تنبيهات النظام'] },
];
