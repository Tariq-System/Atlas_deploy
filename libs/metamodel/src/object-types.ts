import { AttributeDef, Layer, ObjectTypeDef } from './types';

const opt = (value: string, en: string, ar: string) => ({ value, en, ar });

export const ATTR_OWNER: AttributeDef = { key: 'owner', en: 'Owner', ar: 'المالك', type: 'text' };
export const ATTR_LIFECYCLE: AttributeDef = {
  key: 'lifecycle',
  en: 'Lifecycle',
  ar: 'دورة الحياة',
  type: 'enum',
  options: [
    opt('planned', 'Planned', 'مخطط له'),
    opt('active', 'Active', 'قيد التشغيل'),
    opt('phasing_out', 'Phasing out', 'قيد الإيقاف التدريجي'),
    opt('retired', 'Retired', 'متقاعد'),
  ],
};
export const ATTR_CRITICALITY: AttributeDef = {
  key: 'criticality',
  en: 'Criticality',
  ar: 'الأهمية',
  type: 'enum',
  options: [opt('low', 'Low', 'منخفضة'), opt('medium', 'Medium', 'متوسطة'), opt('high', 'High', 'عالية')],
};
export const ATTR_COST: AttributeDef = { key: 'annual_cost', en: 'Annual cost', ar: 'التكلفة السنوية', type: 'number' };
export const ATTR_VENDOR: AttributeDef = { key: 'vendor', en: 'Vendor', ar: 'المورّد', type: 'text' };
/** How the element is supplied: asked for applications, system software and data. */
export const ATTR_SOURCING: AttributeDef = {
  key: 'sourcing',
  en: 'Source (how it is supplied)',
  ar: 'المصدر (طريقة التوريد)',
  type: 'enum',
  options: [
    opt('local_application', 'Local application', 'تطبيق محلي'),
    opt('local_database', 'Local database', 'قاعدة بيانات محلية'),
    opt('external_database', 'External database', 'قاعدة بيانات خارجية'),
    opt('external_integration', 'Integration with external systems', 'تكامل مع أنظمة خارجية'),
    opt('user_entry', 'Entered by a user', 'إدخال بواسطة مستخدم'),
    opt('file_import', 'Loaded from a file', 'إدخال عن طريق ملف'),
  ],
};
export const ATTR_VERSION: AttributeDef = { key: 'version', en: 'Version', ar: 'الإصدار', type: 'text' };
export const ATTR_COMPLIANCE: AttributeDef = { key: 'compliance', en: 'Compliance', ar: 'الامتثال', type: 'text' };
export const ATTR_PRIORITY: AttributeDef = {
  key: 'priority',
  en: 'Priority',
  ar: 'الأولوية',
  type: 'enum',
  options: [opt('low', 'Low', 'منخفضة'), opt('medium', 'Medium', 'متوسطة'), opt('high', 'High', 'عالية')],
};
export const ATTR_TARGET_DATE: AttributeDef = { key: 'target_date', en: 'Target date', ar: 'التاريخ المستهدف', type: 'date' };
export const ATTR_CLASSIFICATION: AttributeDef = {
  key: 'classification',
  en: 'Data classification',
  ar: 'تصنيف البيانات',
  type: 'enum',
  options: [
    opt('public', 'Public', 'عام'),
    opt('internal', 'Internal', 'داخلي'),
    opt('confidential', 'Confidential', 'سري'),
  ],
};

