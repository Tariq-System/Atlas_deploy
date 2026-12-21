/**
 * The three templates of the current-state inventory (حصر الوضع الراهن): their fields (at most eight each), the closed lists, and the help text
 * that explains every field. The web interface draws its forms from this definition and the server validates against the same one,
 * so a value that the form cannot offer is refused when it is sent straight to the API too.
 */

export type TemplateType = 'DATA' | 'EXPERIENCE' | 'APPLICATION';
export const TEMPLATE_TYPES: TemplateType[] = ['DATA', 'EXPERIENCE', 'APPLICATION'];
export const TEMPLATE_VERSION = 1;

export type Cls = 'M' | 'R' | 'O' | 'C';
export interface Bi {
  en: string;
  ar: string;
}
export type FieldKind =
  | 'search_new' // find an existing record, or switch to proposing a new one
  | 'text'
  | 'textarea'
  | 'enum' // closed list
  | 'ref' // searchable list of repository objects, one value
  | 'ref_multi' // searchable list of repository objects, many values
  | 'dependent'; // a searchable list that depends on another field

export interface FieldDef {
  key: string;
  cls: Cls;
  kind: FieldKind;
  label: Bi;
  help: Bi;
  /** Name of the closed list (ENUMS). */
  enum?: string;
  /** Kind of repository search (see InventoryService.search). */
  source?: string;
  /** For dependent fields: the field they depend on. */
  dependsOn?: string;
  /** Fields of a repeated block (the attributes of a data entity). */
  group?: 'attribute';
  /** The field is required only when something else is filled (the attribute block, a new journey). */
  when?: string;
}

export interface EnumValue {
  code: string;
  en: string;
  ar: string;
}

const e = (code: string, en: string, ar: string): EnumValue => ({ code, en, ar });

/** Closed lists: the stable code is stored, never the label. */
export const ENUMS: Record<string, EnumValue[]> = {
  CLASSIFICATION: [e('TOP_SECRET', 'Top secret', 'سري للغاية'), e('SECRET', 'Secret', 'سري'), e('RESTRICTED', 'Restricted', 'مقيد'), e('PUBLIC', 'Public', 'عام')],
  DATA_TYPE: [e('TEXT', 'Text', 'نص'), e('INTEGER', 'Integer', 'عدد صحيح'), e('DECIMAL', 'Decimal', 'عدد عشري'), e('DATE', 'Date', 'تاريخ'), e('DATETIME', 'Date and time', 'تاريخ ووقت'), e('BOOLEAN', 'Yes / no', 'منطقي (نعم/لا)')],
  IMPACT: [e('HIGH', 'High', 'عالي'), e('MEDIUM', 'Medium', 'متوسط'), e('LOW', 'Low', 'منخفض')],
  FEASIBILITY: [e('HIGH', 'High', 'عالية'), e('MEDIUM', 'Medium', 'متوسطة'), e('LOW', 'Low', 'منخفضة')],
  PRIORITY: [e('HIGH', 'High', 'عالية'), e('MEDIUM', 'Medium', 'متوسطة'), e('LOW', 'Low', 'منخفضة')],
  APP_CATEGORY: [
    e('ACCESS', 'Access application', 'تطبيق الوصول'),
    e('CORE', 'Core application', 'تطبيق أساسي'),
    e('SUPPORT', 'Supporting application', 'تطبيق داعم'),
    e('DATA', 'Data application', 'تطبيق البيانات'),
    e('INFRASTRUCTURE', 'Infrastructure application', 'تطبيق البنية التحتية'),
    e('SECURITY', 'Security application', 'تطبيق الأمن'),
    e('INTEGRATION', 'Integration application', 'تطبيق التكامل'),
  ],
  CRITICALITY: [e('CRITICAL', 'Critical', 'حرجة'), e('HIGH', 'High', 'عالية'), e('MEDIUM', 'Medium', 'متوسطة'), e('LOW', 'Low', 'منخفضة')],
  LIFECYCLE: [
    e('UNDER_DEVELOPMENT', 'Under development', 'تحت التطوير'),
    e('PHASE_IN', 'Newly launched', 'أطلق حديثاً'),
    e('ACTIVE', 'Active', 'نشط'),
    e('PHASE_OUT', 'Planned for closure', 'مخطط للإقفال'),
    e('RETIRED', 'Retired', 'متوقف/مقفل'),
  ],
};

export interface TemplateDef {
  type: TemplateType;
  name: Bi;
  description: Bi;
  /** What the repository gets once the request is applied. */
  produces: Bi;
  fields: FieldDef[];
}

