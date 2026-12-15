// Cybersecurity and data management sample: the two units of the demonstration that govern the systems around Rayat.
// There is no source document for these two, so every element is marked "inference" in its description and must be
// confirmed by its owner before it is relied on. The references `rayat`, `hr`, `fin` and `bi` are the Rayat sample elements.
import { RObj } from './org-rayat';

const o = (ref: string, type: string, en: string, ar: string, description: string, unit?: string, attrs: Record<string, unknown> = {}): RObj => ({ ref, type, en, ar, description, unit, attrs });

export const GOV_OBJECTS: RObj[] = [
  o('bf_security', 'business_function', 'Information security management', 'إدارة أمن المعلومات', 'السياسات والرقابة والاستجابة للحوادث وإدارة الهوية والصلاحيات.', 'tvtc-446'),
  o('bf_data', 'business_function', 'Data governance and management', 'حوكمة البيانات وإدارتها', 'سياسات البيانات وتصنيفها وجودتها وفهرسة مصادرها.', 'tvtc-445'),
  o('iam', 'application_component', 'Identity and access management', 'نظام إدارة الهوية والصلاحيات', 'استنتاج: يستقبل حركة الموظفين من الموارد البشرية ويمنح الدخول إلى رايات والأنظمة. يحتاج تأكيد وجوده ومالكه.', 'tvtc-446', { lifecycle: 'planned', criticality: 'high' }),
  o('soc', 'application_component', 'Security monitoring platform', 'منصة المراقبة الأمنية', 'استنتاج: تجمع سجلات رايات والنظامين الماليين والبشري لرصد التهديدات. يحتاج تأكيد وجوده ومالكه.', 'tvtc-446', { lifecycle: 'planned', criticality: 'high' }),
  o('dcat', 'application_component', 'Data catalogue', 'فهرس البيانات', 'استنتاج: يسجل مصادر البيانات وتصنيفها ومالكيها، ويغذي منصة ذكاء الأعمال.', 'tvtc-445', { lifecycle: 'planned', criticality: 'medium' }),
  o('as_auth', 'application_service', 'Authentication and authorization service', 'خدمة التوثيق والتفويض', 'استنتاج: تقدمها منظومة الهوية والصلاحيات.', 'tvtc-446', { lifecycle: 'planned' }),
  o('as_monitor', 'application_service', 'Security event monitoring service', 'خدمة رصد الأحداث الأمنية', 'استنتاج: تقدمها منصة المراقبة الأمنية.', 'tvtc-446', { lifecycle: 'planned' }),
  o('as_catalog', 'application_service', 'Data catalogue service', 'خدمة فهرسة البيانات', 'استنتاج: يقدمها فهرس البيانات.', 'tvtc-445', { lifecycle: 'planned' }),
  o('do_policy', 'data_object', 'Data classification register', 'سجل تصنيف البيانات', 'تصنيف كل مجموعة بيانات ومالكها ومستوى حساسيتها.', 'tvtc-445', { classification: 'internal' }),
  o('do_identity', 'data_object', 'Identity and entitlement record', 'سجل الهوية والصلاحيات', 'هوية المستخدم ودوره وما يملكه من صلاحيات.', 'tvtc-446', { classification: 'confidential' }),
  o('do_events', 'data_object', 'Security event log', 'سجل الأحداث الأمنية', 'سجلات الدخول والتغيير التي ترصدها المنصة.', 'tvtc-446', { classification: 'confidential' }),
];

type Rel = [relation: string, from: string, to: string];

export const GOV_RELS: Rel[] = [
  ['assignment', 'unit:tvtc-446', 'bf_security'],
  ['assignment', 'unit:tvtc-445', 'bf_data'],
  // application services and who they serve
  ['realization', 'iam', 'as_auth'],
  ['realization', 'soc', 'as_monitor'],
  ['realization', 'dcat', 'as_catalog'],
  ['serving', 'as_auth', 'bf_security'],
  ['serving', 'as_monitor', 'bf_security'],
  ['serving', 'as_catalog', 'bf_data'],
  ['serving', 'as_auth', 'rayat'],
  ['serving', 'as_auth', 'hr'],
  ['serving', 'as_auth', 'fin'],
  // data exchange with the systems of the sample
  ['flow', 'hr', 'iam'],
  ['flow', 'iam', 'rayat'],
  ['flow', 'rayat', 'soc'],
  ['flow', 'hr', 'soc'],
  ['flow', 'fin', 'soc'],
  ['flow', 'iam', 'soc'],
  ['flow', 'rayat', 'dcat'],
  ['flow', 'hr', 'dcat'],
  ['flow', 'fin', 'dcat'],
  ['flow', 'dcat', 'bi'],
  // data
  ['access', 'iam', 'do_identity'],
  ['access', 'soc', 'do_events'],
  ['access', 'dcat', 'do_policy'],
  ['access', 'rayat', 'do_identity'],
];

export const GOV_DIAGRAMS: { name: string; viewpoint: string; description: string; refs: string[] }[] = [
  {
    name: 'الأمن السيبراني وإدارة البيانات',
    viewpoint: 'application_communication',
    description: 'ما تقدمه إدارة الأمن السيبراني ومكتب إدارة البيانات لرايات وأنظمة الموارد البشرية والمالية. اضغط على نظام لإبراز ما يتصل به.',
    refs: ['unit:tvtc-446', 'unit:tvtc-445', 'bf_security', 'bf_data', 'rayat', 'hr', 'fin', 'bi', 'iam', 'soc', 'dcat', 'as_auth', 'as_monitor', 'as_catalog'],
  },
];
