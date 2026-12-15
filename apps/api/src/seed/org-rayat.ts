// A worked example for the demonstration: the Rayat student information system of the corporation, the systems it
// exchanges data with, the capabilities and processes it supports, and the organization units that own them.
// Source: the Rayat description (confidence marks of the source: documented, statement, historical, inference).
// Items marked "inference" in their description are not in the source and must be confirmed by their owners.
export interface RObj {
  ref: string;
  type: string;
  en: string;
  ar: string;
  unit?: string; // owner: key of an organization unit
  attrs?: Record<string, unknown>;
  description: string;
}

const o = (ref: string, type: string, en: string, ar: string, description: string, unit?: string, attrs: Record<string, unknown> = {}): RObj => ({ ref, type, en, ar, description, unit, attrs });

export const RAYAT_OBJECTS: RObj[] = [
  // business functions, each assigned to the unit that performs it
  o('bf_trainee', 'business_function', 'Trainee affairs', 'شؤون المتدربين', 'القبول والتسجيل والتوجيه والخدمات الإلكترونية للمتدربين.', 'tvtc-30'),
  o('bf_trainer', 'business_function', 'Trainer affairs', 'شؤون المدربين', 'بيانات المدربين ونصابهم وتوزيعهم.', 'tvtc-29'),
  o('bf_finance', 'business_function', 'Financial affairs and collection', 'الشؤون المالية والتحصيل', 'احتساب الرسوم وتحصيلها وإدخال المدفوعات.', 'tvtc-9046'),
  o('bf_community', 'business_function', 'Community service and evening training', 'خدمة المجتمع والتدريب المسائي', 'مالك إجراءات الدفع والإعفاء والتقسيط والعقود والاسترداد للتدريب المسائي.', 'tvtc-53'),
  o('bf_hr', 'business_function', 'Human resources management', 'إدارة الموارد البشرية', 'بيانات الموظفين والمدربين الوظيفية.', 'tvtc-422'),
  o('bf_facilities', 'business_function', 'Facilities and halls management', 'إدارة المرافق والقاعات', 'المباني والقاعات والمعامل وإتاحتها للجداول.', 'tvtc-338'),
  o('bf_elearning', 'business_function', 'e-Learning', 'التدريب الإلكتروني', 'المقررات الإلكترونية والمحتوى الرقمي.', 'tvtc-23'),
  o('bf_it', 'business_function', 'Information technology services', 'خدمات تقنية المعلومات', 'تشغيل الأنظمة والبنية التقنية ودعمها.', 'tvtc-58'),
  // capabilities
  o('cap_admission', 'capability', 'Admission and registration', 'إدارة القبول والتسجيل', 'قدرة مستنتجة من وثائق رايات (استنتاج): تحتاج مصادقة مالك القدرة.', 'tvtc-30'),
  o('cap_sections', 'capability', 'Sections and schedules', 'إدارة الشعب والجداول', 'قدرة مستنتجة (استنتاج).', 'tvtc-30'),
  o('cap_attendance', 'capability', 'Attendance and deprivation', 'إدارة الحضور والحرمان', 'قدرة مستنتجة (استنتاج).', 'tvtc-29'),
  o('cap_grades', 'capability', 'Assessment and grades', 'إدارة التقييم والدرجات', 'قدرة مستنتجة (استنتاج).', 'tvtc-29'),
  o('cap_requests', 'capability', 'Requests and approvals', 'إدارة الطلبات والاعتمادات', 'قدرة مستنتجة (استنتاج).', 'tvtc-30'),
  o('cap_fees', 'capability', 'Fees and collection', 'إدارة الرسوم والتحصيل', 'قدرة مستنتجة (استنتاج).', 'tvtc-9046'),
  o('cap_graduation', 'capability', 'Certificates and graduation', 'إدارة الشهادات والتخرج', 'قدرة مستنتجة (استنتاج).', 'tvtc-30'),
  o('cap_reporting', 'capability', 'Reporting and analytics', 'إدارة التقارير والتحليلات', 'قدرة مستنتجة (استنتاج).', 'tvtc-8'),
  o('vs_trainee', 'value_stream', 'Trainee lifecycle', 'دورة حياة المتدرب', 'من القبول حتى التخرج.', 'tvtc-30'),
  // roles, processes and services
  o('role_trainee', 'business_role', 'Trainee', 'المتدرب', 'الفئة الأساسية التي يخدمها رايات.'),
  o('role_trainer', 'business_role', 'Trainer', 'المدرب', 'يدخل الحضور والدرجات عبر الويب.'),
  o('role_officer', 'business_role', 'Training unit officer', 'موظف الوحدة التدريبية', 'شؤون المتدربين وشؤون المدربين وخدمة المجتمع بالوحدة.'),
  o('bp_register', 'business_process', 'Register for courses', 'تسجيل المقررات', 'خدمة ذاتية أو عبر شاشات النظام.', 'tvtc-30'),
  o('bp_schedule', 'business_process', 'Build section schedules', 'إعداد جداول الشعب', 'فُصلت الجدولة عن التسجيل ولكل وحدة جداولها.', 'tvtc-30'),
  o('bp_attendance', 'business_process', 'Record attendance and absence', 'إدخال الحضور والغياب', 'يدخله المدرب مباشرة عبر الإنترنت.', 'tvtc-29'),
  o('bp_grades', 'business_process', 'Enter grades', 'رصد الدرجات', 'احتساب النهائي آلياً.', 'tvtc-29'),
  o('bp_request', 'business_process', 'Handle trainee request', 'معالجة طلبات المتدرب', 'طي قيد وانسحاب وتأجيل، بمسار اعتماد إلكتروني.', 'tvtc-30'),
  o('bp_collect', 'business_process', 'Collect fees', 'تحصيل الرسوم', 'دفع إلكتروني أو نقدي وتطبيقه على الحساب.', 'tvtc-9046'),
  o('bp_refund', 'business_process', 'Refund fees', 'استرداد الرسوم', 'وضع تمييز ثم مراجعة ثم وضع استرداد.', 'tvtc-9046'),
  o('bp_graduate', 'business_process', 'Graduate trainees', 'تخريج المتدربين', 'تخريج آلي وتصديق الشهادات بالباركود.', 'tvtc-30'),
  o('bs_registration', 'business_service', 'Course registration service', 'خدمة تسجيل المقررات', 'خدمة للمتدرب.', 'tvtc-30'),
  o('bs_payment', 'business_service', 'Fee payment service', 'خدمة سداد الرسوم', 'خدمة للمتدرب.', 'tvtc-9046'),
  o('bs_requests', 'business_service', 'Trainee e-requests service', 'خدمة الطلبات الإلكترونية للمتدرب', 'خدمة للمتدرب.', 'tvtc-30'),
  o('bs_trainer', 'business_service', 'Attendance and grades service for trainers', 'خدمة الحضور والدرجات للمدرب', 'خدمة للمدرب.', 'tvtc-29'),
  // applications
  o('rayat', 'application_component', 'Banner', 'رايات', 'نظام المعلومات الطلابي الموحد في المؤسسة: اسمه التقني Banner (منصة Ellucian، بنسخ XE و9) واسمه المعتمد في المؤسسة رايات، وهما نظام واحد. يخدم المتدرب والمدرب والموظف الإداري، وموقعه rayat.tvtc.gov.sa.', 'tvtc-30', { lifecycle: 'active', criticality: 'high', vendor: 'Ellucian', version: 'Banner 9' }),
  o('oss', 'application_component', 'OSS (One Stop Service)', 'خدمة النافذة الواحدة (OSS)', 'أداة تطوير الطلبات الإلكترونية دون المساس ببرمجة المنصة.', 'tvtc-30', { lifecycle: 'active', criticality: 'medium' }),
  o('mduu', 'application_component', 'MDUU (Mass Data Update Utility)', 'أداة التحديث الجماعي للبيانات (MDUU)', 'تحديث جماعي لسجلات المتدربين ينفذه مستخدم الوحدة.', 'tvtc-30', { lifecycle: 'active', criticality: 'medium' }),
  o('argos', 'application_component', 'Argos reporting', 'أرغوس للتقارير', 'إعداد تقارير رايات وتحديثها.', 'tvtc-30', { lifecycle: 'active', criticality: 'medium' }),
  o('mobile', 'application_component', 'Rayat mobile app', 'تطبيق رايات للجوال', 'متوفر على متجري Apple وGoogle.', 'tvtc-30', { lifecycle: 'active', criticality: 'medium' }),
  o('unitime', 'application_component', 'Uni Time', 'نظام الجدولة الآلية (Uni Time)', 'نظام خارجي لجداول الشعب. وفق إفادة في الأرشيف أُوقف العمل به لسوء الأداء بعد تجربة في 2020، فتحتاج حالته إلى تأكيد.', 'tvtc-30', { lifecycle: 'phasing_out', criticality: 'medium' }),
  o('blackboard', 'application_component', 'Blackboard LMS', 'نظام إدارة التعلم (بلاك بورد)', 'المقررات والدرجات، وهو داخل نطاق الربط مع رايات.', 'tvtc-23', { lifecycle: 'active', criticality: 'medium', vendor: 'Blackboard' }),
  o('ugate', 'application_component', 'ugate admission portal', 'بوابة القبول (ugate)', 'تمرر طلبات القبول إلى رايات (إفادة).', 'tvtc-30', { lifecycle: 'active', criticality: 'high' }),
  o('sadad', 'application_component', 'SADAD payment gateway', 'بوابة سداد للدفع', 'التحصيل الإلكتروني للرسوم عبر مصرف الراجحي (إفادة).', 'tvtc-9046', { lifecycle: 'active', criticality: 'high', vendor: 'مصرف الراجحي' }),
  o('hr', 'application_component', 'HR system', 'نظام الموارد البشرية', 'بيانات المدربين والموظفين. الربط به أولوية مؤكدة في محضر 2020.', 'tvtc-422', { lifecycle: 'active', criticality: 'high' }),
  o('fin', 'application_component', 'Financial system', 'النظام المالي', 'المدفوعات والمستخلصات والرموز المحاسبية. الربط تحت التنفيذ (إفادة).', 'tvtc-9046', { lifecycle: 'active', criticality: 'high' }),
  o('crm', 'application_component', 'CRM', 'نظام إدارة علاقات المستفيدين', 'مشروع مرتبط (إفادة).', 'tvtc-4', { lifecycle: 'active', criticality: 'medium' }),
  o('bi', 'application_component', 'BI platform (Masdar)', 'منصة ذكاء الأعمال (مصدر)', 'بيانات تحليلية (مذكورة في محضر 2020).', 'tvtc-58', { lifecycle: 'active', criticality: 'medium' }),
  o('ta', 'application_component', 'Training authority system', 'نظام هيئة التدريب', 'تكامل بيانات قائم مع تحديات جارية (محضر 2020).', 'tvtc-30', { lifecycle: 'active', criticality: 'medium' }),
  o('fm', 'application_component', 'Buildings management system', 'نظام إدارة المباني', 'نظام إدارة المباني والقاعات والمعامل ومالكه الإدارة العامة للمرافق. يرتبط برايات عند إنشاء الجداول وحجز القاعات: يعرض ما هو متاح منها ويستقبل طلبات الحجز.', 'tvtc-338', { lifecycle: 'active', criticality: 'medium' }),
  // application services
  o('as_registration', 'application_service', 'Registration service', 'خدمة التسجيل', 'يقدمها رايات (بانر).', 'tvtc-30', { lifecycle: 'active' }),
  o('as_requests', 'application_service', 'e-Requests service', 'خدمة الطلبات الإلكترونية', 'تقدمها OSS.', 'tvtc-30', { lifecycle: 'active' }),
  o('as_payment', 'application_service', 'Payment service', 'خدمة السداد', 'تقدمها رايات.', 'tvtc-9046', { lifecycle: 'active' }),
  o('as_reports', 'application_service', 'Reporting service', 'خدمة التقارير', 'يقدمها أرغوس.', 'tvtc-30', { lifecycle: 'active' }),
  o('as_posting', 'application_service', 'Financial posting service', 'خدمة القيد المالي', 'يقدمها النظام المالي.', 'tvtc-9046', { lifecycle: 'active' }),
  o('as_staff', 'application_service', 'Employee data service', 'خدمة بيانات الموظفين', 'يقدمها نظام الموارد البشرية.', 'tvtc-422', { lifecycle: 'active' }),
  o('as_rooms', 'application_service', 'Rooms and halls service', 'خدمة القاعات والمعامل', 'يقدمها نظام إدارة المباني: القاعات والمعامل المتاحة وحجزها للجداول.', 'tvtc-338', { lifecycle: 'active' }),
  o('as_lms', 'application_service', 'Learning service', 'خدمة التعلم الإلكتروني', 'يقدمها بلاك بورد.', 'tvtc-23', { lifecycle: 'active' }),
  // data
  o('do_trainee', 'data_object', 'Trainee record', 'سجل المتدرب', 'بيانات المتدرب الأساسية.', 'tvtc-30', { classification: 'confidential' }),
  o('do_account', 'data_object', 'Trainee financial account', 'الحساب المالي للمتدرب', 'الرسوم والمدفوعات والاسترداد.', 'tvtc-9046', { classification: 'confidential' }),
  o('do_registration', 'data_object', 'Course registration', 'تسجيل المقرر', 'ربط المتدرب بالشعبة.', 'tvtc-30', { classification: 'internal' }),
  o('do_grade', 'data_object', 'Grades', 'الدرجات', 'درجات التقييم والنهائي.', 'tvtc-29', { classification: 'confidential' }),
  o('do_attendance', 'data_object', 'Attendance', 'الحضور والغياب', 'الحضور والأعذار والحرمان.', 'tvtc-29', { classification: 'internal' }),
  o('do_section', 'data_object', 'Section and schedule', 'الشعبة والجدول', 'شعب المقررات وجداولها.', 'tvtc-30', { classification: 'internal' }),
  o('do_contract', 'data_object', 'Exemption and contract', 'الإعفاء والعقد', 'إعفاءات الرسوم والعقود مع المؤسسات.', 'tvtc-53', { classification: 'internal' }),
  o('do_trainer', 'data_object', 'Trainer record', 'سجل المدرب', 'بيانات المدرب ونصابه.', 'tvtc-29', { classification: 'confidential' }),
  // technology
  o('db', 'node', 'Central Rayat database', 'قاعدة بيانات رايات المركزية', 'قاعدة بيانات مركزية واحدة (طرفها Oracle). الطوبولوجيا والاعتماديات غير موثقة في المصدر.', 'tvtc-58', { lifecycle: 'active', criticality: 'high', vendor: 'Oracle' }),
  o('ts_db', 'technology_service', 'Database service', 'خدمة قاعدة البيانات', 'تخدم رايات.', 'tvtc-58'),
];

