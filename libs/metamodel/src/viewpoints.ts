import { Layer, ViewpointDef } from './types';

type Origin = ViewpointDef['origin'];
type Domain = Layer | 'cross';

const BUS = ['business_actor', 'business_role', 'business_process', 'business_service', 'business_object'];
const APP = ['application_component', 'application_service', 'application_interface', 'data_object'];
const TECH = ['node', 'device', 'system_software', 'technology_service', 'communication_network', 'artifact'];
const MOT = ['stakeholder', 'driver', 'assessment', 'goal', 'outcome', 'principle', 'requirement', 'constraint'];
const IMPL = ['work_package', 'deliverable', 'plateau', 'gap', 'implementation_event'];

const vp = (key: string, en: string, ar: string, domain: Domain, origin: Origin, types: string[]): ViewpointDef => ({
  key,
  en,
  ar,
  domain,
  origin,
  types,
});

export const VIEWPOINTS: ViewpointDef[] = [
  // ArchiMate viewpoints (25)
  vp('organization', 'Organization', 'الهيكل التنظيمي', 'business', 'archimate', ['organization_unit', 'business_actor', 'business_role', 'location']),
  vp('business_process_cooperation', 'Business process cooperation', 'تعاون عمليات الأعمال', 'business', 'archimate', ['business_process', 'business_event', 'business_actor', 'business_service', 'application_component']),
  vp('product', 'Product', 'المنتجات', 'business', 'archimate', ['product', 'business_service', 'contract', 'application_service', 'value']),
  vp('application_cooperation', 'Application cooperation', 'تعاون التطبيقات', 'application', 'archimate', ['application_component', 'application_interface', 'application_collaboration', 'data_object', 'location']),
  vp('application_usage', 'Application usage', 'استخدام التطبيقات', 'application', 'archimate', ['business_actor', 'business_process', 'application_component', 'application_service', 'data_object']),
  vp('technology_usage', 'Technology usage', 'استخدام التقنية', 'technology', 'archimate', ['application_component', 'technology_service', 'node', 'system_software', 'artifact']),
  vp('technology', 'Technology', 'البنية التقنية', 'technology', 'archimate', TECH),
  vp('information_structure', 'Information structure', 'هيكل المعلومات', 'application', 'archimate', ['business_object', 'data_object', 'artifact']),
  vp('service_realization', 'Service realization', 'تحقيق الخدمات', 'business', 'archimate', ['business_service', 'business_process', 'application_service', 'application_component', 'technology_service']),
  vp('physical', 'Physical', 'المنظور المادي', 'technology', 'archimate', ['equipment', 'facility', 'distribution_network', 'node', 'location']),
  vp('layered', 'Layered', 'منظور الطبقات', 'cross', 'archimate', [...BUS, ...APP, ...TECH]),
  vp('stakeholder', 'Stakeholder', 'أصحاب المصلحة', 'motivation', 'archimate', ['stakeholder', 'driver', 'assessment', 'goal']),
  vp('goal_realization', 'Goal realization', 'تحقيق الأهداف', 'motivation', 'archimate', ['goal', 'outcome', 'principle', 'requirement', 'constraint']),
  vp('goal_contribution', 'Goal contribution', 'مساهمة الأهداف', 'motivation', 'archimate', ['goal', 'outcome', 'principle', 'requirement']),
  vp('principles', 'Principles', 'المبادئ', 'motivation', 'archimate', ['principle', 'goal', 'requirement', 'constraint']),
  vp('requirements_realization', 'Requirements realization', 'تحقيق المتطلبات', 'motivation', 'archimate', ['requirement', 'constraint', 'goal', 'business_process', 'application_component']),
  vp('motivation', 'Motivation', 'منظور الدوافع', 'motivation', 'archimate', MOT),
  vp('strategy', 'Strategy', 'الاستراتيجية', 'strategy', 'archimate', ['capability', 'resource', 'course_of_action', 'value_stream', 'outcome']),
  vp('capability_map', 'Capability map', 'خريطة القدرات', 'strategy', 'archimate', ['capability', 'resource', 'application_component']),
  vp('value_stream', 'Value stream', 'سلسلة القيمة', 'strategy', 'archimate', ['value_stream', 'capability', 'stakeholder', 'value']),
  vp('outcome_realization', 'Outcome realization', 'تحقيق النتائج', 'strategy', 'archimate', ['outcome', 'goal', 'capability', 'course_of_action', 'work_package']),
  vp('resource_map', 'Resource map', 'خريطة الموارد', 'strategy', 'archimate', ['resource', 'capability', 'course_of_action']),
  vp('project', 'Project', 'المشاريع', 'implementation', 'archimate', ['work_package', 'deliverable', 'business_actor', 'goal']),
  vp('migration', 'Migration', 'الانتقال', 'implementation', 'archimate', ['plateau', 'gap', 'work_package', 'deliverable']),
  vp('implementation_migration', 'Implementation and migration', 'التنفيذ والانتقال', 'implementation', 'archimate', IMPL),
  // TOGAF catalogs, matrices and diagrams (26)
  vp('business_footprint', 'Business footprint', 'بصمة الأعمال', 'business', 'togaf', ['goal', 'organization_unit', 'business_function', 'business_service', 'application_component']),
  vp('business_service_information', 'Business service / information', 'خدمة الأعمال والمعلومات', 'business', 'togaf', ['business_service', 'business_object', 'business_actor']),
  vp('functional_decomposition', 'Functional decomposition', 'التحليل الوظيفي', 'business', 'togaf', ['business_function', 'capability', 'business_process']),
  vp('product_lifecycle', 'Product lifecycle', 'دورة حياة المنتج', 'business', 'togaf', ['product', 'business_event', 'business_process']),
  vp('goal_objective_service', 'Goal / objective / service', 'الهدف والغاية والخدمة', 'business', 'togaf', ['goal', 'outcome', 'business_service']),
  vp('business_use_case', 'Business use case', 'حالة استخدام الأعمال', 'business', 'togaf', ['business_actor', 'business_role', 'business_service', 'business_process']),
  vp('organization_decomposition', 'Organization decomposition', 'تحليل الوحدات التنظيمية', 'business', 'togaf', ['organization_unit', 'business_actor', 'business_role', 'location']),
  vp('process_flow', 'Process flow', 'تدفق العمليات', 'business', 'togaf', ['business_process', 'business_event', 'business_role', 'business_object']),
  vp('events', 'Events', 'الأحداث', 'business', 'togaf', ['business_event', 'application_event', 'business_process']),
  vp('data_entity_business_function', 'Data entity / business function matrix', 'مصفوفة الكيانات ووظائف الأعمال', 'application', 'togaf', ['data_object', 'business_function', 'business_object']),
  vp('application_interaction_matrix', 'Application interaction matrix', 'مصفوفة تفاعل التطبيقات', 'application', 'togaf', ['application_component', 'application_interface']),
  vp('application_communication', 'Application communication', 'اتصال التطبيقات', 'application', 'togaf', ['application_component', 'application_interface', 'data_object', 'application_service']),
  vp('application_user_location', 'Application and user location', 'مواقع التطبيقات والمستخدمين', 'application', 'togaf', ['application_component', 'business_actor', 'location']),
  vp('application_migration', 'Application migration', 'ترحيل التطبيقات', 'application', 'togaf', ['application_component', 'plateau', 'work_package']),
  vp('software_distribution', 'Software distribution', 'توزيع البرمجيات', 'application', 'togaf', ['application_component', 'node', 'artifact', 'location']),
  vp('environments_locations', 'Environments and locations', 'البيئات والمواقع', 'technology', 'togaf', ['node', 'location', 'communication_network']),
  vp('platform_decomposition', 'Platform decomposition', 'تحليل المنصات', 'technology', 'togaf', ['node', 'device', 'system_software', 'technology_service']),
  vp('processing', 'Processing', 'المعالجة', 'technology', 'togaf', ['application_component', 'node', 'technology_process', 'technology_function']),
  vp('networked_computing_hardware', 'Networked computing / hardware', 'عتاد الحوسبة الشبكية', 'technology', 'togaf', ['node', 'device', 'communication_network', 'path']),
  vp('network_communications', 'Network and communications', 'الشبكات والاتصالات', 'technology', 'togaf', ['communication_network', 'path', 'node', 'technology_interface']),
  vp('data_dissemination', 'Data dissemination', 'نشر البيانات', 'application', 'togaf', ['data_object', 'application_component', 'node']),
  vp('data_security', 'Data security', 'أمن البيانات', 'application', 'togaf', ['data_object', 'business_actor', 'business_role', 'principle']),
  vp('data_migration', 'Data migration', 'ترحيل البيانات', 'application', 'togaf', ['data_object', 'application_component', 'work_package']),
  vp('data_lifecycle', 'Data lifecycle', 'دورة حياة البيانات', 'application', 'togaf', ['data_object', 'business_process', 'business_event']),
  vp('conceptual_data', 'Conceptual data', 'البيانات المفاهيمية', 'application', 'togaf', ['business_object', 'data_object']),
  vp('logical_data', 'Logical data', 'البيانات المنطقية', 'application', 'togaf', ['data_object', 'artifact', 'application_component']),
  // NORA-aligned catalogue views (16)
  vp('strategic_objectives', 'Strategic objectives', 'الأهداف الاستراتيجية', 'motivation', 'nora', ['goal', 'outcome', 'course_of_action', 'capability']),
  vp('principles_compliance', 'Principles compliance', 'الالتزام بالمبادئ', 'motivation', 'nora', ['principle', 'application_component', 'requirement']),
  vp('requirements_catalogue', 'Requirements catalogue', 'فهرس المتطلبات', 'motivation', 'nora', ['requirement', 'constraint', 'principle', 'stakeholder']),
  vp('gap_analysis', 'Gap analysis', 'تحليل الفجوات', 'implementation', 'nora', ['gap', 'plateau', 'work_package', 'capability']),
  vp('kpi_alignment', 'Performance indicators alignment', 'ربط مؤشرات الأداء', 'motivation', 'nora', ['goal', 'outcome', 'assessment']),
  vp('service_catalogue', 'Service catalogue', 'فهرس الخدمات', 'business', 'nora', ['business_service', 'application_service', 'business_actor']),
  vp('application_portfolio', 'Application portfolio', 'محفظة التطبيقات', 'application', 'nora', ['application_component', 'application_service', 'business_function']),
  vp('technology_portfolio', 'Technology portfolio', 'محفظة التقنية', 'technology', 'nora', ['node', 'device', 'system_software', 'technology_service']),
  vp('application_lifecycle', 'Application lifecycle', 'دورة حياة التطبيقات', 'application', 'nora', ['application_component', 'plateau', 'work_package']),
  vp('interface_catalogue', 'Integration interface catalogue', 'فهرس واجهات التكامل', 'application', 'nora', ['application_interface', 'application_component', 'data_object']),
  vp('data_ownership', 'Data ownership', 'ملكية البيانات', 'application', 'nora', ['data_object', 'organization_unit', 'business_role']),
  vp('capability_application_matrix', 'Capability / application matrix', 'مصفوفة القدرات والتطبيقات', 'cross', 'nora', ['capability', 'application_component']),
  vp('service_application_matrix', 'Service / application matrix', 'مصفوفة الخدمات والتطبيقات', 'cross', 'nora', ['business_service', 'application_component']),
  vp('roadmap', 'Roadmap', 'خارطة الطريق', 'implementation', 'nora', ['plateau', 'work_package', 'gap', 'deliverable']),
  vp('operating_model', 'Operating model', 'النموذج التشغيلي', 'business', 'nora', ['organization_unit', 'business_process', 'business_role', 'location']),
  vp('security_architecture', 'Security architecture', 'البنية الأمنية', 'cross', 'nora', ['principle', 'requirement', 'application_component', 'node', 'data_object']),
];

/**
 * The 12 viewpoints offered when a new diagram is created, in the order they are listed. They are the ones an enterprise
 * architecture office uses most: the ArchiMate overview views (layered, organization, process cooperation, service realization,
 * application cooperation, technology, motivation), the capability map, the two portfolio and integration views that government
 * architecture frameworks (NORA, TOGAF) ask for, the information structure and the roadmap. The full catalogue stays in the
 * metamodel; existing diagrams keep their viewpoint.
 */
export const TOP_VIEWPOINT_KEYS: string[] = [
  'layered',
  'organization',
  'business_process_cooperation',
  'capability_map',
  'service_realization',
  'application_cooperation',
  'application_portfolio',
  'application_communication',
  'information_structure',
  'technology',
  'motivation',
  'roadmap',
];
