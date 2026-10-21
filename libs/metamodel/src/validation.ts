import { AttributeDef } from './types';

export type RelationshipErrorCode =
  | 'unknown_relation'
  | 'unknown_source_type'
  | 'unknown_target_type'
  | 'self_relationship'
  | 'not_allowed'
  | 'duplicate';

export interface RelationshipCheckInput {
  relation: string;
  sourceType: string;
  targetType: string;
  sourceId?: string;
  targetId?: string;
}

export interface RelationshipCheckResult {
  ok: boolean;
  code?: RelationshipErrorCode;
  /** Relations that would be valid between the two types (helps the user fix the error). */
  suggestions?: string[];
}

export interface AllowedRelationshipRule {
  relation: string;
  source: string;
  target: string;
}

/**
 * Validate a relationship against the organization's relationship types.
 * Used on the server before saving and on the diagram canvas before a connection is created.
 */
export function validateRelationship(
  input: RelationshipCheckInput,
  rules: AllowedRelationshipRule[],
  knownTypes: Set<string>,
  relations: Set<string>,
  existing: { relation: string; sourceId: string; targetId: string }[] = [],
): RelationshipCheckResult {
  if (!relations.has(input.relation)) return { ok: false, code: 'unknown_relation' };
  if (!knownTypes.has(input.sourceType)) return { ok: false, code: 'unknown_source_type' };
  if (!knownTypes.has(input.targetType)) return { ok: false, code: 'unknown_target_type' };
  if (input.sourceId && input.sourceId === input.targetId) return { ok: false, code: 'self_relationship' };
  const allowed = rules.some(
    (r) => r.relation === input.relation && r.source === input.sourceType && r.target === input.targetType,
  );
  if (!allowed) {
    const suggestions = rules
      .filter((r) => r.source === input.sourceType && r.target === input.targetType)
      .map((r) => r.relation);
    return { ok: false, code: 'not_allowed', suggestions };
  }
  if (
    input.sourceId &&
    input.targetId &&
    existing.some((e) => e.relation === input.relation && e.sourceId === input.sourceId && e.targetId === input.targetId)
  ) {
    return { ok: false, code: 'duplicate' };
  }
  return { ok: true };
}

export type AttributeErrorCode = 'required' | 'not_a_number' | 'not_a_date' | 'not_a_boolean' | 'bad_option' | 'too_long';

export interface AttributeIssue {
  key: string;
  code: AttributeErrorCode;
}

/** Validate attribute values against the attribute definitions of a type. */
export function validateAttributes(defs: AttributeDef[], values: Record<string, unknown>): AttributeIssue[] {
  const issues: AttributeIssue[] = [];
  for (const d of defs) {
    const v = values[d.key];
    const empty = v === undefined || v === null || v === '';
    if (empty) {
      if (d.required) issues.push({ key: d.key, code: 'required' });
      continue;
    }
    switch (d.type) {
      case 'number':
        if (typeof v !== 'number' || !Number.isFinite(v)) issues.push({ key: d.key, code: 'not_a_number' });
        break;
      case 'boolean':
        if (typeof v !== 'boolean') issues.push({ key: d.key, code: 'not_a_boolean' });
        break;
      case 'date':
        if (typeof v !== 'string' || Number.isNaN(Date.parse(v))) issues.push({ key: d.key, code: 'not_a_date' });
        break;
      case 'enum':
        if (!d.options?.some((o) => o.value === v)) issues.push({ key: d.key, code: 'bad_option' });
        break;
      case 'text':
      case 'longtext':
        if (typeof v !== 'string' || v.length > (d.type === 'text' ? 500 : 5000)) issues.push({ key: d.key, code: 'too_long' });
        break;
    }
  }
  return issues;
}