type Rel = [relation: string, from: string, to: string];

export const RAYAT_RELS: Rel[] = [
  // organization units perform the business functions
  ['assignment', 'unit:tvtc-30', 'bf_trainee'],
  ['assignment', 'unit:tvtc-29', 'bf_trainer'],
  ['assignment', 'unit:tvtc-9046', 'bf_finance'],
  ['assignment', 'unit:tvtc-53', 'bf_community'],
  ['assignment', 'unit:tvtc-422', 'bf_hr'],
  ['assignment', 'unit:tvtc-338', 'bf_facilities'],
  ['assignment', 'unit:tvtc-23', 'bf_elearning'],
  ['assignment', 'unit:tvtc-58', 'bf_it'],
  // capabilities and the value stream
  ...['cap_admission', 'cap_sections', 'cap_attendance', 'cap_grades', 'cap_requests', 'cap_fees', 'cap_graduation', 'cap_reporting'].map((c): Rel => ['association', c, 'vs_trainee']),
  // roles perform the processes
  ['assignment', 'role_trainee', 'bp_register'],
  ['assignment', 'role_trainee', 'bp_request'],
  ['assignment', 'role_trainer', 'bp_attendance'],
  ['assignment', 'role_trainer', 'bp_grades'],
  ['assignment', 'role_officer', 'bp_collect'],
  ['assignment', 'role_officer', 'bp_schedule'],
  ['assignment', 'role_officer', 'bp_refund'],
  ['assignment', 'role_officer', 'bp_graduate'],
  // process order
  ['triggering', 'bp_schedule', 'bp_register'],
  ['triggering', 'bp_register', 'bp_collect'],
  ['triggering', 'bp_request', 'bp_refund'],
  ['triggering', 'bp_attendance', 'bp_grades'],
  ['triggering', 'bp_grades', 'bp_graduate'],
  // processes realize business services, which serve the roles
  ['realization', 'bp_register', 'bs_registration'],
  ['realization', 'bp_collect', 'bs_payment'],
  ['realization', 'bp_request', 'bs_requests'],
  ['realization', 'bp_attendance', 'bs_trainer'],
  ['realization', 'bp_grades', 'bs_trainer'],
  ['serving', 'bs_registration', 'role_trainee'],
  ['serving', 'bs_payment', 'role_trainee'],
  ['serving', 'bs_requests', 'role_trainee'],
  ['serving', 'bs_trainer', 'role_trainer'],
  // Rayat (Banner) and the local tools built on it
  ['composition', 'rayat', 'oss'],
  ['composition', 'rayat', 'mduu'],
  ['composition', 'rayat', 'argos'],
  ['composition', 'rayat', 'mobile'],
  // application services
  ['realization', 'rayat', 'as_registration'],
  ['realization', 'oss', 'as_requests'],
  ['realization', 'rayat', 'as_payment'],
  ['realization', 'argos', 'as_reports'],
  ['realization', 'fin', 'as_posting'],
  ['realization', 'hr', 'as_staff'],
  ['realization', 'fm', 'as_rooms'],
  ['realization', 'blackboard', 'as_lms'],
  ['serving', 'as_registration', 'bp_register'],
  ['serving', 'as_registration', 'role_trainee'],
  ['serving', 'as_requests', 'bp_request'],
  ['serving', 'as_payment', 'bp_collect'],
  ['serving', 'as_payment', 'bf_finance'],
  ['serving', 'as_reports', 'bf_trainee'],
  ['serving', 'as_posting', 'bf_finance'],
  ['serving', 'as_staff', 'bf_hr'],
  ['serving', 'as_staff', 'bf_trainer'],
  ['serving', 'as_rooms', 'bf_facilities'],
  ['serving', 'as_rooms', 'unitime'],
  ['serving', 'as_lms', 'bf_elearning'],
  // data exchange between systems
  ['flow', 'ugate', 'rayat'],
  ['flow', 'sadad', 'rayat'],
  ['flow', 'hr', 'rayat'],
  ['flow', 'rayat', 'fin'],
  ['flow', 'rayat', 'blackboard'],
  ['flow', 'blackboard', 'rayat'],
  ['flow', 'rayat', 'unitime'],
  ['flow', 'unitime', 'rayat'],
  ['flow', 'fm', 'unitime'],
  ['flow', 'rayat', 'bi'],
  ['flow', 'rayat', 'ta'],
  ['flow', 'rayat', 'crm'],
  // data access
  ...['do_trainee', 'do_account', 'do_registration', 'do_grade', 'do_attendance', 'do_section', 'do_contract', 'do_trainer'].map((d): Rel => ['access', 'rayat', d]),
  ['access', 'mduu', 'do_trainee'],
  ['access', 'argos', 'do_trainee'],
  ['access', 'argos', 'do_registration'],
  ['access', 'argos', 'do_grade'],
  ['access', 'oss', 'do_trainee'],
  ['access', 'hr', 'do_trainer'],
  ['access', 'fin', 'do_account'],
  ['access', 'blackboard', 'do_grade'],
  ['access', 'unitime', 'do_section'],
  ['association', 'do_trainee', 'do_registration'],
  ['association', 'do_account', 'do_contract'],
  // technology
  ['realization', 'db', 'ts_db'],
  ['serving', 'ts_db', 'rayat'],
];