/** Levels of data classification used by the inventory (stable codes, lower case in the repository). */
export const ATTR_CLASS_LEVEL: AttributeDef = {
  key: 'classification_level',
  en: 'Classification level',
  ar: 'مستوى التصنيف',
  type: 'enum',
  options: [opt('top_secret', 'Top secret', 'سري للغاية'), opt('secret', 'Secret', 'سري'), opt('restricted', 'Restricted', 'مقيد'), opt('public', 'Public', 'عام')],
};
export const ATTR_DATA_TYPE: AttributeDef = {
  key: 'data_type',
  en: 'Data type',
  ar: 'نوع البيانات',
  type: 'enum',
  options: [opt('text', 'Text', 'نص'), opt('integer', 'Integer', 'عدد صحيح'), opt('decimal', 'Decimal', 'عدد عشري'), opt('date', 'Date', 'تاريخ'), opt('datetime', 'Date and time', 'تاريخ ووقت'), opt('boolean', 'Yes / no', 'منطقي (نعم/لا)')],
};
export const ATTR_APP_CATEGORY: AttributeDef = {
  key: 'app_category',
  en: 'Application category',
  ar: 'تصنيف التطبيق',
  type: 'enum',
  options: [
    opt('access', 'Access application', 'تطبيق الوصول'),
    opt('core', 'Core application', 'تطبيق أساسي'),
    opt('support', 'Supporting application', 'تطبيق داعم'),
    opt('data', 'Data application', 'تطبيق البيانات'),
    opt('infrastructure', 'Infrastructure application', 'تطبيق البنية التحتية'),
    opt('security', 'Security application', 'تطبيق الأمن'),
    opt('integration', 'Integration application', 'تطبيق التكامل'),
  ],
};
export const ATTR_APP_STATUS: AttributeDef = {
  key: 'app_status',
  en: 'Application status',
  ar: 'حالة التطبيق',
  type: 'enum',
  options: [
    opt('under_development', 'Under development', 'تحت التطوير'),
    opt('phase_in', 'Newly launched', 'أطلق حديثاً'),
    opt('active', 'Active', 'نشط'),
    opt('phase_out', 'Planned for closure', 'مخطط للإقفال'),
    opt('retired', 'Retired', 'متوقف/مقفل'),
  ],
};
/** Applications also have a "critical" level (the other types keep three). */
export const ATTR_CRITICALITY_APP: AttributeDef = {
  key: 'criticality',
  en: 'Criticality',
  ar: 'الأهمية',
  type: 'enum',
  options: [opt('low', 'Low', 'منخفضة'), opt('medium', 'Medium', 'متوسطة'), opt('high', 'High', 'عالية'), opt('critical', 'Critical', 'حرجة')],
};
export const ATTR_IMPACT: AttributeDef = {
  key: 'expected_impact',
  en: 'Expected impact',
  ar: 'الأثر المتوقع',
  type: 'enum',
  options: [opt('low', 'Low', 'منخفض'), opt('medium', 'Medium', 'متوسط'), opt('high', 'High', 'عالي')],
};
export const ATTR_FEASIBILITY: AttributeDef = {
  key: 'feasibility',
  en: 'Feasibility',
  ar: 'إمكانية التطبيق',
  type: 'enum',
  options: [opt('low', 'Low', 'منخفضة'), opt('medium', 'Medium', 'متوسطة'), opt('high', 'High', 'عالية')],
};

type Row = [key: string, layer: Layer, en: string, ar: string, archimate: string | null, attrs: AttributeDef[]];

const BASIC = [ATTR_OWNER, ATTR_LIFECYCLE];
const IT = [ATTR_OWNER, ATTR_LIFECYCLE, ATTR_CRITICALITY, ATTR_COST];

