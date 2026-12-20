import { OBJECT_TYPES } from './object-types';
import { RelationKind, RelationshipTypeDef } from './types';

export const RELATION_NAMES: Record<RelationKind, { en: string; ar: string; verbEn: string; verbAr: string }> = {
  composition: { en: 'Composition', ar: 'تركيب', verbEn: 'is composed of', verbAr: 'يتألف من' },
  aggregation: { en: 'Aggregation', ar: 'تجميع', verbEn: 'aggregates', verbAr: 'يجمّع' },
  assignment: { en: 'Assignment', ar: 'إسناد', verbEn: 'is assigned to', verbAr: 'مُسنَد إلى' },
  realization: { en: 'Realization', ar: 'تحقيق', verbEn: 'realizes', verbAr: 'يحقق' },
  serving: { en: 'Serving', ar: 'خدمة', verbEn: 'serves', verbAr: 'يخدم' },
  access: { en: 'Access', ar: 'وصول', verbEn: 'accesses', verbAr: 'يصل إلى' },
  influence: { en: 'Influence', ar: 'تأثير', verbEn: 'influences', verbAr: 'يؤثر في' },
  association: { en: 'Association', ar: 'ارتباط', verbEn: 'is associated with', verbAr: 'مرتبط بـ' },
  triggering: { en: 'Triggering', ar: 'إطلاق', verbEn: 'triggers', verbAr: 'يُطلق' },
  flow: { en: 'Flow', ar: 'تدفق', verbEn: 'flows to', verbAr: 'يتدفق إلى' },
  specialization: { en: 'Specialization', ar: 'تخصيص', verbEn: 'specializes', verbAr: 'يتخصص من' },
};

/**
 * Standard relationship catalogue: "<relation> <source type> <target type>".
 * Each line is one relationship type (138 in total). A relationship can only be
 * saved when its (relation, source type, target type) triple appears here
 * (or in an extension template applied to the organization).
 */
const RAW = `
composition business_process business_process
composition business_function business_function
composition application_component application_component
composition node node
composition capability capability
composition organization_unit organization_unit
composition business_object business_object
composition data_object data_object
composition data_object data_attribute
composition beneficiary_journey journey_stage
association journey_stage gap
association improvement_opportunity gap
serving business_service beneficiary_journey
assignment organization_unit application_component
composition product business_service
composition product contract
composition work_package work_package
composition value_stream value_stream
composition facility equipment
aggregation grouping application_component
aggregation grouping business_process
aggregation grouping node
aggregation grouping capability
aggregation plateau application_component
aggregation plateau business_process
aggregation plateau node
aggregation plateau capability
aggregation business_collaboration business_actor
aggregation application_collaboration application_component
assignment business_actor business_role
assignment business_role business_process
assignment business_role business_function
assignment business_actor business_function
assignment organization_unit business_role
assignment organization_unit business_function
assignment application_component application_function
assignment application_component application_process
assignment application_component application_interface
assignment node technology_function
assignment node technology_process
assignment node technology_interface
assignment device technology_function
assignment system_software technology_function
realization application_component application_service
realization application_function application_service
realization application_process application_service
realization application_process business_process
realization business_process business_service
realization business_function business_service
realization business_interaction business_service
realization capability outcome
realization requirement goal
realization outcome goal
realization business_process requirement
realization application_component requirement
realization artifact application_component
realization artifact data_object
realization data_object business_object
realization work_package deliverable
realization deliverable plateau
realization technology_function technology_service
realization technology_process technology_service
realization node technology_service
realization resource capability
realization business_process capability
realization business_function capability
realization business_interaction capability
realization path communication_network
serving business_service business_process
serving business_service business_function
serving business_service business_role
serving business_service business_actor
serving application_service business_process
serving application_service business_function
serving application_service business_role
serving application_service application_component
serving application_service application_function
serving application_service application_process
serving application_interface business_role
serving application_interface business_actor
serving technology_service application_component
serving technology_service application_function
serving technology_service application_process
serving technology_service node
serving technology_interface node
serving business_interface business_role
serving system_software application_component
serving capability capability
access business_process business_object
access business_function business_object
access business_role business_object
access business_interaction business_object
access application_component data_object
access application_component data_store
aggregation data_domain data_object
aggregation data_store data_object
association data_domain business_object
access application_function data_object
access application_process data_object
access application_service data_object
access technology_function artifact
access technology_process artifact
access system_software artifact
influence driver goal
influence stakeholder driver
influence driver driver
influence goal goal
influence constraint requirement
influence requirement requirement
influence principle requirement
influence course_of_action goal
association assessment driver
association stakeholder assessment
association business_object business_object
association data_object data_object
association requirement work_package
association gap plateau
association facility location
association node location
association business_service value
association product value
association meaning business_object
association capability value_stream
association distribution_network facility
triggering business_event business_process
triggering business_process business_event
triggering business_process business_process
triggering business_function business_function
triggering application_event application_process
triggering application_process application_process
triggering implementation_event work_package
flow business_process business_process
flow application_function application_function
flow application_component application_component
flow application_service business_process
flow business_service business_process
flow application_interface application_component
specialization business_actor business_actor
specialization business_role business_role
specialization business_process business_process
specialization business_service business_service
specialization application_component application_component
specialization application_service application_service
specialization data_object data_object
specialization business_object business_object
specialization capability capability
specialization constraint requirement
`;

const typeIndex = new Map(OBJECT_TYPES.map((t) => [t.key, t]));

export function relationshipKey(relation: string, source: string, target: string): string {
  return `${relation}:${source}:${target}`;
}

/** Build the localized names for a relationship triple. */
export function relationshipNames(
  relation: RelationKind,
  sourceEn: string,
  sourceAr: string,
  targetEn: string,
  targetAr: string,
): { en: string; ar: string } {
  const r = RELATION_NAMES[relation];
  return {
    en: `${sourceEn} ${r.verbEn} ${targetEn}`.replace(/\s+/g, ' ').trim(),
    ar: `${sourceAr} ${r.verbAr} ${targetAr}`.replace(/\s+/g, ' ').trim(),
  };
}

export const RELATIONSHIP_TYPES: RelationshipTypeDef[] = RAW.trim()
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean)
  .map((line) => {
    const [relation, source, target] = line.split(/\s+/) as [RelationKind, string, string];
    const s = typeIndex.get(source);
    const t = typeIndex.get(target);
    if (!s || !t) throw new Error(`Unknown type in relationship catalogue: ${line}`);
    const names = relationshipNames(relation, s.en, s.ar, t.en, t.ar);
    return { key: relationshipKey(relation, source, target), relation, source, target, en: names.en, ar: names.ar };
  });