/** Diagrams made of the example: references of the objects, or `unit:*` for every organization unit. */
export const RAYAT_DIAGRAMS: { name: string; viewpoint: string; description: string; refs: string[] }[] = [
  {
    name: 'الهيكل التنظيمي للمؤسسة',
    viewpoint: 'organization',
    description: 'الوحدات التنظيمية للديوان بعلاقات التبعية. اضغط على وحدة لإبراز ما يرتبط بها.',
    refs: ['unit:*'],
  },
  {
    name: 'مشهد تكامل رايات',
    viewpoint: 'application_communication',
    description: 'الأنظمة المتكاملة مع رايات واتجاه تبادل البيانات. اضغط على نظام لإبراز ما يتصل به.',
    refs: ['rayat', 'oss', 'mduu', 'argos', 'mobile', 'mod_levels', 'mod_staff', 'mod_schedules', 'unitime', 'blackboard', 'ugate', 'sadad', 'hr', 'fin', 'crm', 'bi', 'ta', 'fm'],
  },
  {
    name: 'رايات من الأعمال إلى التقنية',
    viewpoint: 'layered',
    description: 'من الوحدة المالكة والخدمة إلى العملية والتطبيق والبيانات والقاعدة. اضغط على عنصر لإبراز سلسلته.',
    refs: ['unit:tvtc-30', 'unit:tvtc-9046', 'bf_trainee', 'bf_finance', 'bp_register', 'bp_collect', 'bs_registration', 'bs_payment', 'as_registration', 'as_payment', 'rayat', 'sadad', 'fin', 'do_trainee', 'do_account', 'ts_db', 'db'],
  },
];

