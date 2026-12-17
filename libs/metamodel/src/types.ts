export type Layer =
  | 'motivation'
  | 'strategy'
  | 'business'
  | 'application'
  | 'data'
  | 'technology'
  | 'physical'
  | 'implementation'
  | 'other';

export const LAYERS: Layer[] = [
  'motivation',
  'strategy',
  'business',
  'application',
  'data',
  'technology',
  'physical',
  'implementation',
  'other',
];

export const LAYER_NAMES: Record<Layer, { en: string; ar: string }> = {
  motivation: { en: 'Motivation', ar: 'الدوافع والاستراتيجية' },
  strategy: { en: 'Strategy', ar: 'الاستراتيجية' },
  business: { en: 'Business architecture', ar: 'بنية الأعمال' },
  application: { en: 'Application architecture', ar: 'بنية التطبيقات' },
  data: { en: 'Data architecture', ar: 'بنية البيانات' },
  technology: { en: 'Technology architecture', ar: 'البنية التقنية' },
  physical: { en: 'Physical', ar: 'البنية المادية' },
  implementation: { en: 'Implementation and migration', ar: 'التنفيذ والانتقال' },
  other: { en: 'Composite and organization', ar: 'العناصر المركّبة والتنظيمية' },
};

export type AttributeType = 'text' | 'longtext' | 'number' | 'date' | 'boolean' | 'enum';

export interface AttributeDef {
  key: string;
  en: string;
  ar: string;
  type: AttributeType;
  required?: boolean;
  options?: { value: string; en: string; ar: string }[];
}

export interface ObjectTypeDef {
  key: string;
  layer: Layer;
  en: string;
  ar: string;
  /** ArchiMate 3.x concept this type maps to (null for EA-specific types). */
  archimate: string | null;
  /** Attribute keys from the shared attribute pool plus type-specific ones. */
  attributes: AttributeDef[];
}

export const RELATION_KINDS = [
  'composition',
  'aggregation',
  'assignment',
  'realization',
  'serving',
  'access',
  'influence',
  'association',
  'triggering',
  'flow',
  'specialization',
] as const;
export type RelationKind = (typeof RELATION_KINDS)[number];

export interface RelationshipTypeDef {
  key: string;
  relation: RelationKind;
  source: string;
  target: string;
  en: string;
  ar: string;
}

export interface ViewpointDef {
  key: string;
  en: string;
  ar: string;
  domain: Layer | 'cross';
  /** Object type keys shown in the viewpoint. */
  types: string[];
  /** Origin of the viewpoint in the catalogue. */
  origin: 'archimate' | 'togaf' | 'nora';
}

export interface DefinitionComponentDef {
  key: string;
  en: string;
  ar: string;
  domain: Layer;
  /** Object types that populate this component of the definition model. */
  types: string[];
}

export interface ExtensionTemplate {
  key: string;
  en: string;
  ar: string;
  descriptionEn: string;
  descriptionAr: string;
  objectTypes: ObjectTypeDef[];
  /** Extra attributes added to existing standard types. */
  extraAttributes: { type: string; attributes: AttributeDef[] }[];
  relationshipTypes: Omit<RelationshipTypeDef, 'en' | 'ar' | 'key'>[];
}
