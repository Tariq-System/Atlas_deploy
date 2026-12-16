// The financial system of the corporation and the systems around it, after the design document of the Digital Transformation
// Office (2GAF method): one core financial system, the systems that send it entries, the budget system that feeds back, the
// integration layer and the external parties.
// The document is a reference design, not a verified inventory: every element it introduces says so in its description and must be
// confirmed by its owner. What Rayat already holds is NOT repeated: the references below that have no `f` prefix (`rayat`, `hr`,
// `fin`, `sadad`, `fm`, `bf_finance`, `as_posting`, `do_account` ...) are the Rayat sample elements, so a click on the financial
// system, on Rayat or on the HR system shows the links of both samples.
import { RObj } from './org-rayat';

const ASSUMED = ' (افتراض من وثيقة تصميم النظام المالي: يحتاج تأكيد المالك.)';
const o = (ref: string, type: string, en: string, ar: string, description: string, unit?: string, attrs: Record<string, unknown> = {}): RObj => ({ ref, type, en, ar, description: description + ASSUMED, unit, attrs });

/** The system that Rayat already holds under this name: its description is replaced by the full one of the design document. */
export const FIN_CORE_DESCRIPTION =
  'النظام المحوري ومصدر الحقيقة المالية للمؤسسة: دليل الحسابات، القيود اليومية والترحيل، الحسابات الدائنة والمدينة، الموازنة ومراكز التكلفة، الأصول الثابتة والتقارير المالية. ' +
  'تستقبل منه كل الأنظمة قيودها: لا تُسجَّل حركة مالية إلا بقيد فيه. يتصل بوزارة المالية (اعتماد) وبالبنوك وسداد. ' +
  'الاتجاه ملزم: لا يقرأ نظام قاعدة نظام آخر مباشرة، والتبادل عبر طبقة التكامل فقط.';

const PEOPLE = 'tvtc-422'; // human resources
const FUND = 'tvtc-x-fund'; // trainees fund
const FINANCE = 'tvtc-9046';
const PLANNING = 'tvtc-x-planning';
const PMO = 'tvtc-397';
const COMMUNITY = 'tvtc-53';
const IT = 'tvtc-58';