const f = (key: string, cls: Cls, kind: FieldKind, en: string, ar: string, helpEn: string, helpAr: string, extra: Partial<FieldDef> = {}): FieldDef => ({
  key,
  cls,
  kind,
  label: { en, ar },
  help: { en: helpEn, ar: helpAr },
  ...extra,
});

export const TEMPLATES: Record<TemplateType, TemplateDef> = {
  DATA: {
    type: 'DATA',
    name: { en: 'Data architecture', ar: 'بنية البيانات' },
    description: { en: 'Data entities and their attributes.', ar: 'كيانات البيانات وسماتها.' },
    produces: { en: 'Data entities, data attributes and their source', ar: 'كيانات البيانات وسماتها ومصدرها' },
    fields: [
      f('name_ar', 'M', 'search_new', 'Data entity name', 'اسم كيان البيانات', 'A concept the organization keeps information about, such as "Employee" (not "Employee name").', 'مفهوم معلوماتي تحفظ الجهة معلومات عنه مثل «الموظف»، لا «اسم الموظف».'),
      f('description_ar', 'M', 'textarea', 'Entity description', 'وصف الكيان', 'What the entity stands for and why it is used.', 'ماذا تمثل معلومات الكيان ولماذا تستخدم؟'),
      f('classification', 'M', 'enum', 'Entity classification', 'تصنيف الكيان', 'How sensitive the information of the entity is, according to the classification of your organization.', 'درجة حساسية معلومات الكيان حسب تصنيف الجهة.', { enum: 'CLASSIFICATION' }),
      f('source_ref', 'O', 'ref', 'Data source', 'مصدر البيانات', 'Where this data is kept, for example the human resources system. Leave it empty when it is not known or not registered yet.', 'أين تحفظ هذه البيانات؟ مثل نظام الموارد البشرية. اتركه فارغًا إن لم يعرف المصدر أو لم يسجل.', { source: 'data_source' }),
      f('attribute_name_ar', 'M', 'search_new', 'Attribute name', 'اسم السمة', 'A property inside the entity, such as "Employee number". Needed only when you add an attribute.', 'خاصية داخل الكيان مثل «الرقم الوظيفي». مطلوب عند إضافة سمة فقط.', { group: 'attribute', when: 'attribute' }),
      f('attribute_description', 'R', 'textarea', 'Attribute description', 'وصف السمة', 'What the attribute means and what it is for. Never enter the value of a real person.', 'الدلالة والغرض من السمة. لا تدخل قيمة شخص حقيقي.', { group: 'attribute', when: 'attribute' }),
      f('data_type', 'O', 'enum', 'Attribute data type', 'نوع بيانات السمة', 'The kind of value expected, such as text or date. Leave it empty when it cannot be decided.', 'نوع القيمة المتوقعة مثل نص أو تاريخ. اتركه فارغًا إن تعذر التحديد.', { group: 'attribute', enum: 'DATA_TYPE' }),
      f('attribute_classification', 'O', 'enum', 'Attribute classification', 'تصنيف السمة', 'Only when the attribute needs a classification of its own. Empty means it takes the classification of the entity.', 'إن احتاجت السمة تصنيفًا مستقلًا عن الكيان. الفراغ يعني أنها ترث تصنيف الكيان.', { group: 'attribute', enum: 'CLASSIFICATION' }),
    ],
  },
  EXPERIENCE: {
    type: 'EXPERIENCE',
    name: { en: 'Beneficiary experience architecture', ar: 'بنية تجربة المستفيد' },
    description: { en: 'Journeys, stages, gaps and improvement opportunities.', ar: 'الرحلات والمراحل والفجوات وفرص التحسين.' },
    produces: { en: 'Journeys, stages, gaps and improvement opportunities', ar: 'رحلات ومراحل وفجوات وفرص تحسين' },
    fields: [
      f('journey_ref', 'M', 'search_new', 'Beneficiary journey', 'رحلة المستفيد', 'The stages a beneficiary goes through to get a service, such as filing a complaint.', 'مجموعة مراحل الحصول على خدمة، مثل رحلة تقديم شكوى.', { source: 'journey' }),
      f('stage_ref', 'M', 'dependent', 'Stage', 'المرحلة', 'A part of the journey, such as "Follow-up". Only the stages of the chosen journey are offered.', 'جزء من الرحلة، مثل المتابعة. تعرض مراحل الرحلة المختارة فقط.', { source: 'stage', dependsOn: 'journey_ref' }),
      f('gap_description', 'M', 'textarea', 'Gap', 'الفجوة', 'The current problem that stands in the way of the beneficiary.', 'المشكلة الحالية التي تعيق المستفيد.', { source: 'gap' }),
      f('improvement_description', 'M', 'textarea', 'Improvement opportunity', 'الفرصة التحسينية', 'The action proposed to close the gap.', 'إجراء مقترح لمعالجة الفجوة.', { source: 'improvement' }),
      f('expected_impact', 'R', 'enum', 'Expected impact', 'الأثر المتوقع', 'How much quality, time or experience would improve.', 'حجم التحسن المحتمل في الجودة أو الوقت أو التجربة.', { enum: 'IMPACT' }),
      f('feasibility', 'O', 'enum', 'Feasibility', 'إمكانية التطبيق', 'How realistic the improvement is with the resources and technology available.', 'مدى قابلية تنفيذ التحسين بالموارد والتقنية المتاحة.', { enum: 'FEASIBILITY' }),
      f('priority', 'O', 'enum', 'Priority', 'أولوية التطبيق', 'The order of doing it compared with the other improvements.', 'أسبقية التنفيذ مقارنة بالتحسينات الأخرى.', { enum: 'PRIORITY' }),
      f('service_ref', 'C', 'ref', 'Related business service', 'خدمة الأعمال المرتبطة', 'The service the beneficiary goes through the journey to get. Needed when you propose a new journey.', 'الخدمة التي يمر المستفيد برحلة للحصول عليها. تلزم عند اقتراح رحلة جديدة.', { source: 'service', when: 'new_journey' }),
    ],
  },
  APPLICATION: {
    type: 'APPLICATION',
    name: { en: 'Application architecture', ar: 'بنية التطبيقات' },
    description: { en: 'Applications and the direction of their data and service exchange.', ar: 'التطبيقات واتجاه تبادل البيانات والخدمات بينها.' },
    produces: { en: 'Applications and their integration relationships', ar: 'تطبيقات وعلاقات التكامل بينها' },
    fields: [
      f('name', 'M', 'search_new', 'Application name', 'اسم التطبيق', 'The name people know it by, such as "Human resources system".', 'الاسم المتعارف عليه مثل نظام الموارد البشرية.', { source: 'application' }),
      f('description', 'M', 'textarea', 'Application description', 'وصف التطبيق', 'The purpose of the system and the main work it supports.', 'الغرض من النظام وأبرز الأعمال التي يدعمها.'),
      f('application_category', 'R', 'enum', 'Application category', 'تصنيف التطبيق', 'The main role of the application, such as core or supporting.', 'الدور الأساسي للتطبيق، مثل أساسي أو داعم.', { enum: 'APP_CATEGORY' }),
      f('technical_owner_id', 'R', 'ref', 'Technical owner', 'المالك التقني', 'The organization unit responsible for running it technically.', 'الوحدة التنظيمية المسؤولة عن التشغيل التقني.', { source: 'org_unit' }),
      f('criticality', 'R', 'enum', 'Criticality', 'الأهمية', 'How much a stoppage of the application would hurt the work of the organization.', 'مستوى أثر توقف التطبيق على أعمال الجهة.', { enum: 'CRITICALITY' }),
      f('lifecycle_status', 'R', 'enum', 'Application status', 'حالة التطبيق', 'Where the application is in its life.', 'الحالة الحالية لدورة حياته.', { enum: 'LIFECYCLE' }),
      f('provider_refs', 'O', 'ref_multi', 'Consumes data or services from', 'يستهلك بيانات/خدمات من', 'The systems whose data or services this application uses. Example: attendance consumes employee data from human resources.', 'الأنظمة التي يستخدم التطبيق الحالي بياناتها أو خدماتها. مثال: الحضور يستهلك بيانات الموظف من الموارد البشرية.', { source: 'application' }),
      f('consumer_refs', 'O', 'ref_multi', 'Provides data or services to', 'يوفر بيانات/خدمات إلى', 'The systems that use the data or services of this application.', 'الأنظمة التي تستفيد من بيانات أو خدمات التطبيق الحالي.', { source: 'application' }),
    ],
  },
};

/** Statuses of a request, with the labels the interface shows. */
export const STATUSES = ['DRAFT', 'SENT', 'IN_PROGRESS', 'UNDER_REVIEW', 'RETURNED', 'APPLIED'] as const;
export type Status = (typeof STATUSES)[number];

/** Unicode NFC, collapsed spaces and lower case for latin letters: the comparison that finds the same name written twice. */
export function normName(v: unknown): string {
  return String(v ?? '')
    .normalize('NFC')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Arabic diacritics and tatweel
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export const enumCodes = (name: string): string[] => (ENUMS[name] ?? []).map((v) => v.code);

/** The end of a day in Riyadh, as the due moment of a date written without a time. */
export function endOfDayRiyadh(date: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const d = new Date(`${date}T23:59:59+03:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
