// The strategy, motivation, implementation, data and service content of the corporation: the layers that the first samples left
// empty. It joins what Rayat and the financial design already hold (their elements are referred to by `ref`, never repeated), and
// it ties the strategic elements to the systems, so that a goal can be followed down to the system that serves it.
// Like the other samples it is a working draft built from the corporation's public mission and the design documents, not a
// verified inventory: every element says so in its description and its owner must confirm it. Elements of the template types
// (government service, indicator, risk, digital initiative ...) are created only when the organization has applied the template.
import { RObj } from './org-rayat';

const ASSUMED = ' (مسوّدة عمل مبنية على رسالة المؤسسة ووثائق التصميم: تحتاج تأكيد المالك.)';
const o = (ref: string, type: string, en: string, ar: string, description: string, unit?: string, attrs: Record<string, unknown> = {}): RObj => ({ ref, type, en, ar, description: description + ASSUMED, unit, attrs });

const DT = 'tvtc-424'; // digital transformation
const EAO = 'tvtc-x-eao'; // enterprise architecture office
const CYBER = 'tvtc-446';
const TRAINEE = 'tvtc-30';
const FINANCE = 'tvtc-9046';
const IT = 'tvtc-58';
const PLANNING = 'tvtc-x-planning';
const PMO = 'tvtc-397';
const FUND = 'tvtc-x-fund';