export const FIN_OBJECTS: RObj[] = [
  // ---- applications around the financial system
  o('f_rewards', 'application_component', 'Employee rewards system', 'نظام مكافآت الموظفين', 'المكافآت التشجيعية ومكافآت التميز والإتقان للموظفين: يستقبل تأكيد الاستحقاق من الموارد البشرية ويرسل سندات الصرف إلى النظام المالي. (غير مكافآت المتدربين، وهي مكوّن في رايات.)', PEOPLE, { lifecycle: 'active', criticality: 'medium' }),
  o('f_deduct', 'application_component', 'Deductions system', 'نظام الحسميات', 'السلف والغياب بدون عذر والتعويضات والحسميات القضائية والانضباطية: يحسب نسبة الحسم من الراتب ويرسل ملف الحسميات الشهري للنظام المالي.', PEOPLE, { lifecycle: 'active', criticality: 'medium' }),
  o('f_overtime', 'application_component', 'Overtime system', 'نظام خارج الدوام', 'طلبات العمل الإضافي واعتمادها واحتساب الساعات وسعر الساعة من الراتب الأساسي، ثم يرسل المستحقات المعتمدة إلى النظام المالي.', PEOPLE, { lifecycle: 'active', criticality: 'medium' }),
  o('f_community', 'application_component', 'Community service system', 'نظام خدمة المجتمع', 'الدورات المجانية والمجتمعية والشراكات والمستفيدون، ويرسل تكاليف تنفيذ البرامج إلى النظام المالي.', COMMUNITY, { lifecycle: 'active', criticality: 'medium' }),
  o('f_national', 'application_component', 'National participation system', 'نظام المشاركات الوطنية', 'مشاركة المؤسسة في المعارض والفعاليات الوطنية (اليوم الوطني وملتقيات التوظيف والمعارض التقنية) وتكاليفها.', COMMUNITY, { lifecycle: 'active', criticality: 'low' }),
  o('f_petty', 'application_component', 'Petty cash system', 'نظام مصروفات النثرية', 'العهد النقدية النثرية: فتح العهدة والصرف والتسوية الدورية والتسييل، وتطبق عليه ضوابط السقف المالي.', FINANCE, { lifecycle: 'active', criticality: 'medium' }),
  o('f_contracts', 'application_component', 'Contracts and tenders system', 'نظام العقود والمناقصات', 'دورة المناقصة من الإعلان إلى الترسية ثم إدارة العقد (مستخلصات ودفعات وضمانات وتغييرات).', FINANCE, { lifecycle: 'active', criticality: 'high' }),
  o('f_projects', 'application_component', 'Projects system', 'نظام المشاريع', 'المشاريع الإنشائية والتشغيلية: النطاق والجدول الزمني ونسب الإنجاز والتغييرات، ويرسل مستخلصات الإنجاز.', PMO, { lifecycle: 'active', criticality: 'high' }),
  o('f_procure', 'application_component', 'Procurement and warehouses system', 'نظام المشتريات والمستودعات', 'طلبات الشراء وأوامر الشراء والاستلام والمخزون والجرد، ويربط أوامر الشراء بالتزامات مالية.', FINANCE, { lifecycle: 'active', criticality: 'high' }),
  o('f_budget', 'application_component', 'Budget and financial planning system', 'نظام الميزانيات والتخطيط المالي', 'إعداد الموازنة السنوية وتوزيعها على الإدارات والمراكز والاعتمادات والتحويلات ومتابعة الأداء المالي. يوزع الاعتمادات على الأنظمة ويراقب الالتزامات والصرف الفعلي القادم من النظام المالي.', PLANNING, { lifecycle: 'active', criticality: 'high' }),
  o('f_assets', 'application_component', 'Fixed assets system', 'نظام الأصول الثابتة', 'نظام إضافي مقترح (القسم 7 من الوثيقة): يسجل الأصول ويحتسب إهلاكها ويستقبل تكلفة المستلم من المشتريات، ويرسل قيود الإهلاك إلى النظام المالي.', FINANCE, { lifecycle: 'planned', criticality: 'medium' }),
  o('f_gateway', 'application_component', 'Integration layer (API Gateway)', 'طبقة التكامل (بوابة الواجهات)', 'بوابة موحدة لكل تبادل بين الأنظمة، مع سجل تدقيق لكل استدعاء (الوقت والنظام والمستخدم والحمولة والحالة). لا وصول مباشر لقاعدة نظام آخر.', IT, { lifecycle: 'active', criticality: 'high' }),
  o('f_etimad', 'application_component', 'Etimad platform (Ministry of Finance)', 'منصة اعتماد (وزارة المالية)', 'نظام خارجي لوزارة المالية: الاعتماد والصرف الحكومي. مالك علاقة التكامل معه الإدارة العامة للشؤون المالية.', FINANCE, { lifecycle: 'active', criticality: 'high', vendor: 'وزارة المالية' }),
  o('f_banks', 'application_component', 'Banks and central bank payment channels', 'قنوات البنوك والبنك المركزي للمدفوعات', 'قنوات خارجية: تنفيذ الدفعات وكشوف الحساب. مالك علاقة التكامل معها الإدارة العامة للشؤون المالية.', FINANCE, { lifecycle: 'active', criticality: 'high', vendor: 'البنوك والبنك المركزي' }),
  // ---- components of the financial system
  o('f_coa', 'application_component', 'Chart of accounts', 'دليل الحسابات', 'دليل الحسابات الموحد الذي تُرحَّل إليه كل القيود.', FINANCE, { lifecycle: 'active' }),
  o('f_gl', 'application_component', 'Journal entries and general ledger', 'القيود اليومية ودفتر الأستاذ', 'توليد القيد من كل رسالة واردة وترحيله إلى دفتر الأستاذ العام.', FINANCE, { lifecycle: 'active' }),
  o('f_ap_ar', 'application_component', 'Payables and receivables', 'الحسابات الدائنة والمدينة', 'دورة المدفوعات والمقبوضات.', FINANCE, { lifecycle: 'active' }),
  o('f_cost', 'application_component', 'Budget control and cost centers', 'الموازنة ومراكز التكلفة', 'يطبق منع الصرف بدون توفر في الموازنة.', FINANCE, { lifecycle: 'active' }),
  o('f_reports', 'application_component', 'Financial reporting', 'التقارير المالية', 'الميزانية العمومية وقائمة الدخل والتدفقات النقدية، وتُبنى من قاعدة البيانات المالية المركزية فقط.', FINANCE, { lifecycle: 'active' }),
  // ---- components of Rayat that carry money to the financial system (Rayat is the "training system" of the design document)
  o('mod_rewards', 'application_component', 'Trainee and graduate rewards', 'مكافآت المتدربين والخريجين', 'مكوّن في رايات لمكافآت المتدربين والخريجين: يتحقق من الاستحقاق من بيانات المتدرب وحالته الأكاديمية، ويرسل سندات الصرف إلى النظام المالي. تديره إدارة صندوق المتدربين.', FUND, { lifecycle: 'active', criticality: 'high' }),
  o('mod_allowance', 'application_component', 'Trainee allowances (living and housing)', 'بدلات المتدربين (الإعاشة والسكن)', 'مكوّن في رايات يحتسب المستحقات الشهرية لبدل الإعاشة والسكن، ويرسل مطالباتها إلى النظام المالي.', FUND, { lifecycle: 'active', criticality: 'high' }),
  // ---- application services
  o('fs_budget', 'application_service', 'Budget availability service', 'خدمة توفر الموازنة', 'تجيب الأنظمة: هل يتوفر في بند الموازنة ما يغطي الصرف؟ يقدمها نظام الميزانيات.', PLANNING, { lifecycle: 'active' }),
  o('fs_commit', 'application_service', 'Commitments service', 'خدمة الالتزامات المالية', 'تسجيل الالتزامات الناتجة من أوامر الشراء والعقود في النظام المالي.', FINANCE, { lifecycle: 'active' }),
  o('fs_disburse', 'application_service', 'Disbursement service', 'خدمة الصرف', 'دورة الدفع: اعتماد ثم سداد ثم بنك.', FINANCE, { lifecycle: 'active' }),
  o('fs_actuals', 'application_service', 'Actual spending service', 'خدمة الصرف الفعلي', 'تغذية نظام الميزانيات بالصرف الفعلي والالتزامات.', FINANCE, { lifecycle: 'active' }),
  o('fs_payroll', 'application_service', 'Payroll file service', 'خدمة ملف الرواتب', 'ملف الرواتب الشهري: الراتب الأساسي والبدلات. يقدمها نظام الموارد البشرية.', PEOPLE, { lifecycle: 'active' }),
  o('fs_gateway', 'application_service', 'Integration API service', 'خدمة واجهات التكامل', 'واجهات موثقة لكل علاقة في مصفوفة التكامل.', IT, { lifecycle: 'active' }),
  // ---- business functions and processes
  o('bf_budget', 'business_function', 'Budgeting and financial planning', 'الميزانيات والتخطيط المالي', 'إعداد الموازنة وتوزيعها ومتابعة الأداء المالي.', PLANNING),
  o('bf_trainee_fund', 'business_function', 'Trainees fund', 'صندوق المتدربين', 'صرف المكافآت والمساعدات للمتدربين والخريجين.', FUND),
  o('bf_procurement', 'business_function', 'Procurement, contracts and tenders', 'المشتريات والعقود والمناقصات', 'الشراء والمناقصات وإدارة العقود والمستودعات.', FINANCE),
  o('bf_projects', 'business_function', 'Projects management', 'إدارة المشاريع', 'المشاريع الإنشائية والتشغيلية ومتابعة إنجازها.', PMO),
  o('fp_payroll', 'business_process', 'Run monthly payroll', 'إعداد الرواتب الشهرية', 'تجميع: راتب + مكافآت + إضافي - حسميات، ثم قيد الرواتب والصرف.', PEOPLE),
  o('fp_trainee_pay', 'business_process', 'Pay trainee rewards and allowances', 'صرف مكافآت وبدلات المتدربين', 'احتساب المستحقات الشهرية من رايات وإرسالها للنظام المالي للصرف.', FUND),
  o('fp_budget', 'business_process', 'Check budget availability', 'التحقق من توفر الموازنة', 'يفشل الصرف إذا لم يتوفر في الموازنة، باستثناء الاعتمادات الاستثنائية الموثقة.', PLANNING),
  o('fp_post', 'business_process', 'Post the journal entry', 'توليد القيد وترحيله', 'تحويل الملف الوارد إلى قيد قياسي (المرجع والمبلغ ومدين/دائن ومركز التكلفة وبند الموازنة والدليل المحاسبي) وترحيله.', FINANCE),
  o('fp_pay', 'business_process', 'Payment cycle', 'دورة الدفع', 'اعتماد ثم سداد ثم بنك.', FINANCE),
  o('fp_report', 'business_process', 'Produce financial reports', 'إعداد التقارير المالية', 'تقارير موحدة من قاعدة البيانات المالية المركزية، وتغذية نظام الميزانيات.', FINANCE),
  o('fp_procure', 'business_process', 'Purchase and commit', 'الشراء والالتزام', 'أمر الشراء يولد التزاماً مالياً يُخصم من التوفر.', FINANCE),
  o('fp_contract_pay', 'business_process', 'Pay contract claims', 'صرف مستخلصات العقود', 'مستخلص أو دفعة مستحقة يُرسل للنظام المالي للصرف.', FINANCE),
  o('fp_petty', 'business_process', 'Settle petty cash', 'تسوية العهد النثرية', 'تجديد العهدة وإرسال التسويات والسندات.', FINANCE),
  o('fr_prepare', 'business_role', 'Preparer', 'معدّ', 'المستوى الأول من صلاحيات الاعتماد.', FINANCE),
  o('fr_review', 'business_role', 'Reviewer', 'مراجع', 'المستوى الثاني من صلاحيات الاعتماد.', FINANCE),
  o('fr_approve', 'business_role', 'Approver', 'معتمد', 'المستوى الثالث من صلاحيات الاعتماد.', FINANCE),
  // ---- data
  o('fd_journal', 'data_object', 'Journal entry', 'القيد المحاسبي', 'القيد القياسي: رقم المرجع والمبلغ ومدين/دائن ومركز التكلفة وبند الموازنة والحساب.', FINANCE, { classification: 'confidential' }),
  o('fd_glaccount', 'data_object', 'General ledger account', 'حساب الأستاذ', 'حساب في الدليل المحاسبي.', FINANCE, { classification: 'internal' }),
  o('fd_costcenter', 'data_object', 'Cost center', 'مركز التكلفة', 'يربط الصرف بالإدارة المسؤولة.', FINANCE, { classification: 'internal' }),
  o('fd_payroll', 'data_object', 'Payroll run', 'مسير الرواتب', 'مسير الشهر لكل الموظفين.', PEOPLE, { classification: 'confidential' }),
  o('fd_reward', 'data_object', 'Reward voucher', 'سند صرف مكافأة', 'سند صرف مكافأة موظف.', PEOPLE, { classification: 'confidential' }),
  o('fd_deduction', 'data_object', 'Deduction item', 'بند حسم', 'سلفة أو غياب أو تعويض أو حسم قضائي أو انضباطي.', PEOPLE, { classification: 'confidential' }),
  o('fd_overtime', 'data_object', 'Overtime claim', 'مستحق عمل إضافي', 'الساعات المعتمدة وسعر الساعة.', PEOPLE, { classification: 'confidential' }),
  o('fd_trainee_reward', 'data_object', 'Trainee reward entitlement', 'استحقاق مكافأة المتدرب', 'المكافأة المستحقة للمتدرب أو الخريج.', FUND, { classification: 'confidential' }),
  o('fd_allowance', 'data_object', 'Trainee allowance claim', 'مطالبة بدل المتدرب', 'بدل الإعاشة والسكن الشهري.', FUND, { classification: 'confidential' }),
  o('fd_budget', 'data_object', 'Budget', 'الموازنة', 'الموازنة السنوية المعتمدة.', PLANNING, { classification: 'internal' }),
  o('fd_allocation', 'data_object', 'Budget allocation', 'الاعتماد', 'ما يوزع من الموازنة على إدارة أو مركز أو نظام.', PLANNING, { classification: 'internal' }),
  o('fd_commitment', 'data_object', 'Financial commitment', 'الالتزام المالي', 'ما حُجز من الاعتماد لأمر شراء أو عقد.', FINANCE, { classification: 'internal' }),
  o('fd_purchase_order', 'data_object', 'Purchase order', 'أمر الشراء', 'أمر شراء مرتبط بالتزام.', FINANCE, { classification: 'internal' }),
  o('fd_procure_contract', 'data_object', 'Procurement contract', 'عقد المناقصة', 'العقد الذي رست به المناقصة.', FINANCE, { classification: 'internal' }),
  o('fd_invoice', 'data_object', 'Invoice and progress claim', 'الفاتورة والمستخلص', 'ما يولده العقد للصرف.', FINANCE, { classification: 'internal' }),
  o('fd_project', 'data_object', 'Project record', 'سجل المشروع', 'نطاق المشروع وجدوله ونسبة إنجازه.', PMO, { classification: 'internal' }),
  o('fd_petty', 'data_object', 'Petty cash settlement', 'تسوية العهدة', 'سندات العهدة وتسويتها.', FINANCE, { classification: 'internal' }),
  o('fd_asset', 'data_object', 'Fixed asset', 'أصل ثابت', 'أصل مسجل وإهلاكه.', FINANCE, { classification: 'internal' }),
  o('fd_program_cost', 'data_object', 'Program cost claim', 'مطالبة تكلفة برنامج', 'تكاليف البرامج المجتمعية والمشاركات الوطنية.', COMMUNITY, { classification: 'internal' }),
  o('fd_audit', 'data_object', 'Integration audit log', 'سجل تدقيق التكامل', 'الوقت والنظام والمستخدم والحمولة والحالة لكل استدعاء.', IT, { classification: 'confidential' }),
  // ---- technology
  o('f_findb', 'node', 'Central financial database', 'قاعدة البيانات المالية المركزية', 'مصدر الحقيقة لكل الأرقام: القيود والدليل والمدفوعات والمقبوضات. التقارير المالية تُبنى منها وحدها. لكل نظام فرعي قاعدته الخاصة التي لا يقرؤها غيره.', IT, { lifecycle: 'active', criticality: 'high' }),
  o('f_ts_findb', 'technology_service', 'Financial database service', 'خدمة قاعدة البيانات المالية', 'تخدم النظام المالي.', IT),
];