const rows: Row[] = [
  // Motivation (10)
  ['stakeholder', 'motivation', 'Stakeholder', 'صاحب مصلحة', 'Stakeholder', [ATTR_OWNER]],
  ['driver', 'motivation', 'Driver', 'دافع', 'Driver', [ATTR_OWNER]],
  ['assessment', 'motivation', 'Assessment', 'تقييم', 'Assessment', [ATTR_OWNER]],
  ['goal', 'motivation', 'Goal', 'هدف', 'Goal', [ATTR_OWNER, ATTR_TARGET_DATE]],
  ['outcome', 'motivation', 'Outcome', 'نتيجة', 'Outcome', [ATTR_OWNER]],
  ['principle', 'motivation', 'Principle', 'مبدأ', 'Principle', [ATTR_OWNER]],
  ['requirement', 'motivation', 'Requirement', 'متطلب', 'Requirement', [ATTR_OWNER, ATTR_PRIORITY]],
  ['constraint', 'motivation', 'Constraint', 'قيد', 'Constraint', [ATTR_OWNER]],
  ['meaning', 'motivation', 'Meaning', 'معنى', 'Meaning', [ATTR_OWNER]],
  ['value', 'motivation', 'Value', 'قيمة', 'Value', [ATTR_OWNER]],
  // Strategy (4)
  ['resource', 'strategy', 'Resource', 'مورد', 'Resource', [ATTR_OWNER, ATTR_COST]],
  ['capability', 'strategy', 'Capability', 'قدرة', 'Capability', [ATTR_OWNER, ATTR_LIFECYCLE, ATTR_PRIORITY]],
  ['value_stream', 'strategy', 'Value stream', 'سلسلة القيمة', 'Value Stream', [ATTR_OWNER]],
  ['course_of_action', 'strategy', 'Course of action', 'مسار عمل', 'Course of Action', [ATTR_OWNER, ATTR_PRIORITY]],
  // Business (12)
  ['business_actor', 'business', 'Business actor', 'فاعل أعمال', 'Business Actor', [ATTR_OWNER]],
  ['business_role', 'business', 'Business role', 'دور أعمال', 'Business Role', [ATTR_OWNER]],
  ['business_collaboration', 'business', 'Business collaboration', 'تعاون أعمال', 'Business Collaboration', [ATTR_OWNER]],
  ['business_interface', 'business', 'Business interface', 'واجهة أعمال', 'Business Interface', [ATTR_OWNER]],
  ['business_process', 'business', 'Business process', 'عملية أعمال', 'Business Process', [ATTR_OWNER, ATTR_LIFECYCLE, ATTR_CRITICALITY]],
  ['business_function', 'business', 'Business function', 'وظيفة أعمال', 'Business Function', [ATTR_OWNER, ATTR_LIFECYCLE]],
  ['business_interaction', 'business', 'Business interaction', 'تفاعل أعمال', 'Business Interaction', [ATTR_OWNER]],
  ['business_event', 'business', 'Business event', 'حدث أعمال', 'Business Event', [ATTR_OWNER]],
  ['business_service', 'business', 'Business service', 'خدمة أعمال', 'Business Service', [ATTR_OWNER, ATTR_LIFECYCLE, ATTR_CRITICALITY]],
  ['beneficiary_journey', 'business', 'Beneficiary journey', 'رحلة المستفيد', null, [ATTR_OWNER]],
  ['journey_stage', 'business', 'Journey stage', 'مرحلة الرحلة', null, [ATTR_OWNER]],
  ['business_object', 'business', 'Business object', 'كائن أعمال', 'Business Object', [ATTR_OWNER, ATTR_CLASSIFICATION]],
  ['contract', 'business', 'Contract', 'عقد', 'Contract', [ATTR_OWNER, ATTR_VENDOR, ATTR_COST, ATTR_TARGET_DATE]],
  ['product', 'business', 'Product', 'منتج', 'Product', [ATTR_OWNER, ATTR_LIFECYCLE]],
  // Application (8)
  ['application_component', 'application', 'Application component', 'مكوّن تطبيقي', 'Application Component', [ATTR_OWNER, ATTR_LIFECYCLE, ATTR_CRITICALITY_APP, ATTR_COST, ATTR_VENDOR, ATTR_SOURCING, ATTR_VERSION, ATTR_COMPLIANCE, ATTR_APP_CATEGORY, ATTR_APP_STATUS]],
  ['application_collaboration', 'application', 'Application collaboration', 'تعاون تطبيقي', 'Application Collaboration', [ATTR_OWNER]],
  ['application_interface', 'application', 'Application interface', 'واجهة تكامل', 'Application Interface', [ATTR_OWNER, ATTR_LIFECYCLE]],
  ['application_function', 'application', 'Application function', 'وظيفة تطبيقية', 'Application Function', [ATTR_OWNER]],
  ['application_process', 'application', 'Application process', 'عملية تطبيقية', 'Application Process', [ATTR_OWNER]],
  ['application_event', 'application', 'Application event', 'حدث تطبيقي', 'Application Event', [ATTR_OWNER]],
  ['application_service', 'application', 'Application service', 'خدمة تطبيقية', 'Application Service', [ATTR_OWNER, ATTR_LIFECYCLE]],
  ['data_object', 'data', 'Data object', 'كيان بيانات', 'Data Object', [ATTR_OWNER, ATTR_CLASSIFICATION, ATTR_SOURCING, ATTR_CLASS_LEVEL]],
  ['data_attribute', 'data', 'Data attribute', 'سمة بيانات', null, [ATTR_OWNER, ATTR_DATA_TYPE, ATTR_CLASS_LEVEL]],
  ['data_store', 'data', 'Data store', 'مخزن بيانات', 'Data Store', [ATTR_OWNER, ATTR_LIFECYCLE, ATTR_CLASSIFICATION, ATTR_SOURCING]],
  ['data_domain', 'data', 'Data domain', 'مجال بيانات', 'Data Domain', [ATTR_OWNER, ATTR_CLASSIFICATION]],
  // Technology (10)
  ['node', 'technology', 'Node', 'عقدة', 'Node', [...IT, ATTR_VENDOR]],
  ['device', 'technology', 'Device', 'جهاز', 'Device', [...IT, ATTR_VENDOR]],
  ['system_software', 'technology', 'System software', 'برمجية نظام', 'System Software', [...IT, ATTR_VENDOR, ATTR_SOURCING, ATTR_VERSION]],
  ['technology_interface', 'technology', 'Technology interface', 'واجهة تقنية', 'Technology Interface', [ATTR_OWNER]],
  ['path', 'technology', 'Path', 'مسار اتصال', 'Path', [ATTR_OWNER]],
  ['communication_network', 'technology', 'Communication network', 'شبكة اتصالات', 'Communication Network', [ATTR_OWNER, ATTR_LIFECYCLE]],
  ['technology_function', 'technology', 'Technology function', 'وظيفة تقنية', 'Technology Function', [ATTR_OWNER]],
  ['technology_process', 'technology', 'Technology process', 'عملية تقنية', 'Technology Process', [ATTR_OWNER]],
  ['technology_service', 'technology', 'Technology service', 'خدمة تقنية', 'Technology Service', [ATTR_OWNER, ATTR_LIFECYCLE]],
  ['artifact', 'technology', 'Artifact', 'أثر تقني', 'Artifact', [ATTR_OWNER, ATTR_VERSION]],
  // Physical (3)
  ['equipment', 'technology', 'Equipment', 'معدّات', 'Equipment', [ATTR_OWNER, ATTR_COST]],
  ['facility', 'technology', 'Facility', 'منشأة', 'Facility', [ATTR_OWNER, ATTR_COST]],
  ['distribution_network', 'technology', 'Distribution network', 'شبكة توزيع', 'Distribution Network', [ATTR_OWNER]],
  // Implementation and migration (5)
  ['work_package', 'implementation', 'Work package', 'حزمة عمل', 'Work Package', [ATTR_OWNER, ATTR_PRIORITY, ATTR_TARGET_DATE, ATTR_COST]],
  ['deliverable', 'implementation', 'Deliverable', 'مخرَج', 'Deliverable', [ATTR_OWNER, ATTR_TARGET_DATE]],
  ['implementation_event', 'implementation', 'Implementation event', 'حدث تنفيذي', 'Implementation Event', [ATTR_OWNER, ATTR_TARGET_DATE]],
  ['plateau', 'implementation', 'Plateau', 'مرحلة انتقالية', 'Plateau', [ATTR_OWNER, ATTR_TARGET_DATE]],
  ['gap', 'implementation', 'Gap', 'فجوة', 'Gap', [ATTR_OWNER, ATTR_PRIORITY]],
  ['improvement_opportunity', 'implementation', 'Improvement opportunity', 'فرصة تحسين', null, [ATTR_OWNER, ATTR_IMPACT, ATTR_FEASIBILITY, ATTR_PRIORITY]],
  // Composite and organization (3)
  ['location', 'other', 'Location', 'موقع', 'Location', [ATTR_OWNER]],
  ['grouping', 'other', 'Grouping', 'تجميع', 'Grouping', [ATTR_OWNER]],
  ['organization_unit', 'other', 'Organization unit', 'وحدة تنظيمية', null, [ATTR_OWNER]],
];

export const OBJECT_TYPES: ObjectTypeDef[] = rows.map(([key, layer, en, ar, archimate, attributes]) => ({
  key,
  layer,
  en,
  ar,
  archimate,
  attributes,
}));

export const OBJECT_TYPE_KEYS = new Set(OBJECT_TYPES.map((t) => t.key));
export const BASIC_ATTRIBUTES = BASIC;