export const STRAT_OBJECTS: RObj[] = [
  // ---- motivation: who wants what, and why
  o('st_trainees', 'stakeholder', 'Trainees and graduates', 'المتدربون والخريجون', 'المستفيد الأول من التدريب: يريد خدمة رقمية سريعة وشهادة معترفاً بها ومكافأة تصل في موعدها.', TRAINEE),
  o('st_employers', 'stakeholder', 'Employers and the labour market', 'أصحاب العمل وسوق العمل', 'يريدون خريجاً جاهزاً للعمل بمهارات مطلوبة.', PLANNING),
  o('st_board', 'stakeholder', 'Board of the corporation', 'مجلس إدارة المؤسسة', 'يعتمد الاستراتيجية والميزانية ويتابع الأداء.', PLANNING),
  o('st_dga', 'stakeholder', 'Digital Government Authority', 'هيئة الحكومة الرقمية', 'جهة خارجية تقيس نضج التحول الرقمي وتحدد المعايير.', DT),
  o('st_mof', 'stakeholder', 'Ministry of Finance', 'وزارة المالية', 'جهة خارجية تعتمد الميزانية وتستقبل الحسابات عبر منصة اعتماد.', FINANCE),
  o('dr_vision', 'driver', 'Vision 2030 digital transformation', 'التحول الرقمي في رؤية 2030', 'توجه وطني يلزم الجهات بخدمات رقمية متكاملة.', DT),
  o('dr_market', 'driver', 'Labour market alignment', 'مواءمة المخرجات مع سوق العمل', 'حاجة لربط البرامج التدريبية بما يطلبه السوق.', PLANNING),
  o('dr_efficiency', 'driver', 'Spending efficiency', 'كفاءة الإنفاق', 'ضغط لضبط الصرف وربطه بالميزانية والنتائج.', FINANCE),
  o('dr_security', 'driver', 'Data protection and cybersecurity', 'حماية البيانات والأمن السيبراني', 'التزام بضوابط الأمن السيبراني ونظام حماية البيانات الشخصية.', CYBER),
  o('as_integration', 'assessment', 'Integration maturity today', 'نضج التكامل بين الأنظمة اليوم', 'تقييم الوضع الراهن: بعض الأنظمة تتبادل البيانات بربط مباشر لا عبر طبقة موحدة.', EAO),
  o('go_digital', 'goal', 'Raise the share of digital services', 'رفع نسبة الخدمات الرقمية', 'تقديم أغلب خدمات المتدرب والموظف رقمياً.', DT, { target_date: '2028-12-31' }),
  o('go_employ', 'goal', 'Improve trainee employability', 'رفع جاهزية المتدرب للتوظيف', 'ربط التدريب بالسوق وتتبع مسار الخريج.', PLANNING, { target_date: '2028-12-31' }),
  o('go_finance', 'goal', 'One source of financial truth', 'مصدر واحد للحقيقة المالية', 'كل حركة مالية تسجَّل مرة واحدة في النظام المالي.', FINANCE, { target_date: '2027-12-31' }),
  o('go_integrate', 'goal', 'Integrate systems through one layer', 'تكامل الأنظمة عبر طبقة واحدة', 'لا يقرأ نظام قاعدة نظام آخر، والتبادل عبر طبقة التكامل.', EAO, { target_date: '2027-12-31' }),
  o('oc_pay', 'outcome', 'Trainee rewards paid within five days', 'صرف مكافأة المتدرب خلال خمسة أيام', 'نتيجة قابلة للقياس لتكامل رايات والنظام المالي.', FUND),
  o('oc_services', 'outcome', 'Most services requested online', 'أغلب الخدمات تُطلب إلكترونياً', 'نتيجة رفع الخدمات الرقمية.', DT),
  o('pr_truth', 'principle', 'Single source of truth', 'مصدر واحد للحقيقة', 'لكل بيانات مصدر واحد معتمد.', EAO),
  o('pr_gateway', 'principle', 'Exchange only through the integration layer', 'التبادل عبر طبقة التكامل فقط', 'لا ربط مباشر بين قواعد الأنظمة.', EAO),
  o('pr_reuse', 'principle', 'Reuse before building', 'أعد الاستخدام قبل البناء', 'لا يُبنى نظام جديد قبل فحص ما هو قائم.', EAO),
  o('pr_security', 'principle', 'Security by design', 'الأمن من التصميم', 'الأمن يدخل في التصميم لا بعد التنفيذ.', CYBER),
  o('rq_budget', 'requirement', 'Block spending without available budget', 'منع الصرف بلا موازنة متوفرة', 'لا يُنفَّذ صرف قبل التحقق من توفر البند.', FINANCE),
  o('rq_post', 'requirement', 'Every financial movement posts an entry', 'كل حركة مالية تُرحَّل بقيد', 'لا حركة مالية خارج قيد في النظام المالي.', FINANCE),
  o('rq_audit', 'requirement', 'Audit trail for every change', 'سجل تدقيق لكل تغيير', 'يُسجَّل كل تغيير ومن أجراه ومتى.', CYBER),
  o('rq_arabic', 'requirement', 'Arabic-first interface', 'واجهة عربية أولاً', 'الواجهات عربية مع دعم الإنجليزية.', DT),
  o('cn_residency', 'constraint', 'Personal data stays inside the Kingdom', 'البيانات الشخصية تبقى داخل المملكة', 'قيد على الاستضافة والنقل.', CYBER),
  o('cn_procurement', 'constraint', 'Government procurement rules', 'ضوابط المشتريات الحكومية', 'شراء الحلول يخضع لنظام المنافسات والمشتريات.', FINANCE),
  // ---- strategy
  o('ca_gateway', 'course_of_action', 'Build the integration layer first', 'بناء طبقة التكامل أولاً', 'خط عمل: توحيد التبادل قبل توسيع الأنظمة.', EAO),
  // ---- implementation and migration, with dates that feed the roadmap
  o('pl_2026', 'plateau', 'Baseline 2026', 'الوضع الراهن 2026', 'الأنظمة كما هي: رايات والموارد البشرية والنظام المالي بربط مباشر في بعضها.', EAO, { target_date: '2026-12-31' }),
  o('pl_2027', 'plateau', 'Transition 2027', 'مرحلة الانتقال 2027', 'طبقة التكامل قائمة وتنتقل إليها الأنظمة المالية.', EAO, { target_date: '2027-12-31' }),
  o('pl_2028', 'plateau', 'Target 2028', 'الوضع المستهدف 2028', 'كل الأنظمة تتبادل عبر الطبقة الموحدة والخدمات رقمية.', EAO, { target_date: '2028-12-31' }),
  o('wp_gateway', 'work_package', 'Integration layer (API gateway) project', 'مشروع طبقة التكامل (بوابة الواجهات)', 'بناء بوابة موحدة وتوثيق واجهات كل علاقة في مصفوفة التكامل.', PMO, { target_date: '2027-06-30' }),
  o('wp_rewards', 'work_package', 'Move trainee rewards to the integration layer', 'نقل مكافآت المتدربين إلى طبقة التكامل', 'ربط رايات بالنظام المالي عبر الواجهات بدل الملفات.', FUND, { target_date: '2027-03-31' }),
  o('wp_assets', 'work_package', 'Fixed assets system', 'نظام الأصول الثابتة', 'بناء النظام المقترح لتسجيل الأصول واحتساب إهلاكها.', FINANCE, { target_date: '2028-06-30' }),
  o('wp_data', 'work_package', 'Data catalogue and ownership programme', 'برنامج فهرس البيانات والملكية', 'توثيق مخازن البيانات ومجالاتها وملاكها وتصنيفها.', EAO, { target_date: '2027-09-30' }),
  o('dl_apis', 'deliverable', 'Documented integration APIs', 'واجهات التكامل الموثقة', 'مخرج مشروع طبقة التكامل.', PMO, { target_date: '2027-06-30' }),
  o('dl_catalogue', 'deliverable', 'Data catalogue', 'فهرس البيانات', 'مخرج برنامج فهرس البيانات.', EAO, { target_date: '2027-09-30' }),
  o('gp_integration', 'gap', 'No common integration layer', 'غياب طبقة تكامل موحدة', 'الفجوة بين الوضع الراهن والمستهدف في التبادل بين الأنظمة.', EAO),
  o('gp_catalogue', 'gap', 'No data catalogue or data owners', 'غياب فهرس البيانات وملاكها', 'لا مرجع يبين أين البيانات ومن يملكها.', EAO),
  o('ev_golive', 'implementation_event', 'Integration layer goes live', 'تشغيل طبقة التكامل', 'حدث تنفيذي: بدء استقبال أول الرسائل عبر البوابة.', PMO, { target_date: '2027-06-30' }),
  // ---- data architecture (the data layer)
  o('dd_trainee', 'data_domain', 'Trainee data', 'بيانات المتدربين', 'مجال يضم ملف المتدرب والقبول والدرجات والمستحقات.', TRAINEE, { classification: 'confidential' }),
  o('dd_finance', 'data_domain', 'Financial data', 'البيانات المالية', 'مجال يضم القيود والموازنات والمدفوعات والالتزامات.', FINANCE, { classification: 'confidential' }),
  o('dd_hr', 'data_domain', 'Employee data', 'بيانات الموظفين', 'مجال يضم بيانات الموظفين والرواتب.', 'tvtc-422', { classification: 'confidential' }),
  o('ds_banner', 'data_store', 'Student information database', 'قاعدة بيانات المعلومات الطلابية', 'مخزن بيانات رايات.', IT, { classification: 'confidential', lifecycle: 'active', sourcing: 'local_application' }),
  o('ds_finance', 'data_store', 'Central financial database', 'قاعدة البيانات المالية المركزية', 'مخزن بيانات النظام المالي.', FINANCE, { classification: 'confidential', lifecycle: 'active', sourcing: 'local_application' }),
  o('ds_hr', 'data_store', 'HR database', 'قاعدة بيانات الموارد البشرية', 'مخزن بيانات نظام الموارد البشرية.', 'tvtc-422', { classification: 'confidential', lifecycle: 'active', sourcing: 'local_application' }),
  // ---- government services, indicators and risks (created when the template is applied)
  o('gs_enroll', 'government_service', 'Online enrolment', 'التسجيل والقبول إلكترونياً', 'خدمة المتدرب لطلب القبول ومتابعته.', TRAINEE, { service_code: 'GS-01', sla_days: 5 }),
  o('gs_reward', 'government_service', 'Trainee reward request', 'طلب مكافأة المتدرب', 'خدمة صرف المكافأة الشهرية للمتدرب.', FUND, { service_code: 'GS-02', sla_days: 5 }),
  o('gs_cert', 'government_service', 'Certificate issuance', 'إصدار الشهادات', 'خدمة إصدار الشهادة وإفادة التخرج.', TRAINEE, { service_code: 'GS-03', sla_days: 3 }),
  o('ch_portal', 'service_channel', 'Trainee portal', 'بوابة المتدرب', 'القناة الإلكترونية الرئيسية للخدمات.', DT),
  o('ch_app', 'service_channel', 'Mobile application', 'التطبيق الجوال', 'قناة الجوال للخدمات.', DT),
  o('bs_trainee', 'beneficiary_segment', 'Trainees', 'المتدربون', 'فئة المستفيدين من خدمات التدريب.', TRAINEE),
  o('bs_graduate', 'beneficiary_segment', 'Graduates', 'الخريجون', 'فئة المستفيدين بعد التخرج.', TRAINEE),
  o('kp_digital', 'kpi', 'Share of digital services', 'نسبة الخدمات الرقمية', 'مؤشر قياس الهدف: الخدمات الرقمية إلى إجمالي الخدمات.', DT, { target_value: 80 }),
  o('kp_pay', 'kpi', 'Days to pay a trainee reward', 'أيام صرف مكافأة المتدرب', 'مؤشر قياس زمن الصرف بعد الاعتماد.', FUND, { target_value: 5 }),
  o('rk_direct', 'risk', 'Direct links between system databases', 'الربط المباشر بين قواعد الأنظمة', 'خطر: تعطل نظام يعطل غيره، وتغيير في قاعدة يكسر نظاماً آخر.', EAO, { severity: 'high' }),
  o('rk_owner', 'risk', 'Data without a named owner', 'بيانات بلا مالك معروف', 'خطر: لا مسؤول عن جودة البيانات وتصنيفها.', EAO, { severity: 'medium' }),
  o('si_enroll', 'digital_initiative', 'Unified trainee services', 'خدمات المتدرب الموحدة', 'مبادرة لدمج خدمات المتدرب في بوابة واحدة.', DT, { budget: 0 }),
  o('sl_portal', 'service_level_agreement', 'Trainee portal availability', 'توافر بوابة المتدرب', 'اتفاقية تضمن توافر البوابة في أوقات التسجيل.', IT, { availability: 99.5 }),
];

