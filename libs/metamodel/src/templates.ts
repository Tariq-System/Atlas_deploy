import { ATTR_OWNER, ATTR_PRIORITY, ATTR_LIFECYCLE, OBJECT_TYPES } from './object-types';
import { relationshipKey, relationshipNames } from './relationship-types';
import { AttributeDef, ExtensionTemplate, ObjectTypeDef, RelationshipTypeDef } from './types';

const opt = (value: string, en: string, ar: string) => ({ value, en, ar });

const t = (
  key: string,
  layer: ObjectTypeDef['layer'],
  en: string,
  ar: string,
  attributes: AttributeDef[],
): ObjectTypeDef => ({ key, layer, en, ar, archimate: null, attributes });

/** Ready-made templates that extend the standard metamodel for one organization. */
export const EXTENSION_TEMPLATES: ExtensionTemplate[] = [
  {
    key: 'government-services',
    en: 'Government services',
    ar: 'الخدمات الحكومية',
    descriptionEn: 'Adds government service, delivery channel and beneficiary segment types.',
    descriptionAr: 'يضيف أنواع الخدمة الحكومية وقناة التقديم وفئة المستفيدين.',
    objectTypes: [
      t('government_service', 'business', 'Government service', 'خدمة حكومية', [
        ATTR_OWNER,
        ATTR_LIFECYCLE,
        { key: 'service_code', en: 'Service code', ar: 'رمز الخدمة', type: 'text' },
        { key: 'sla_days', en: 'Delivery time (days)', ar: 'مدة التقديم (أيام)', type: 'number' },
      ]),
      t('service_channel', 'business', 'Service channel', 'قناة تقديم الخدمة', [ATTR_OWNER]),
      t('beneficiary_segment', 'business', 'Beneficiary segment', 'فئة المستفيدين', [ATTR_OWNER]),
    ],
    extraAttributes: [
      {
        type: 'business_service',
        attributes: [{ key: 'service_code', en: 'Service code', ar: 'رمز الخدمة', type: 'text' }],
      },
    ],
    relationshipTypes: [
      { relation: 'realization', source: 'business_process', target: 'government_service' },
      { relation: 'realization', source: 'application_service', target: 'government_service' },
      { relation: 'serving', source: 'government_service', target: 'beneficiary_segment' },
      { relation: 'serving', source: 'service_channel', target: 'beneficiary_segment' },
      { relation: 'association', source: 'government_service', target: 'service_channel' },
      { relation: 'association', source: 'government_service', target: 'capability' },
      { relation: 'association', source: 'government_service', target: 'application_component' },
      { relation: 'association', source: 'government_service', target: 'data_object' },
      { relation: 'association', source: 'service_channel', target: 'application_component' },
      { relation: 'association', source: 'service_channel', target: 'business_process' },
      { relation: 'association', source: 'beneficiary_segment', target: 'business_actor' },
      { relation: 'association', source: 'business_service', target: 'beneficiary_segment' },
    ],
  },
  {
    key: 'digital-transformation',
    en: 'Digital transformation',
    ar: 'التحول الرقمي',
    descriptionEn: 'Adds digital initiative and performance indicator types and cloud readiness attributes.',
    descriptionAr: 'يضيف أنواع المبادرة الرقمية ومؤشر الأداء وسمات الجاهزية السحابية.',
    objectTypes: [
      t('digital_initiative', 'implementation', 'Digital initiative', 'مبادرة رقمية', [
        ATTR_OWNER,
        ATTR_PRIORITY,
        { key: 'budget', en: 'Budget', ar: 'الميزانية', type: 'number' },
      ]),
      t('kpi', 'motivation', 'Performance indicator', 'مؤشر أداء', [
        ATTR_OWNER,
        { key: 'target_value', en: 'Target value', ar: 'القيمة المستهدفة', type: 'number' },
      ]),
    ],
    extraAttributes: [
      {
        type: 'application_component',
        attributes: [
          { key: 'cloud_ready', en: 'Cloud ready', ar: 'جاهز للسحابة', type: 'boolean' },
          {
            key: 'hosting',
            en: 'Hosting',
            ar: 'الاستضافة',
            type: 'enum',
            options: [opt('on_premise', 'On premises', 'داخل الجهة'), opt('cloud', 'Cloud', 'سحابية'), opt('hybrid', 'Hybrid', 'هجينة')],
          },
        ],
      },
    ],
    relationshipTypes: [
      { relation: 'influence', source: 'digital_initiative', target: 'goal' },
      { relation: 'association', source: 'kpi', target: 'goal' },
      { relation: 'association', source: 'digital_initiative', target: 'work_package' },
      { relation: 'realization', source: 'work_package', target: 'digital_initiative' },
      { relation: 'association', source: 'kpi', target: 'business_service' },
      { relation: 'association', source: 'kpi', target: 'business_process' },
      { relation: 'association', source: 'kpi', target: 'capability' },
      { relation: 'association', source: 'kpi', target: 'digital_initiative' },
      { relation: 'association', source: 'digital_initiative', target: 'capability' },
      { relation: 'association', source: 'digital_initiative', target: 'application_component' },
    ],
  },
  {
    key: 'it-operations',
    en: 'IT operations',
    ar: 'تشغيل تقنية المعلومات',
    descriptionEn: 'Adds service level agreement and risk types and environment attributes for nodes.',
    descriptionAr: 'يضيف أنواع اتفاقية مستوى الخدمة والخطر وسمات البيئة للعقد.',
    objectTypes: [
      t('service_level_agreement', 'business', 'Service level agreement', 'اتفاقية مستوى الخدمة', [
        ATTR_OWNER,
        { key: 'availability', en: 'Availability target (%)', ar: 'هدف التوافر (%)', type: 'number' },
      ]),
      t('risk', 'motivation', 'Risk', 'خطر', [
        ATTR_OWNER,
        {
          key: 'severity',
          en: 'Severity',
          ar: 'الشدة',
          type: 'enum',
          options: [opt('low', 'Low', 'منخفضة'), opt('medium', 'Medium', 'متوسطة'), opt('high', 'High', 'عالية')],
        },
      ]),
    ],
    extraAttributes: [
      {
        type: 'node',
        attributes: [
          {
            key: 'environment',
            en: 'Environment',
            ar: 'البيئة',
            type: 'enum',
            options: [opt('prod', 'Production', 'الإنتاج'), opt('test', 'Test', 'الاختبار'), opt('dev', 'Development', 'التطوير')],
          },
        ],
      },
    ],
    relationshipTypes: [
      { relation: 'association', source: 'service_level_agreement', target: 'business_service' },
      { relation: 'association', source: 'service_level_agreement', target: 'application_service' },
      { relation: 'influence', source: 'risk', target: 'goal' },
      { relation: 'association', source: 'risk', target: 'application_component' },
      { relation: 'association', source: 'risk', target: 'node' },
      { relation: 'association', source: 'risk', target: 'business_process' },
      { relation: 'association', source: 'risk', target: 'data_object' },
      { relation: 'association', source: 'risk', target: 'capability' },
      { relation: 'association', source: 'service_level_agreement', target: 'application_component' },
      { relation: 'association', source: 'service_level_agreement', target: 'business_process' },
    ],
  },
];

export interface ExpandedTemplate {
  objectTypes: ObjectTypeDef[];
  extraAttributes: ExtensionTemplate['extraAttributes'];
  relationshipTypes: RelationshipTypeDef[];
}

/** Resolve relationship names for a template against the standard and template types. */
export function expandTemplate(template: ExtensionTemplate): ExpandedTemplate {
  const index = new Map<string, ObjectTypeDef>();
  for (const o of OBJECT_TYPES) index.set(o.key, o);
  for (const o of template.objectTypes) index.set(o.key, o);
  const relationshipTypes = template.relationshipTypes.map((r) => {
    const s = index.get(r.source);
    const tt = index.get(r.target);
    if (!s || !tt) throw new Error(`Template ${template.key}: unknown type in relationship`);
    const names = relationshipNames(r.relation, s.en, s.ar, tt.en, tt.ar);
    return { key: relationshipKey(r.relation, r.source, r.target), ...r, ...names };
  });
  return { objectTypes: template.objectTypes, extraAttributes: template.extraAttributes, relationshipTypes };
}

export function findTemplate(key: string): ExtensionTemplate | undefined {
  return EXTENSION_TEMPLATES.find((x) => x.key === key);
}
