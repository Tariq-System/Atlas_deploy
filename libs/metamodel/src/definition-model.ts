import { DefinitionComponentDef, Layer } from './types';

const c = (key: string, en: string, ar: string, domain: Layer, types: string[]): DefinitionComponentDef => ({
  key,
  en,
  ar,
  domain,
  types,
});

/** The 45 components of the definition model (content metamodel), grouped by architecture domain. */
export const DEFINITION_COMPONENTS: DefinitionComponentDef[] = [
  // Motivation (8)
  c('driver', 'Driver', 'الدافع', 'motivation', ['driver']),
  c('goal', 'Goal', 'الهدف', 'motivation', ['goal']),
  c('outcome', 'Outcome', 'النتيجة', 'motivation', ['outcome']),
  c('principle', 'Principle', 'المبدأ', 'motivation', ['principle']),
  c('requirement_constraint', 'Requirement and constraint', 'المتطلب والقيد', 'motivation', ['requirement', 'constraint']),
  c('stakeholder', 'Stakeholder', 'صاحب المصلحة', 'motivation', ['stakeholder']),
  c('assessment', 'Assessment', 'التقييم', 'motivation', ['assessment']),
  c('value_meaning', 'Value and meaning', 'القيمة والمعنى', 'motivation', ['value', 'meaning']),
  // Strategy (4)
  c('capability', 'Capability', 'القدرة', 'strategy', ['capability']),
  c('value_stream', 'Value stream', 'سلسلة القيمة', 'strategy', ['value_stream']),
  c('resource', 'Resource', 'المورد', 'strategy', ['resource']),
  c('course_of_action', 'Course of action', 'مسار العمل', 'strategy', ['course_of_action']),
  // Business (13)
  c('organization_unit', 'Organization unit', 'الوحدة التنظيمية', 'business', ['organization_unit']),
  c('business_actor', 'Business actor', 'فاعل الأعمال', 'business', ['business_actor']),
  c('business_role', 'Business role', 'دور الأعمال', 'business', ['business_role']),
  c('business_collaboration', 'Collaboration and interaction', 'التعاون والتفاعل', 'business', ['business_collaboration', 'business_interaction']),
  c('business_function', 'Business function', 'وظيفة الأعمال', 'business', ['business_function']),
  c('business_process', 'Business process', 'عملية الأعمال', 'business', ['business_process']),
  c('business_event', 'Business event', 'حدث الأعمال', 'business', ['business_event']),
  c('business_service', 'Business service', 'خدمة الأعمال', 'business', ['business_service']),
  c('beneficiary_journey', 'Beneficiary journey', 'رحلة المستفيد', 'business', ['beneficiary_journey', 'journey_stage']),
  c('business_interface', 'Business interface', 'واجهة الأعمال', 'business', ['business_interface']),
  c('product', 'Product', 'المنتج', 'business', ['product']),
  c('contract', 'Contract', 'العقد', 'business', ['contract']),
  c('business_information', 'Business information', 'معلومات الأعمال', 'business', ['business_object']),
  c('location_grouping', 'Location and grouping', 'الموقع والتجميع', 'other', ['location', 'grouping']),
  // Application (6)
  c('application_component', 'Application component', 'المكوّن التطبيقي', 'application', ['application_component']),
  c('application_collaboration', 'Application collaboration', 'التعاون التطبيقي', 'application', ['application_collaboration']),
  c('application_service', 'Application service', 'الخدمة التطبيقية', 'application', ['application_service']),
  c('application_interface', 'Integration interface', 'واجهة التكامل', 'application', ['application_interface']),
  c('application_behavior', 'Application behavior', 'السلوك التطبيقي', 'application', ['application_function', 'application_process', 'application_event']),
  c('data_entity', 'Data entity', 'كيان البيانات', 'data', ['data_object', 'data_attribute']),
  c('data_store', 'Data store', 'مخزن البيانات', 'data', ['data_store']),
  c('data_domain', 'Data domain', 'مجال البيانات', 'data', ['data_domain']),
  // Technology (7)
  c('node_device', 'Node and device', 'العقدة والجهاز', 'technology', ['node', 'device']),
  c('system_software', 'System software', 'برمجية النظام', 'technology', ['system_software']),
  c('technology_service', 'Technology service', 'الخدمة التقنية', 'technology', ['technology_service']),
  c('technology_interface', 'Technology interface', 'الواجهة التقنية', 'technology', ['technology_interface']),
  c('network_path', 'Network and path', 'الشبكة والمسار', 'technology', ['communication_network', 'path']),
  c('technology_behavior', 'Technology behavior', 'السلوك التقني', 'technology', ['technology_function', 'technology_process']),
  c('artifact', 'Artifact', 'الأثر التقني', 'technology', ['artifact']),
  // Physical (3)
  c('equipment', 'Equipment', 'المعدّات', 'technology', ['equipment']),
  c('facility', 'Facility', 'المنشأة', 'technology', ['facility']),
  c('distribution_network', 'Distribution network', 'شبكة التوزيع', 'technology', ['distribution_network']),
  // Implementation and migration (4)
  c('work_package_event', 'Work package and event', 'حزمة العمل والحدث', 'implementation', ['work_package', 'implementation_event']),
  c('deliverable', 'Deliverable', 'المخرَج', 'implementation', ['deliverable']),
  c('plateau', 'Plateau', 'المرحلة الانتقالية', 'implementation', ['plateau']),
  c('gap', 'Gap', 'الفجوة', 'implementation', ['gap', 'improvement_opportunity']),
];