type Rel = [relation: string, from: string, to: string];

export const STRAT_RELS: Rel[] = [
  // motivation
  ['influence', 'st_trainees', 'dr_market'],
  ['influence', 'st_employers', 'dr_market'],
  ['influence', 'st_board', 'dr_efficiency'],
  ['influence', 'st_dga', 'dr_vision'],
  ['influence', 'st_mof', 'dr_efficiency'],
  ['association', 'st_dga', 'as_integration'],
  ['association', 'as_integration', 'dr_vision'],
  ['influence', 'dr_vision', 'go_digital'],
  ['influence', 'dr_market', 'go_employ'],
  ['influence', 'dr_efficiency', 'go_finance'],
  ['influence', 'dr_security', 'go_integrate'],
  ['influence', 'go_integrate', 'go_digital'],
  ['influence', 'go_finance', 'go_integrate'],
  ['realization', 'oc_pay', 'go_finance'],
  ['realization', 'oc_services', 'go_digital'],
  ['realization', 'cap_graduation', 'oc_services'],
  ['realization', 'cap_fees', 'oc_pay'],
  ['influence', 'ca_gateway', 'go_integrate'],
  ['influence', 'pr_truth', 'rq_post'],
  ['influence', 'pr_gateway', 'rq_audit'],
  ['influence', 'pr_security', 'rq_audit'],
  ['influence', 'pr_reuse', 'rq_arabic'],
  ['influence', 'cn_residency', 'rq_audit'],
  ['influence', 'cn_procurement', 'rq_budget'],
  ['realization', 'rq_budget', 'go_finance'],
  ['realization', 'rq_post', 'go_finance'],
  ['realization', 'rq_audit', 'go_integrate'],
  ['realization', 'rq_arabic', 'go_digital'],
  // requirements met by processes and systems
  ['realization', 'fp_budget', 'rq_budget'],
  ['realization', 'fp_post', 'rq_post'],
  ['realization', 'fin', 'rq_post'],
  ['realization', 'f_gateway', 'rq_audit'],
  ['realization', 'rayat', 'rq_arabic'],
  // implementation
  ['realization', 'wp_gateway', 'dl_apis'],
  ['realization', 'wp_data', 'dl_catalogue'],
  ['realization', 'dl_apis', 'pl_2027'],
  ['realization', 'dl_catalogue', 'pl_2027'],
  ['association', 'gp_integration', 'pl_2027'],
  ['association', 'gp_catalogue', 'pl_2027'],
  ['association', 'rq_audit', 'wp_gateway'],
  ['association', 'rq_budget', 'wp_rewards'],
  ['association', 'rq_post', 'wp_assets'],
  ['association', 'rq_arabic', 'wp_data'],
  ['triggering', 'ev_golive', 'wp_rewards'],
  ['aggregation', 'pl_2026', 'rayat'],
  ['aggregation', 'pl_2026', 'hr'],
  ['aggregation', 'pl_2026', 'fin'],
  ['aggregation', 'pl_2027', 'f_gateway'],
  ['aggregation', 'pl_2028', 'f_assets'],
  ['aggregation', 'pl_2028', 'cap_reporting'],
  // data
  ['aggregation', 'dd_finance', 'fd_payroll'],
  ['aggregation', 'dd_finance', 'fd_reward'],
  ['aggregation', 'dd_hr', 'fd_overtime'],
  ['aggregation', 'ds_finance', 'fd_payroll'],
  ['aggregation', 'ds_finance', 'fd_deduction'],
  ['aggregation', 'ds_hr', 'fd_overtime'],
  ['access', 'rayat', 'ds_banner'],
  ['access', 'fin', 'ds_finance'],
  ['access', 'hr', 'ds_hr'],
  ['association', 'dd_trainee', 'bo_trainee'],
  ['association', 'dd_finance', 'bo_trainee'],
  ['association', 'dd_hr', 'bo_trainee'],
  // template types
  ['realization', 'fp_trainee_pay', 'gs_reward'],
  ['serving', 'gs_enroll', 'bs_trainee'],
  ['serving', 'gs_reward', 'bs_trainee'],
  ['serving', 'gs_cert', 'bs_graduate'],
  ['serving', 'ch_portal', 'bs_trainee'],
  ['serving', 'ch_app', 'bs_trainee'],
  ['association', 'gs_enroll', 'ch_portal'],
  ['association', 'gs_reward', 'ch_app'],
  ['association', 'kp_digital', 'go_digital'],
  ['association', 'kp_pay', 'go_finance'],
  ['influence', 'rk_direct', 'go_integrate'],
  ['influence', 'rk_owner', 'go_integrate'],
  ['association', 'rk_direct', 'rayat'],
  ['association', 'rk_direct', 'fin'],
  ['influence', 'si_enroll', 'go_digital'],
  ['association', 'si_enroll', 'wp_gateway'],
  ['association', 'sl_portal', 'fs_gateway'],
];