/**
 * Second look at the example: elements and links that tie the trainee data to its database, to Rayat and to the functions that
 * use it. Added on top of the first example, so databases that already hold the example receive them too (see `addRayatLinks`).
 * The database chain follows the metamodel: data object <- artifact <- technology function (assigned to the database node) -> database service.
 */
export const RAYAT_EXTRA_OBJECTS: RObj[] = [
  o('bo_trainee', 'business_object', 'Trainee file', 'ملف المتدرب', 'ما تحتفظ به المؤسسة عن المتدرب من بياناته الأساسية وحالته الأكاديمية، ويتجسد في سجل المتدرب بنظام رايات.', 'tvtc-30', { classification: 'confidential' }),
  o('bo_registration', 'business_object', 'Course enrolment', 'قيد المقرر', 'ارتباط المتدرب بشعبة في مقرر، ويتجسد في تسجيل المقرر بنظام رايات.', 'tvtc-30', { classification: 'internal' }),
  o('bo_account', 'business_object', 'Trainee fee account', 'حساب رسوم المتدرب', 'الرسوم المستحقة والمدفوعات والإعفاءات والاسترداد، ويتجسد في الحساب المالي للمتدرب.', 'tvtc-9046', { classification: 'confidential' }),
  o('art_schema', 'artifact', 'Rayat database schema', 'مخطط قاعدة بيانات رايات', 'الجداول التي تُخزَّن فيها كيانات البيانات في قاعدة بيانات رايات المركزية. استنتاج: تفاصيل المخطط الفعلية غير موثقة في المصدر.', 'tvtc-58'),
  o('tf_store', 'technology_function', 'Store and serve Rayat data', 'تخزين بيانات رايات وإتاحتها', 'وظيفة قاعدة البيانات المركزية: تخزين البيانات واستعلامها وحفظها، وهي ما تقدمه خدمة قاعدة البيانات للتطبيق.', 'tvtc-58'),
  // components of Rayat: the academic level, the training staff and the schedules, and the data they work on
  o('mod_levels', 'application_component', 'Academic level (Diploma, Bachelor)', 'المرحلة العلمية (دبلوم، بكالوريوس)', 'مكوّن في رايات يعرّف المراحل العلمية التي يلتحق بها المتدرب (الدبلوم والبكالوريوس) وخططها ومدتها، وتُبنى عليها الجداول والتسجيل.', 'tvtc-30', { lifecycle: 'active', criticality: 'high' }),
  o('mod_staff', 'application_component', 'Training staff', 'أعضاء هيئة التدريب', 'مكوّن في رايات لأعضاء هيئة التدريب. هم موظفون في المؤسسة: بياناتهم الوظيفية من نظام الموارد البشرية، ومستحقاتهم عبر النظام المالي، ويُسندون إلى الشعب والجداول.', 'tvtc-29', { lifecycle: 'active', criticality: 'high' }),
  o('mod_schedules', 'application_component', 'Schedules', 'الجداول', 'مكوّن في رايات يبني جداول الشعب: يربط المرحلة العلمية بالمتدربين وعضو هيئة التدريب، ويطلب القاعات والمعامل من نظام إدارة المباني ويحجزها.', 'tvtc-30', { lifecycle: 'active', criticality: 'high' }),
  o('as_levels', 'application_service', 'Academic level service', 'خدمة المرحلة العلمية', 'يقدمها مكوّن المرحلة العلمية: تعريف المراحل وخططها للتسجيل والجداول.', 'tvtc-30', { lifecycle: 'active' }),
  o('as_staffing', 'application_service', 'Training staff service', 'خدمة بيانات هيئة التدريب', 'يقدمها مكوّن أعضاء هيئة التدريب: بيانات العضو ونصابه وإسناده إلى الشعب.', 'tvtc-29', { lifecycle: 'active' }),
  o('as_schedules', 'application_service', 'Schedule building service', 'خدمة إعداد الجداول', 'يقدمها مكوّن الجداول: بناء جداول الشعب وربطها بالقاعات.', 'tvtc-30', { lifecycle: 'active' }),
  o('do_level', 'data_object', 'Academic level record', 'سجل المرحلة العلمية', 'المرحلة العلمية (دبلوم أو بكالوريوس) وخطتها ومدتها.', 'tvtc-30', { classification: 'internal' }),
  o('do_employee', 'data_object', 'Employee record', 'سجل الموظف', 'البيانات الوظيفية للموظف، ومنها عضو هيئة التدريب، ومصدرها نظام الموارد البشرية.', 'tvtc-422', { classification: 'confidential' }),
  o('do_remuneration', 'data_object', 'Remuneration record', 'سجل المستحقات المالية', 'مستحقات الموظف ومنها عضو هيئة التدريب (رواتب وبدلات وساعات إضافية) في النظام المالي.', 'tvtc-9046', { classification: 'confidential' }),
  o('do_room', 'data_object', 'Room and hall record', 'سجل القاعة والمعمل', 'القاعات والمعامل وسعاتها وتجهيزاتها في نظام إدارة المباني.', 'tvtc-338', { classification: 'internal' }),
  o('do_booking', 'data_object', 'Hall booking', 'حجز القاعة', 'حجز قاعة أو معمل لشعبة في وقت محدد عند إنشاء الجدول.', 'tvtc-338', { classification: 'internal' }),
  o('bp_reports', 'business_process', 'Prepare trainee reports', 'إعداد تقارير المتدربين', 'إعداد تقارير رايات وتحديثها بأداة أرغوس لشؤون المتدربين والجودة.', 'tvtc-30'),
];

