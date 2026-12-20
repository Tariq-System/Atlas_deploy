import { Injectable } from '@nestjs/common';
import {
  AttributeDef,
  DEFINITION_COMPONENTS,
  EXTENSION_TEMPLATES,
  LAYERS,
  OBJECT_TYPES,
  RELATIONSHIP_TYPES,
  RELATION_KINDS,
  VIEWPOINTS,
  expandTemplate,
  findTemplate,
  relationshipKey,
  relationshipNames,
  validateRelationship,
  RelationshipCheckResult,
  coverage,
} from '@bunyan/metamodel';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthCtx } from '../common/auth-context';
import { DbService, Q, json } from '../db/db.service';
import { badRequest, conflict, notFound } from '../errors';

export interface Catalog {
  types: Map<string, { key: string; layer: string; name_en: string; name_ar: string; attributes: AttributeDef[]; is_standard: boolean }>;
  rules: { relation: string; source: string; target: string; key: string }[];
}

const KEY_RE = /^[a-z][a-z0-9_]{1,48}$/;

/** Attributes added to the standard catalogue after the first installations: they are copied into types that already exist. */
const ADDED_LATER = ['sourcing', 'classification_level', 'data_type', 'app_category', 'app_status', 'criticality', 'expected_impact', 'feasibility'];