type Rel = [relation: string, from: string, to: string];

const SENDERS = ['f_rewards', 'f_deduct', 'f_overtime', 'f_community', 'f_national', 'f_contracts', 'f_projects', 'f_procure', 'f_assets', 'mod_rewards', 'mod_allowance'];

export const FIN_RELS: Rel[] = [
  // the components of the financial system
  ...['f_coa', 'f_gl', 'f_ap_ar', 'f_cost', 'f_reports'].map((c): Rel => ['composition', 'fin', c]),
  ['composition', 'rayat', 'mod_rewards'],
  ['composition', 'rayat', 'mod_allowance'],
  // services
  ['realization', 'f_budget', 'fs_budget'],
  ['realization', 'fin', 'fs_commit'],
  ['realization', 'fin', 'fs_disburse'],
  ['realization', 'fin', 'fs_actuals'],
  ['realization', 'hr', 'fs_payroll'],
  ['realization', 'f_gateway', 'fs_gateway'],
  ['serving', 'fs_budget', 'fin'],
  ['serving', 'fs_budget', 'f_contracts'],
  ['serving', 'fs_budget', 'f_procure'],
  ['serving', 'fs_budget', 'fp_budget'],
  ['serving', 'fs_commit', 'fp_procure'],
  ['serving', 'fs_disburse', 'fp_pay'],
  ['serving', 'fs_disburse', 'bf_finance'],
  ['serving', 'fs_actuals', 'f_budget'],
  ['serving', 'fs_actuals', 'bf_budget'],
  ['serving', 'fs_payroll', 'fin'],
  ['serving', 'fs_payroll', 'fp_payroll'],
  ['serving', 'as_posting', 'fp_post'],
  ['serving', 'as_posting', 'fp_payroll'],
  ['serving', 'as_posting', 'fp_contract_pay'],
  ['serving', 'as_posting', 'fp_trainee_pay'],
  ['serving', 'fs_gateway', 'fin'],
  // functions
  ['serving', 'fs_budget', 'bf_budget'],
  ['serving', 'as_posting', 'bf_trainee_fund'],
  ['serving', 'as_posting', 'bf_procurement'],
  ['serving', 'as_posting', 'bf_projects'],
  // 2GAF rule: every financial movement ends in a journal entry in the financial system
  ...SENDERS.map((s): Rel => ['flow', s, 'fin']),
  ['flow', 'hr', 'fin'], // monthly payroll file
  ['flow', 'hr', 'f_rewards'],
  ['flow', 'hr', 'f_deduct'],
  ['flow', 'hr', 'f_overtime'],
  ['flow', 'rayat', 'mod_rewards'], // the trainee data decide the entitlement
  ['flow', 'rayat', 'mod_allowance'],
  ['flow', 'f_petty', 'fin'],
  ['flow', 'fin', 'f_petty'],
  // budgets: credits out to the systems, actual spending back
  ['flow', 'f_budget', 'fin'],
  ['flow', 'fin', 'f_budget'],
  ['flow', 'f_budget', 'f_contracts'],
  ['flow', 'f_budget', 'f_procure'],
  ['flow', 'f_budget', 'f_projects'],
  ['flow', 'f_budget', 'f_community'],
  ['flow', 'f_budget', 'f_national'],
  ['flow', 'f_budget', 'rayat'],
  // contracts, projects and procurement
  ['flow', 'f_contracts', 'f_projects'],
  ['flow', 'f_contracts', 'f_procure'],
  ['flow', 'f_procure', 'f_assets'],
  // external parties
  ['flow', 'fin', 'f_etimad'],
  ['flow', 'f_etimad', 'fin'],
  ['flow', 'fin', 'f_banks'],
  ['flow', 'f_banks', 'fin'],
  ['flow', 'sadad', 'fin'],
  ['flow', 'fin', 'bi'],
  // the integration layer carries every exchange (the chains below stand for the exchanges in both directions)
  ['serving', 'fs_gateway', 'f_budget'],
  ['serving', 'fs_gateway', 'hr'],
  ['serving', 'fs_gateway', 'rayat'],
  ['serving', 'fs_gateway', 'f_contracts'],
  ['serving', 'fs_gateway', 'f_procure'],
  ['serving', 'fs_gateway', 'f_projects'],
  // processes: from the event to the entry and the report (document 6.2)
  ['triggering', 'fp_payroll', 'fp_budget'],
  ['triggering', 'fp_trainee_pay', 'fp_budget'],
  ['triggering', 'fp_procure', 'fp_budget'],
  ['triggering', 'fp_contract_pay', 'fp_budget'],
  ['triggering', 'fp_petty', 'fp_budget'],
  ['triggering', 'fp_budget', 'fp_post'],
  ['triggering', 'fp_post', 'fp_pay'],
  ['triggering', 'fp_pay', 'fp_report'],
  ['assignment', 'fr_prepare', 'fp_post'],
  ['assignment', 'fr_review', 'fp_post'],
  ['assignment', 'fr_approve', 'fp_pay'],
  ['assignment', 'unit:tvtc-422', 'bf_hr'],
  ['assignment', 'unit:tvtc-x-fund', 'bf_trainee_fund'],
  ['assignment', 'unit:tvtc-x-planning', 'bf_budget'],
  ['assignment', 'unit:tvtc-397', 'bf_projects'],
  ['assignment', 'unit:tvtc-9046', 'bf_procurement'],
  // data
  ['access', 'fin', 'fd_journal'],
  ['access', 'fin', 'fd_glaccount'],
  ['access', 'fin', 'fd_costcenter'],
  ['access', 'f_coa', 'fd_glaccount'],
  ['access', 'f_gl', 'fd_journal'],
  ['access', 'f_cost', 'fd_costcenter'],
  ['access', 'hr', 'fd_payroll'],
  ['access', 'f_rewards', 'fd_reward'],
  ['access', 'f_deduct', 'fd_deduction'],
  ['access', 'f_overtime', 'fd_overtime'],
  ['access', 'mod_rewards', 'fd_trainee_reward'],
  ['access', 'mod_rewards', 'do_trainee'],
  ['access', 'mod_allowance', 'fd_allowance'],
  ['access', 'mod_allowance', 'do_trainee'],
  ['access', 'f_budget', 'fd_budget'],
  ['access', 'f_budget', 'fd_allocation'],
  ['access', 'f_procure', 'fd_purchase_order'],
  ['access', 'f_procure', 'fd_commitment'],
  ['access', 'f_contracts', 'fd_procure_contract'],
  ['access', 'f_contracts', 'fd_invoice'],
  ['access', 'f_projects', 'fd_project'],
  ['access', 'f_petty', 'fd_petty'],
  ['access', 'f_assets', 'fd_asset'],
  ['access', 'f_community', 'fd_program_cost'],
  ['access', 'f_national', 'fd_program_cost'],
  ['access', 'f_gateway', 'fd_audit'],
  ['access', 'fin', 'fd_commitment'],
  ['access', 'fin', 'fd_invoice'],
  ['access', 'fin', 'fd_payroll'],
  ['access', 'fin', 'do_remuneration'],
  // associations of the entities (the simplified ERD of the document)
  ['association', 'fd_payroll', 'fd_reward'],
  ['association', 'fd_payroll', 'fd_deduction'],
  ['association', 'fd_payroll', 'fd_overtime'],
  ['association', 'fd_payroll', 'fd_journal'],
  ['association', 'fd_budget', 'fd_allocation'],
  ['association', 'fd_allocation', 'fd_commitment'],
  ['association', 'fd_purchase_order', 'fd_commitment'],
  ['association', 'fd_procure_contract', 'fd_invoice'],
  ['association', 'fd_invoice', 'fd_journal'],
  ['association', 'fd_project', 'fd_procure_contract'],
  ['association', 'fd_petty', 'fd_journal'],
  ['association', 'fd_journal', 'fd_glaccount'],
  ['association', 'fd_journal', 'fd_costcenter'],
  ['association', 'fd_trainee_reward', 'do_trainee'],
  ['association', 'fd_allowance', 'do_trainee'],
  ['association', 'fd_trainee_reward', 'fd_journal'],
  ['association', 'fd_allowance', 'fd_journal'],
  ['association', 'fd_program_cost', 'fd_journal'],
  ['association', 'fd_reward', 'do_employee'],
  ['association', 'fd_asset', 'fd_journal'],
  // technology
  ['realization', 'f_findb', 'f_ts_findb'],
  ['serving', 'f_ts_findb', 'fin'],
];