export const RAYAT_EXTRA_RELS: Rel[] = [
  // data -> database
  ['assignment', 'db', 'tf_store'],
  ['realization', 'tf_store', 'ts_db'],
  ['access', 'tf_store', 'art_schema'],
  ...['do_trainee', 'do_account', 'do_registration', 'do_grade', 'do_attendance', 'do_section', 'do_contract', 'do_trainer'].map((d): Rel => ['realization', 'art_schema', d]),
  // data object -> business object
  ['realization', 'do_trainee', 'bo_trainee'],
  ['realization', 'do_registration', 'bo_registration'],
  ['realization', 'do_account', 'bo_account'],
  ['association', 'bo_trainee', 'bo_registration'],
  ['association', 'bo_trainee', 'bo_account'],
  ['association', 'do_trainee', 'do_account'],
  ['association', 'do_registration', 'do_section'],
  ['association', 'do_registration', 'do_grade'],
  ['association', 'do_registration', 'do_attendance'],
  // functions and processes use the business objects
  ['access', 'bf_trainee', 'bo_trainee'],
  ['access', 'bf_trainee', 'bo_registration'],
  ['access', 'bf_finance', 'bo_account'],
  ['access', 'bp_register', 'bo_registration'],
  ['access', 'bp_register', 'bo_trainee'],
  ['access', 'bp_request', 'bo_trainee'],
  ['access', 'bp_graduate', 'bo_trainee'],
  ['access', 'bp_collect', 'bo_account'],
  ['access', 'bp_refund', 'bo_account'],
  // functions realize the services; the systems serve the functions and the processes
  ['realization', 'bf_trainee', 'bs_registration'],
  ['realization', 'bf_trainee', 'bs_requests'],
  ['realization', 'bf_finance', 'bs_payment'],
  ['realization', 'bf_trainer', 'bs_trainer'],
  ['serving', 'as_registration', 'bf_trainee'],
  ['serving', 'as_requests', 'bf_trainee'],
  ['serving', 'as_posting', 'bp_collect'],
  ['serving', 'as_posting', 'bp_refund'],
  // the new components belong to Rayat
  ['composition', 'rayat', 'mod_levels'],
  ['composition', 'rayat', 'mod_staff'],
  ['composition', 'rayat', 'mod_schedules'],
  ['realization', 'mod_levels', 'as_levels'],
  ['realization', 'mod_staff', 'as_staffing'],
  ['realization', 'mod_schedules', 'as_schedules'],
  ['serving', 'as_levels', 'bp_register'],
  ['serving', 'as_levels', 'mod_schedules'],
  ['serving', 'as_staffing', 'bf_trainer'],
  ['serving', 'as_staffing', 'mod_schedules'],
  ['serving', 'as_schedules', 'bp_schedule'],
  ['serving', 'as_schedules', 'bf_trainee'],
  // the schedules are built from the academic level, the trainees and the training staff, and book halls in the buildings system
  ['flow', 'mod_levels', 'mod_schedules'],
  ['flow', 'mod_staff', 'mod_schedules'],
  ['flow', 'mod_schedules', 'fm'],
  ['flow', 'fm', 'mod_schedules'],
  ['flow', 'rayat', 'fm'],
  ['flow', 'fm', 'rayat'],
  ['serving', 'as_rooms', 'mod_schedules'],
  ['access', 'mod_levels', 'do_level'],
  ['access', 'mod_schedules', 'do_level'],
  ['access', 'mod_schedules', 'do_trainee'],
  ['access', 'mod_schedules', 'do_trainer'],
  ['access', 'mod_schedules', 'do_section'],
  ['access', 'mod_schedules', 'do_booking'],
  ['association', 'do_level', 'do_registration'],
  ['association', 'do_level', 'do_section'],
  // training staff are employees: their data comes from the HR system and their dues go to the financial system
  ['flow', 'hr', 'mod_staff'],
  ['flow', 'mod_staff', 'fin'],
  ['access', 'mod_staff', 'do_trainer'],
  ['access', 'hr', 'do_employee'],
  ['access', 'fin', 'do_remuneration'],
  ['access', 'mod_staff', 'do_employee'],
  ['association', 'do_trainer', 'do_employee'],
  ['association', 'do_employee', 'do_remuneration'],
  // the buildings system
  ['access', 'fm', 'do_room'],
  ['access', 'fm', 'do_booking'],
  ['association', 'do_booking', 'do_room'],
  ['association', 'do_booking', 'do_section'],
  // each capability is realized by the process that carries it out (methodology rule B-1)
  ['realization', 'bp_register', 'cap_admission'],
  ['realization', 'bp_schedule', 'cap_sections'],
  ['realization', 'bp_attendance', 'cap_attendance'],
  ['realization', 'bp_grades', 'cap_grades'],
  ['realization', 'bp_request', 'cap_requests'],
  ['realization', 'bp_collect', 'cap_fees'],
  ['realization', 'bp_refund', 'cap_fees'],
  ['realization', 'bp_graduate', 'cap_graduation'],
  ['realization', 'bp_reports', 'cap_reporting'],
  ['serving', 'as_reports', 'bp_reports'],
];