@Injectable()
export class MetamodelService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
  ) {}

  /** Copy the standard catalogue into an organization (types are stored per organization, not shared). */
  async installStandard(q: Q, orgId: string): Promise<void> {
    for (const t of OBJECT_TYPES) {
      await q.query(
        `insert into object_types(org_id, key, layer, name_en, name_ar, archimate, attributes, is_standard, source)
         values ($1,$2,$3,$4,$5,$6,$7::jsonb,true,'standard') on conflict do nothing`,
        [orgId, t.key, t.layer, t.en, t.ar, t.archimate, json(t.attributes)],
      );
    }
    // a standard type whose layer changed since (data entities moved to the data layer) follows the catalogue
    for (const t of OBJECT_TYPES) await q.query('update object_types set layer = $3 where org_id = $1 and key = $2 and is_standard and layer <> $3', [orgId, t.key, t.layer]);
    // types already stored get the attributes that the standard catalogue gained since (matched by key; nothing is removed or changed)
    for (const t of OBJECT_TYPES) {
      const row = (await q.query('select attributes from object_types where org_id = $1 and key = $2 and is_standard', [orgId, t.key])).rows[0];
      if (!row || !Array.isArray(row.attributes)) continue;
      const have = new Set(row.attributes.map((a: any) => a?.key));
      const missing = t.attributes.filter((a) => ADDED_LATER.includes(a.key) && !have.has(a.key));
      // an added attribute whose options grew (for example a new source) is brought up to date; the other attributes are not touched
      const merged = row.attributes.map((a: any) => {
        const std = t.attributes.find((x) => x.key === a?.key && ADDED_LATER.includes(x.key));
        return std && JSON.stringify(std.options ?? []) !== JSON.stringify(a.options ?? []) ? { ...a, options: std.options } : a;
      });
      const changed = JSON.stringify(merged) !== JSON.stringify(row.attributes);
      if (missing.length || changed) await q.query('update object_types set attributes = $3::jsonb where org_id = $1 and key = $2', [orgId, t.key, json([...merged, ...missing])]);
    }
    for (const r of RELATIONSHIP_TYPES) {
      await q.query(
        `insert into relationship_types(org_id, key, relation, source_type, target_type, name_en, name_ar, is_standard, source)
         values ($1,$2,$3,$4,$5,$6,$7,true,'standard') on conflict do nothing`,
        [orgId, r.key, r.relation, r.source, r.target, r.en, r.ar],
      );
    }
    // templates already applied gain the relationships that were added to them since (nothing is changed or removed)
    for (const row of (await q.query('select template_key from applied_templates where org_id = $1', [orgId])).rows as { template_key: string }[]) {
      const tpl = findTemplate(row.template_key);
      if (!tpl) continue;
      for (const r of expandTemplate(tpl).relationshipTypes) {
        await q.query(
          `insert into relationship_types(org_id, key, relation, source_type, target_type, name_en, name_ar, is_standard, source)
           values ($1,$2,$3,$4,$5,$6,$7,false,$8) on conflict do nothing`,
          [orgId, r.key, r.relation, r.source, r.target, r.en, r.ar, row.template_key],
        );
      }
    }
    for (const v of VIEWPOINTS) {
      await q.query(
        'insert into viewpoints(org_id, key, name_en, name_ar, domain, origin, types) values ($1,$2,$3,$4,$5,$6,$7::jsonb) on conflict do nothing',
        [orgId, v.key, v.en, v.ar, v.domain, v.origin, json(v.types)],
      );
    }
    for (const c of DEFINITION_COMPONENTS) {
      await q.query(
        'insert into definition_components(org_id, key, name_en, name_ar, domain, types) values ($1,$2,$3,$4,$5,$6::jsonb) on conflict do nothing',
        [orgId, c.key, c.en, c.ar, c.domain, json(c.types)],
      );
    }
  }

  /** Types and relationship rules of the caller's organization (RLS limits the query). */
  async loadCatalog(q: Q): Promise<Catalog> {
    const types = new Map<string, any>();
    for (const r of (await q.query('select key, layer, name_en, name_ar, attributes, is_standard from object_types')).rows) types.set(r.key, r);
    const rules = (await q.query('select key, relation, source_type as source, target_type as target from relationship_types')).rows;
    return { types, rules };
  }

  /** Check one relationship against the organization's metamodel. */
  async checkRelationship(
    q: Q,
    input: { relation: string; sourceType: string; targetType: string; sourceId?: string; targetId?: string },
    catalog?: Catalog,
  ): Promise<RelationshipCheckResult> {
    const cat = catalog ?? (await this.loadCatalog(q));
    const existing =
      input.sourceId && input.targetId
        ? (
            await q.query('select relation, source_id as "sourceId", target_id as "targetId" from relationships where source_id = $1 and target_id = $2', [
              input.sourceId,
              input.targetId,
            ])
          ).rows
        : [];
    return validateRelationship(input, cat.rules, new Set(cat.types.keys()), new Set<string>(RELATION_KINDS), existing);
  }

  async overview(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const n = async (sql: string) => Number((await q.query<{ n: number }>(sql)).rows[0].n);
      return {
        objectTypes: await n('select count(*)::int as n from object_types'),
        standardObjectTypes: await n('select count(*)::int as n from object_types where is_standard'),
        relationshipTypes: await n('select count(*)::int as n from relationship_types'),
        standardRelationshipTypes: await n('select count(*)::int as n from relationship_types where is_standard'),
        viewpoints: await n('select count(*)::int as n from viewpoints'),
        definitionComponents: await n('select count(*)::int as n from definition_components'),
        templatesApplied: await n('select count(*)::int as n from applied_templates'),
        // the relationships really drawn in the repository (the Relationships page counts these), not the rules that allow them
        relationshipInstances: await n('select count(*)::int as n from relationships'),
        relationshipInstancesWithoutRule: await n('select count(*)::int as n from relationships r where not exists (select 1 from relationship_types t where t.key = r.type_key)'),
      };
    });
  }

  async objectTypes(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) =>
      (
        await q.query(
          `select t.key, t.layer, t.name_en as "nameEn", t.name_ar as "nameAr", t.archimate, t.attributes, t.is_standard as "isStandard", t.source,
                  (select count(*)::int from objects o where o.type_key = t.key) as "objectCount"
           from object_types t order by t.layer, t.name_en`,
        )
      ).rows,
    );
  }

  async relationshipTypes(ctx: AuthCtx, f: { relation?: string; type?: string }) {
    return this.db.tx(ctx, async (q) => {
      const params: any[] = [];
      const where: string[] = [];
      if (f.relation) {
        params.push(f.relation);
        where.push(`relation = $${params.length}`);
      }
      if (f.type) {
        params.push(f.type);
        where.push(`(source_type = $${params.length} or target_type = $${params.length})`);
      }
      return (
        await q.query(
          `select key, relation, source_type as "sourceType", target_type as "targetType", name_en as "nameEn", name_ar as "nameAr", is_standard as "isStandard", source, coalesce(c.n, 0)::int as "instanceCount"
           from relationship_types left join (select type_key, count(*)::int as n from relationships group by type_key) c on c.type_key = relationship_types.key
           ${where.length ? 'where ' + where.join(' and ') : ''} order by relation, source_type, target_type`,
          params,
        )
      ).rows;
    });
  }

  async viewpoints(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const objs = (await q.query('select type_key, count(*)::int as n from objects group by type_key')).rows;
      const counts = new Map(objs.map((r) => [r.type_key, Number(r.n)]));
      return (await q.query('select key, name_en as "nameEn", name_ar as "nameAr", domain, origin, types from viewpoints order by origin, name_en')).rows.map((v) => ({
        ...v,
        isStandard: VIEWPOINTS.some((x) => x.key === v.key),
        ...coverage(v.types as string[], counts),
      }));
    });
  }

  async definitionModel(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const objs = (await q.query('select type_key, count(*)::int as n from objects group by type_key')).rows;
      const counts = new Map(objs.map((r) => [r.type_key, Number(r.n)]));
      const comps = (await q.query('select key, name_en as "nameEn", name_ar as "nameAr", domain, types from definition_components order by domain, name_en')).rows;
      return comps.map((c) => ({
        ...c,
        isStandard: DEFINITION_COMPONENTS.some((x) => x.key === c.key),
        ...coverage(c.types as string[], counts),
      }));
    });
  }

  async templates(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const applied = new Map((await q.query('select template_key, applied_at from applied_templates')).rows.map((r) => [r.template_key, r.applied_at]));
      return EXTENSION_TEMPLATES.map((t) => {
        // what the template adds, in words, so the page can show it before it is applied
        const names = new Map<string, { en: string; ar: string }>();
        for (const o of OBJECT_TYPES) names.set(o.key, { en: o.en, ar: o.ar });
        for (const o of t.objectTypes) names.set(o.key, { en: o.en, ar: o.ar });
        const nm = (k: string) => names.get(k) ?? { en: k, ar: k };
        return {
          key: t.key,
          nameEn: t.en,
          nameAr: t.ar,
          descriptionEn: t.descriptionEn,
          descriptionAr: t.descriptionAr,
          objectTypes: t.objectTypes.map((o) => ({
            key: o.key,
            nameEn: o.en,
            nameAr: o.ar,
            layer: o.layer,
            attributes: o.attributes.map((a) => ({ key: a.key, nameEn: a.en, nameAr: a.ar, type: a.type })),
          })),
          relationshipTypes: t.relationshipTypes.map((r) => ({
            relation: r.relation,
            sourceEn: nm(r.source).en,
            sourceAr: nm(r.source).ar,
            targetEn: nm(r.target).en,
            targetAr: nm(r.target).ar,
          })),
          extraAttributes: t.extraAttributes.map((x) => ({
            typeEn: nm(x.type).en,
            typeAr: nm(x.type).ar,
            attributes: x.attributes.map((a) => ({ key: a.key, nameEn: a.en, nameAr: a.ar, type: a.type })),
          })),
          relationshipTypeCount: t.relationshipTypes.length,
          extraAttributeCount: t.extraAttributes.reduce((s, a) => s + a.attributes.length, 0),
          appliedAt: applied.get(t.key) ?? null,
        };
      });
    });
  }

  /** Extend this organization's metamodel with a ready-made template. */
  async applyTemplate(ctx: AuthCtx, key: string) {
    const tpl = findTemplate(key);
    if (!tpl) throw notFound('template_not_found');
    const expanded = expandTemplate(tpl);
    return this.db.tx(ctx, async (q) => {
      const already = await q.query('select 1 from applied_templates where template_key = $1', [key]);
      if (already.rows.length) throw conflict('template_already_applied');
      for (const t of expanded.objectTypes) {
        const clash = await q.query('select 1 from object_types where key = $1', [t.key]);
        if (clash.rows.length) throw conflict('type_key_exists', { key: t.key });
        await q.query(
          `insert into object_types(org_id, key, layer, name_en, name_ar, archimate, attributes, is_standard, source)
           values ($1,$2,$3,$4,$5,null,$6::jsonb,false,$7)`,
          [ctx.orgId, t.key, t.layer, t.en, t.ar, json(t.attributes), key],
        );
      }
      for (const ex of expanded.extraAttributes) {
        const row = (await q.query('select attributes from object_types where key = $1', [ex.type])).rows[0];
        if (!row) continue;
        const attrs: AttributeDef[] = row.attributes;
        for (const a of ex.attributes) if (!attrs.some((x) => x.key === a.key)) attrs.push(a);
        await q.query('update object_types set attributes = $2::jsonb where key = $1', [ex.type, json(attrs)]);
      }
      for (const r of expanded.relationshipTypes) {
        await q.query(
          `insert into relationship_types(org_id, key, relation, source_type, target_type, name_en, name_ar, is_standard, source)
           values ($1,$2,$3,$4,$5,$6,$7,false,$8) on conflict do nothing`,
          [ctx.orgId, r.key, r.relation, r.source, r.target, r.en, r.ar, key],
        );
      }
      await q.query('insert into applied_templates(org_id, template_key, applied_by) values ($1,$2,$3)', [ctx.orgId, key, ctx.userId]);
      await this.audit.log(q, this.auth.actor(ctx), {
        action: 'metamodel.template_applied',
        entityType: 'template',
        entityId: key,
        details: { objectTypes: expanded.objectTypes.length, relationshipTypes: expanded.relationshipTypes.length },
      });
      return { ok: true, objectTypes: expanded.objectTypes.length, relationshipTypes: expanded.relationshipTypes.length };
    });
  }

  async createObjectType(ctx: AuthCtx, input: { key?: string; nameEn?: string; nameAr?: string; layer?: string }) {
    const key = String(input?.key ?? '');
    if (!KEY_RE.test(key)) throw badRequest('invalid_key');
    if (!input.nameEn?.trim() || !input.nameAr?.trim()) throw badRequest('missing_names');
    if (!LAYERS.includes(input.layer as any)) throw badRequest('invalid_layer');
    return this.db.tx(ctx, async (q) => {
      if ((await q.query('select 1 from object_types where key = $1', [key])).rows.length) throw conflict('type_key_exists', { key });
      await q.query(
        `insert into object_types(org_id, key, layer, name_en, name_ar, archimate, attributes, is_standard, source)
         values ($1,$2,$3,$4,$5,null,$6::jsonb,false,'custom')`,
        [ctx.orgId, key, input.layer, input.nameEn!.trim().slice(0, 100), input.nameAr!.trim().slice(0, 100), json([{ key: 'owner', en: 'Owner', ar: 'المالك', type: 'text' }])],
      );
      await this.audit.log(q, this.auth.actor(ctx), { action: 'metamodel.object_type_created', entityType: 'object_type', entityId: key });
      return { key };
    });
  }

  async addAttribute(ctx: AuthCtx, typeKey: string, attr: Partial<AttributeDef>) {
    if (!attr?.key || !KEY_RE.test(attr.key)) throw badRequest('invalid_key');
    if (!attr.en?.trim() || !attr.ar?.trim()) throw badRequest('missing_names');
    if (!['text', 'longtext', 'number', 'date', 'boolean', 'enum'].includes(attr.type as string)) throw badRequest('invalid_attribute_type');
    if (attr.type === 'enum' && !(attr.options?.length)) throw badRequest('enum_needs_options');
    return this.db.tx(ctx, async (q) => {
      const row = (await q.query('select attributes from object_types where key = $1', [typeKey])).rows[0];
      if (!row) throw notFound('type_not_found');
      const attrs: AttributeDef[] = row.attributes;
      if (attrs.some((a) => a.key === attr.key)) throw conflict('attribute_exists', { key: attr.key });
      attrs.push({
        key: attr.key!,
        en: attr.en!.trim().slice(0, 100),
        ar: attr.ar!.trim().slice(0, 100),
        type: attr.type as AttributeDef['type'],
        required: !!attr.required,
        options: attr.type === 'enum' ? attr.options : undefined,
      });
      await q.query('update object_types set attributes = $2::jsonb where key = $1', [typeKey, json(attrs)]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'metamodel.attribute_added', entityType: 'object_type', entityId: typeKey, details: { attribute: attr.key } });
      return { ok: true };
    });
  }

  async createRelationshipType(ctx: AuthCtx, input: { relation?: string; source?: string; target?: string }) {
    if (!RELATION_KINDS.includes(input?.relation as any)) throw badRequest('unknown_relation');
    return this.db.tx(ctx, async (q) => {
      const cat = await this.loadCatalog(q);
      const s = cat.types.get(input.source ?? '');
      const t = cat.types.get(input.target ?? '');
      if (!s || !t) throw badRequest('unknown_type');
      const key = relationshipKey(input.relation!, s.key, t.key);
      if (cat.rules.some((r) => r.key === key)) throw conflict('relationship_type_exists');
      const names = relationshipNames(input.relation as any, s.name_en, s.name_ar, t.name_en, t.name_ar);
      await q.query(
        `insert into relationship_types(org_id, key, relation, source_type, target_type, name_en, name_ar, is_standard, source) values ($1,$2,$3,$4,$5,$6,$7,false,'custom')`,
        [ctx.orgId, key, input.relation, s.key, t.key, names.en, names.ar],
      );
      await this.audit.log(q, this.auth.actor(ctx), { action: 'metamodel.relationship_type_created', entityType: 'relationship_type', entityId: key });
      return { key };
    });
  }

  // ------------------------------------------------- edit and delete (metamodel.manage)

  private async logChange(q: Q, ctx: AuthCtx, action: string, entityType: string, entityId: string, details?: Record<string, unknown>) {
    await this.audit.log(q, this.auth.actor(ctx), { action, entityType, entityId, details });
  }

  private cleanNames(input: { nameEn?: unknown; nameAr?: unknown }) {
    const en = String(input?.nameEn ?? '').trim().slice(0, 100);
    const ar = String(input?.nameAr ?? '').trim().slice(0, 100);
    if (!en || !ar) throw badRequest('missing_names');
    return { en, ar };
  }

  /** Rename a type, or move a custom type to another layer (the layer of a standard type follows the catalogue). */
  async updateObjectType(ctx: AuthCtx, key: string, input: { nameEn?: string; nameAr?: string; layer?: string }) {
    const { en, ar } = this.cleanNames(input);
    return this.db.tx(ctx, async (q) => {
      const row = (await q.query('select layer, is_standard from object_types where key = $1', [key])).rows[0];
      if (!row) throw notFound('type_not_found');
      let layer = row.layer;
      if (input.layer !== undefined && input.layer !== row.layer) {
        if (row.is_standard) throw conflict('standard_layer_locked');
        if (!LAYERS.includes(input.layer as any)) throw badRequest('invalid_layer');
        layer = input.layer;
      }
      await q.query('update object_types set name_en = $2, name_ar = $3, layer = $4 where key = $1', [key, en, ar, layer]);
      await this.logChange(q, ctx, 'metamodel.object_type_updated', 'object_type', key, { nameEn: en, layer });
      return { ok: true };
    });
  }

  /** A type is deleted only when it is not standard and nothing depends on it. */
  async deleteObjectType(ctx: AuthCtx, key: string) {
    return this.db.tx(ctx, async (q) => {
      const row = (await q.query('select is_standard from object_types where key = $1', [key])).rows[0];
      if (!row) throw notFound('type_not_found');
      if (row.is_standard) throw conflict('standard_type_locked');
      const objects = Number((await q.query('select count(*)::int as n from objects where type_key = $1', [key])).rows[0].n);
      if (objects) throw conflict('type_in_use', { objects });
      const rules = Number((await q.query('select count(*)::int as n from relationship_types where source_type = $1 or target_type = $1', [key])).rows[0].n);
      if (rules) throw conflict('type_has_relationship_types', { relationshipTypes: rules });
      await q.query('delete from object_types where key = $1', [key]);
      await this.logChange(q, ctx, 'metamodel.object_type_deleted', 'object_type', key);
      return { ok: true };
    });
  }

  async updateAttribute(ctx: AuthCtx, typeKey: string, attrKey: string, input: Partial<AttributeDef>) {
    const { en, ar } = this.cleanNames({ nameEn: input?.en, nameAr: input?.ar });
    return this.db.tx(ctx, async (q) => {
      const row = (await q.query('select attributes from object_types where key = $1', [typeKey])).rows[0];
      if (!row) throw notFound('type_not_found');
      const attrs: AttributeDef[] = row.attributes;
      const at = attrs.findIndex((a) => a.key === attrKey);
      if (at < 0) throw notFound('attribute_not_found');
      const cur = attrs[at];
      const type = (input.type ?? cur.type) as AttributeDef['type'];
      if (!['text', 'longtext', 'number', 'date', 'boolean', 'enum'].includes(type)) throw badRequest('invalid_attribute_type');
      if (type !== cur.type) {
        // the kind of an attribute changes only while no element holds a value for it
        const used = Number((await q.query("select count(*)::int as n from objects where type_key = $1 and attributes ? $2", [typeKey, attrKey])).rows[0].n);
        if (used) throw conflict('attribute_in_use', { objects: used });
      }
      const options = type === 'enum' ? (input.options ?? cur.options) : undefined;
      if (type === 'enum' && !options?.length) throw badRequest('enum_needs_options');
      attrs[at] = { ...cur, en, ar, type, required: input.required === undefined ? cur.required : !!input.required, options };
      await q.query('update object_types set attributes = $2::jsonb where key = $1', [typeKey, json(attrs)]);
      await this.logChange(q, ctx, 'metamodel.attribute_updated', 'object_type', typeKey, { attribute: attrKey });
      return { ok: true };
    });
  }

  /** An attribute is removed when it is not part of the standard catalogue or an applied template, and no element holds a value for it. */
  async deleteAttribute(ctx: AuthCtx, typeKey: string, attrKey: string) {
    return this.db.tx(ctx, async (q) => {
      const row = (await q.query('select attributes from object_types where key = $1', [typeKey])).rows[0];
      if (!row) throw notFound('type_not_found');
      const attrs: AttributeDef[] = row.attributes;
      if (!attrs.some((a) => a.key === attrKey)) throw notFound('attribute_not_found');
      const applied = (await q.query('select template_key from applied_templates')).rows.map((r) => r.template_key);
      const fromStandard = OBJECT_TYPES.find((t) => t.key === typeKey)?.attributes.some((a) => a.key === attrKey) ?? false;
      const fromTemplate = EXTENSION_TEMPLATES.some((t) => applied.includes(t.key) && (t.extraAttributes.some((e) => e.type === typeKey && e.attributes.some((a) => a.key === attrKey)) || t.objectTypes.some((o) => o.key === typeKey && o.attributes.some((a) => a.key === attrKey))));
      if (fromStandard || fromTemplate) throw conflict('attribute_is_standard');
      const used = Number((await q.query('select count(*)::int as n from objects where type_key = $1 and attributes ? $2', [typeKey, attrKey])).rows[0].n);
      if (used) throw conflict('attribute_in_use', { objects: used });
      await q.query('update object_types set attributes = $2::jsonb where key = $1', [typeKey, json(attrs.filter((a) => a.key !== attrKey))]);
      await this.logChange(q, ctx, 'metamodel.attribute_deleted', 'object_type', typeKey, { attribute: attrKey });
      return { ok: true };
    });
  }

  async updateRelationshipType(ctx: AuthCtx, key: string, input: { nameEn?: string; nameAr?: string }) {
    const { en, ar } = this.cleanNames(input);
    return this.db.tx(ctx, async (q) => {
      if (!(await q.query('select 1 from relationship_types where key = $1', [key])).rows.length) throw notFound('relationship_type_not_found');
      await q.query('update relationship_types set name_en = $2, name_ar = $3 where key = $1', [key, en, ar]);
      await this.logChange(q, ctx, 'metamodel.relationship_type_updated', 'relationship_type', key);
      return { ok: true };
    });
  }

  async deleteRelationshipType(ctx: AuthCtx, key: string) {
    return this.db.tx(ctx, async (q) => {
      const row = (await q.query('select is_standard from relationship_types where key = $1', [key])).rows[0];
      if (!row) throw notFound('relationship_type_not_found');
      if (row.is_standard) throw conflict('standard_relationship_type_locked');
      const used = Number((await q.query('select count(*)::int as n from relationships where type_key = $1', [key])).rows[0].n);
      if (used) throw conflict('relationship_type_in_use', { relationships: used });
      await q.query('delete from relationship_types where key = $1', [key]);
      await this.logChange(q, ctx, 'metamodel.relationship_type_deleted', 'relationship_type', key);
      return { ok: true };
    });
  }

  private async cleanTypeList(q: Q, raw: unknown): Promise<string[]> {
    const list = Array.isArray(raw) ? [...new Set(raw.map(String))] : [];
    if (!list.length) throw badRequest('types_required');
    const known = new Set((await q.query('select key from object_types')).rows.map((r) => r.key));
    const bad = list.find((k) => !known.has(k));
    if (bad) throw badRequest('unknown_type', { key: bad });
    return list;
  }

  async createViewpoint(ctx: AuthCtx, input: { key?: string; nameEn?: string; nameAr?: string; domain?: string; origin?: string; types?: string[] }) {
    const key = String(input?.key ?? '');
    if (!KEY_RE.test(key)) throw badRequest('invalid_key');
    const { en, ar } = this.cleanNames(input);
    if (![...LAYERS, 'cross'].includes(input.domain as any)) throw badRequest('invalid_layer');
    const origin = ['archimate', 'togaf', 'nora', 'custom'].includes(String(input.origin)) ? String(input.origin) : 'custom';
    return this.db.tx(ctx, async (q) => {
      if ((await q.query('select 1 from viewpoints where key = $1', [key])).rows.length) throw conflict('viewpoint_key_exists', { key });
      const types = await this.cleanTypeList(q, input.types);
      await q.query('insert into viewpoints(org_id, key, name_en, name_ar, domain, origin, types) values ($1,$2,$3,$4,$5,$6,$7::jsonb)', [ctx.orgId, key, en, ar, input.domain, origin, json(types)]);
      await this.logChange(q, ctx, 'metamodel.viewpoint_created', 'viewpoint', key);
      return { key };
    });
  }

  async updateViewpoint(ctx: AuthCtx, key: string, input: { nameEn?: string; nameAr?: string; domain?: string; origin?: string; types?: string[] }) {
    const { en, ar } = this.cleanNames(input);
    return this.db.tx(ctx, async (q) => {
      const row = (await q.query('select domain, origin from viewpoints where key = $1', [key])).rows[0];
      if (!row) throw notFound('viewpoint_not_found');
      const domain = input.domain ?? row.domain;
      if (![...LAYERS, 'cross'].includes(domain as any)) throw badRequest('invalid_layer');
      const origin = ['archimate', 'togaf', 'nora', 'custom'].includes(String(input.origin)) ? String(input.origin) : row.origin;
      const types = await this.cleanTypeList(q, input.types);
      await q.query('update viewpoints set name_en = $2, name_ar = $3, domain = $4, origin = $5, types = $6::jsonb where key = $1', [key, en, ar, domain, origin, json(types)]);
      await this.logChange(q, ctx, 'metamodel.viewpoint_updated', 'viewpoint', key);
      return { ok: true };
    });
  }

  /** Only a viewpoint that is not in the standard catalogue is deleted: a standard one would come back at the next start. */
  async deleteViewpoint(ctx: AuthCtx, key: string) {
    if (VIEWPOINTS.some((v) => v.key === key)) throw conflict('standard_viewpoint_locked');
    return this.db.tx(ctx, async (q) => {
      if (!(await q.query('select 1 from viewpoints where key = $1', [key])).rows.length) throw notFound('viewpoint_not_found');
      await q.query('delete from viewpoints where key = $1', [key]);
      // a diagram drawn with it keeps its drawing and loses the name of the viewpoint
      await q.query('update diagrams set viewpoint_key = null where viewpoint_key = $1', [key]);
      await this.logChange(q, ctx, 'metamodel.viewpoint_deleted', 'viewpoint', key);
      return { ok: true };
    });
  }

  async createComponent(ctx: AuthCtx, input: { key?: string; nameEn?: string; nameAr?: string; domain?: string; types?: string[] }) {
    const key = String(input?.key ?? '');
    if (!KEY_RE.test(key)) throw badRequest('invalid_key');
    const { en, ar } = this.cleanNames(input);
    if (!LAYERS.includes(input.domain as any)) throw badRequest('invalid_layer');
    return this.db.tx(ctx, async (q) => {
      if ((await q.query('select 1 from definition_components where key = $1', [key])).rows.length) throw conflict('component_key_exists', { key });
      const types = await this.cleanTypeList(q, input.types);
      await q.query('insert into definition_components(org_id, key, name_en, name_ar, domain, types) values ($1,$2,$3,$4,$5,$6::jsonb)', [ctx.orgId, key, en, ar, input.domain, json(types)]);
      await this.logChange(q, ctx, 'metamodel.component_created', 'definition_component', key);
      return { key };
    });
  }

  async updateComponent(ctx: AuthCtx, key: string, input: { nameEn?: string; nameAr?: string; domain?: string; types?: string[] }) {
    const { en, ar } = this.cleanNames(input);
    return this.db.tx(ctx, async (q) => {
      const row = (await q.query('select domain from definition_components where key = $1', [key])).rows[0];
      if (!row) throw notFound('component_not_found');
      const domain = input.domain ?? row.domain;
      if (!LAYERS.includes(domain as any)) throw badRequest('invalid_layer');
      const types = await this.cleanTypeList(q, input.types);
      await q.query('update definition_components set name_en = $2, name_ar = $3, domain = $4, types = $5::jsonb where key = $1', [key, en, ar, domain, json(types)]);
      await this.logChange(q, ctx, 'metamodel.component_updated', 'definition_component', key);
      return { ok: true };
    });
  }

  async deleteComponent(ctx: AuthCtx, key: string) {
    if (DEFINITION_COMPONENTS.some((c) => c.key === key)) throw conflict('standard_component_locked');
    return this.db.tx(ctx, async (q) => {
      if (!(await q.query('select 1 from definition_components where key = $1', [key])).rows.length) throw notFound('component_not_found');
      await q.query('delete from definition_components where key = $1', [key]);
      await this.logChange(q, ctx, 'metamodel.component_deleted', 'definition_component', key);
      return { ok: true };
    });
  }
}