export const FIN_DIAGRAMS: { name: string; viewpoint: string; description: string; refs: string[] }[] = [
  {
    name: 'النظام المالي: مشهد التكامل مع الأنظمة',
    viewpoint: 'application_communication',
    description: 'النظام المالي المحوري والأنظمة التي ترسل إليه قيودها واتجاه كل تبادل، مع رايات والموارد البشرية والميزانيات والجهات الخارجية. اضغط على نظام لإبراز ما يتصل به.',
    refs: ['fin', 'rayat', 'mod_rewards', 'mod_allowance', 'hr', 'f_rewards', 'f_deduct', 'f_overtime', 'f_community', 'f_national', 'f_petty', 'f_contracts', 'f_projects', 'f_procure', 'f_budget', 'f_assets', 'f_gateway', 'f_etimad', 'f_banks', 'sadad', 'bi'],
  },
  {
    name: 'مسار الرواتب والمستحقات',
    viewpoint: 'layered',
    description: 'من الموارد البشرية إلى المكافآت والحسميات والعمل الإضافي، ثم تجميعها في النظام المالي: راتب + مكافآت + إضافي - حسميات.',
    refs: ['unit:tvtc-422', 'bf_hr', 'fp_payroll', 'hr', 'f_rewards', 'f_deduct', 'f_overtime', 'fin', 'fs_payroll', 'as_posting', 'fd_payroll', 'fd_reward', 'fd_deduction', 'fd_overtime', 'fd_journal', 'do_employee', 'do_remuneration'],
  },
  {
    name: 'من الحدث التشغيلي إلى القيد والتقرير',
    viewpoint: 'process_flow',
    description: 'التحقق من توفر الموازنة، ثم القيد والترحيل، ثم دورة الدفع والتقارير، بمستويات الإعداد والمراجعة والاعتماد.',
    refs: ['fp_payroll', 'fp_trainee_pay', 'fp_procure', 'fp_contract_pay', 'fp_petty', 'fp_budget', 'fp_post', 'fp_pay', 'fp_report', 'fr_prepare', 'fr_review', 'fr_approve', 'fs_budget', 'as_posting', 'fs_disburse'],
  },
  {
    name: 'الموازنة والعقود والمشتريات والمشاريع',
    viewpoint: 'layered',
    description: 'كيف تتدفق الاعتمادات من نظام الميزانيات، وكيف تعود الالتزامات والصرف الفعلي: العقود والمشتريات والمشاريع والمالي.',
    refs: ['unit:tvtc-x-planning', 'unit:tvtc-397', 'f_budget', 'f_contracts', 'f_procure', 'f_projects', 'f_assets', 'fin', 'fs_budget', 'fs_commit', 'fs_actuals', 'fd_budget', 'fd_allocation', 'fd_commitment', 'fd_purchase_order', 'fd_procure_contract', 'fd_invoice', 'fd_project', 'fd_asset'],
  },
  {
    name: 'مكافآت وبدلات المتدربين بين رايات والنظام المالي',
    viewpoint: 'layered',
    description: 'مكوّنا المكافآت والبدلات في رايات، وبيانات المتدرب التي تحدد الاستحقاق، وإدارة صندوق المتدربين المالكة، وصولاً إلى القيد في النظام المالي.',
    refs: ['unit:tvtc-x-fund', 'bf_trainee_fund', 'fp_trainee_pay', 'rayat', 'mod_rewards', 'mod_allowance', 'fin', 'f_budget', 'as_posting', 'as_payment', 'sadad', 'fd_trainee_reward', 'fd_allowance', 'fd_journal', 'do_trainee', 'do_account'],
  },
  {
    name: 'كيانات النظام المالي وعلاقاتها',
    viewpoint: 'information_structure',
    description: 'الكيانات الأساسية للنظام المالي والارتباطات بينها: المسير والموازنة والعقد والفاتورة والقيد والحساب.',
    refs: ['fd_payroll', 'fd_reward', 'fd_deduction', 'fd_overtime', 'fd_budget', 'fd_allocation', 'fd_commitment', 'fd_purchase_order', 'fd_procure_contract', 'fd_invoice', 'fd_project', 'fd_petty', 'fd_journal', 'fd_glaccount', 'fd_costcenter', 'fd_trainee_reward', 'fd_allowance', 'fd_asset', 'fd_program_cost', 'fd_audit'],
  },
];