export const RAYAT_EXTRA_DIAGRAMS: { name: string; viewpoint: string; description: string; refs: string[] }[] = [
  {
    name: 'بيانات المتدرب والرسوم في رايات',
    viewpoint: 'layered',
    description: 'من شؤون المتدربين والمالية إلى ملف المتدرب وحسابه، ثم سجلاتهما في رايات، فمخطط قاعدة البيانات وخدمتها. اضغط على عنصر لإبراز ما يرتبط به.',
    refs: ['bf_trainee', 'bf_finance', 'bp_register', 'bp_collect', 'bo_trainee', 'bo_registration', 'bo_account', 'do_trainee', 'do_registration', 'do_account', 'rayat', 'fin', 'as_registration', 'as_payment', 'as_posting', 'art_schema', 'tf_store', 'db', 'ts_db'],
  },
  {
    name: 'رايات والأنظمة المساندة: المالية والموارد البشرية والمباني',
    viewpoint: 'application_communication',
    description: 'مكونات رايات الجديدة (المرحلة العلمية وأعضاء هيئة التدريب والجداول) وارتباطها بنظام الموارد البشرية والنظام المالي ونظام إدارة المباني. اضغط على عنصر لإبراز ما يرتبط به.',
    refs: ['rayat', 'mod_levels', 'mod_staff', 'mod_schedules', 'hr', 'fin', 'fm', 'do_level', 'do_trainee', 'do_trainer', 'do_section', 'do_employee', 'do_remuneration', 'do_room', 'do_booking', 'as_staff', 'as_posting', 'as_rooms'],
  },
];