export const STRAT_DIAGRAMS: { name: string; viewpoint: string; description: string; refs: string[] }[] = [
  {
    name: 'من الدوافع إلى الأهداف والمتطلبات',
    viewpoint: 'motivation',
    description: 'أصحاب المصلحة والدوافع والأهداف والمبادئ والمتطلبات والقيود، وكيف تتصل بالنتائج المرجوة.',
    refs: ['st_trainees', 'st_employers', 'st_board', 'st_dga', 'st_mof', 'dr_vision', 'dr_market', 'dr_efficiency', 'dr_security', 'go_digital', 'go_employ', 'go_finance', 'go_integrate', 'pr_truth', 'pr_gateway', 'rq_budget', 'rq_post', 'rq_audit', 'cn_residency'],
  },
  {
    name: 'خارطة الانتقال 2026 إلى 2028',
    viewpoint: 'roadmap',
    description: 'الوضع الراهن والانتقال والمستهدف، وحزم العمل والمخرجات والفجوات التي تربط بينها.',
    refs: ['pl_2026', 'pl_2027', 'pl_2028', 'wp_gateway', 'wp_rewards', 'wp_assets', 'wp_data', 'dl_apis', 'dl_catalogue', 'gp_integration', 'gp_catalogue', 'ev_golive', 'f_gateway', 'f_assets'],
  },
  {
    name: 'بنية البيانات: المجالات والمخازن والكيانات',
    viewpoint: 'information_structure',
    description: 'مجالات البيانات ومخازنها ومالكوها والأنظمة التي تصل إليها.',
    refs: ['dd_trainee', 'dd_finance', 'dd_hr', 'ds_banner', 'ds_finance', 'ds_hr', 'bo_trainee', 'rayat', 'fin', 'hr'],
  },
];
