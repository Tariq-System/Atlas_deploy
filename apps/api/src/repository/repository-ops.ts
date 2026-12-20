import { Injectable } from '@nestjs/common';
import { validateAttributes } from '@bunyan/metamodel';
import { AuditService } from '../audit/audit.service';
import { Actor } from '../common/auth-context';
import { compareNames } from '../common/names';
import { isUuid, str } from '../common/util';
import { Q, json } from '../db/db.service';
import { AppError, badRequest, conflict, notFound } from '../errors';
import { Catalog, MetamodelService } from '../metamodel/metamodel.service';
import { forgetObject } from './object-refs';

export type OpKind = 'create_object' | 'update_object' | 'delete_object' | 'create_relationship' | 'delete_relationship';
export const OP_KINDS: OpKind[] = ['create_object', 'update_object', 'delete_object', 'create_relationship', 'delete_relationship'];

export interface Operation {
  op: OpKind;
  targetId?: string | null;
  baseVersion?: number | null;
  payload: Record<string, any>;
}

/** Ids created earlier in the same change set, keyed by item sequence number. */
export type RefMap = Map<number, string>;

export interface ApplyContext {
  actor: Actor;
  changeSetId?: string;
  refs?: RefMap;
}

export const MAX_NAME = 200;

/**
 * Low-level repository mutations. Every mutation re-validates against the organization's metamodel,
 * writes a version snapshot and an audit entry in the caller's transaction.
 */
@Injectable()
export class RepositoryOps {
  constructor(
    private readonly mm: MetamodelService,
    private readonly audit: AuditService,
  ) {}

  /** "Source → Target" for a relationship title, so a reviewer knows what it connects. */
  private async endNames(q: Q, sourceId: unknown, targetId: unknown): Promise<string> {
    const ids = [sourceId, targetId].filter(isUuid);
    if (ids.length !== 2) return '';
    const rows = (await q.query('select id, name from objects where id = any($1::uuid[])', [ids])).rows as { id: string; name: string }[];
    const name = (id: unknown) => rows.find((r) => r.id === id)?.name;
    return name(sourceId) && name(targetId) ? `${name(sourceId)} → ${name(targetId)}` : '';
  }

  /** Normalize and validate the payload of an operation. Throws AppError with a stable code on problems. */
  async validate(q: Q, o: Operation, catalog: Catalog, itemTypes?: Map<number, string>): Promise<Operation> {
    const p = o.payload ?? {};
    switch (o.op) {
      case 'create_object': {
        const type = catalog.types.get(String(p.typeKey ?? ''));
        if (!type) throw badRequest('unknown_object_type');
        const name = this.cleanName(p.name);
        if (!name) throw badRequest('name_required');
        const nameAr = this.cleanName(p.nameAr) || null;
        const attributes = this.cleanAttributes(type.attributes, p.attributes);
        const description = str(p.description, 5000) || null;
        // the same name is refused here, so every path that creates an element is covered (forms, change sets, their application)
        await this.assertUnique(q, { typeKey: type.key, name, nameAr });
        return { ...o, payload: { typeKey: type.key, name, nameAr, description, attributes } };
      }
      case 'update_object': {
        if (!isUuid(o.targetId)) throw notFound('object_not_found');
        const cur = (await q.query('select type_key, name, name_ar, attributes, status from objects where id = $1', [o.targetId])).rows[0];
        if (!cur) throw notFound('object_not_found');
        const type = catalog.types.get(cur.type_key)!;
        const out: Record<string, any> = {};
        if (p.name !== undefined) {
          out.name = this.cleanName(p.name);
          if (!out.name) throw badRequest('name_required');
        }
        if (p.nameAr !== undefined) out.nameAr = this.cleanName(p.nameAr) || null;
        // renaming into the name of another element of the same type is refused, like creating one
        if ((out.name !== undefined && out.name !== cur.name) || (p.nameAr !== undefined && out.nameAr !== (cur.name_ar ?? null))) {
          await this.assertUnique(q, { typeKey: cur.type_key, name: out.name ?? cur.name, nameAr: p.nameAr !== undefined ? out.nameAr : cur.name_ar, excludeId: o.targetId });
        }
        if (p.description !== undefined) out.description = str(p.description, 5000) || null;
        if (p.status !== undefined) {
          if (p.status !== 'active' && p.status !== 'retired') throw badRequest('invalid_status');
          out.status = p.status;
          // retiring an element keeps it in the repository, with the reason written down
          if (p.status === 'retired' && cur.status !== 'retired') {
            const why = str(p.retireReason, 500);
            if (why.length < 10) throw badRequest('retire_reason_required');
            out.retireReason = why;
          }
        }
        if (p.attributes !== undefined) out.attributes = this.cleanAttributes(type.attributes, { ...(cur.attributes ?? {}), ...p.attributes }, true);
        if (!Object.keys(out).length) throw badRequest('nothing_to_change');
        return { ...o, payload: out };
      }
      case 'delete_object': {
        if (!isUuid(o.targetId)) throw notFound('object_not_found');
        if (!(await q.query('select 1 from objects where id = $1', [o.targetId])).rows.length) throw notFound('object_not_found');
        // VR-002: an element that an architecture decision refers to is retired, never deleted
        if ((await q.query('select 1 from decision_elements where object_id = $1 limit 1', [o.targetId])).rows.length) throw conflict('object_has_decisions');
        return { ...o, payload: {} };
      }
      case 'create_relationship': {
        const relation = String(p.relation ?? '');
        const refType = async (id: unknown, ref: unknown) => {
          if (ref !== undefined && ref !== null) {
            const t = itemTypes?.get(Number(ref));
            if (!t) throw badRequest('invalid_item_reference');
            return { type: t, id: null as string | null };
          }
          if (!isUuid(id)) throw notFound('object_not_found');
          const r = (await q.query('select id, type_key from objects where id = $1', [id])).rows[0];
          if (!r) throw notFound('object_not_found');
          return { type: r.type_key as string, id: r.id as string };
        };
        const s = await refType(p.sourceId, p.sourceRef);
        const t = await refType(p.targetId, p.targetRef);
        const check = await this.mm.checkRelationship(q, { relation, sourceType: s.type, targetType: t.type, sourceId: s.id ?? undefined, targetId: t.id ?? undefined }, catalog);
        if (!check.ok) throw badRequest(`relationship_${check.code}`, { relation, sourceType: s.type, targetType: t.type, suggestions: check.suggestions ?? [] });
        return {
          ...o,
          payload: {
            relation,
            sourceId: s.id,
            targetId: t.id,
            sourceRef: p.sourceRef ?? null,
            targetRef: p.targetRef ?? null,
            label: str(p.label, 200) || null,
          },
        };
      }
      case 'delete_relationship': {
        if (!isUuid(o.targetId)) throw notFound('relationship_not_found');
        if (!(await q.query('select 1 from relationships where id = $1', [o.targetId])).rows.length) throw notFound('relationship_not_found');
        return { ...o, payload: {} };
      }
      default:
        throw badRequest('unknown_operation');
    }
  }

  /** A name is trimmed and refused when it is too long (it is never cut silently). */
  private cleanName(v: unknown): string {
    const name = String(v ?? '').trim();
    if (name.length > MAX_NAME) throw badRequest('name_too_long', { max: MAX_NAME });
    return name;
  }

  /** Refuse an element whose name is the same as another element of its type (English or Arabic). */
  private async assertUnique(q: Q, d: { typeKey: string; name: string; nameAr?: string | null; excludeId?: string }): Promise<void> {
    const ex = d.excludeId && isUuid(d.excludeId);
    const same = (await q.query(`select id, name, name_ar as "nameAr" from objects where type_key = $1 ${ex ? 'and id <> $2' : ''}`, ex ? [d.typeKey, d.excludeId] : [d.typeKey])).rows as { id: string; name: string; nameAr: string | null }[];
    for (const o of same) {
      const hit = [compareNames(d.name, o.name), compareNames(d.nameAr, o.nameAr), compareNames(d.name, o.nameAr), compareNames(d.nameAr, o.name)].includes('exact');
      if (hit) throw conflict('duplicate_object', { id: o.id, name: o.name });
    }
  }

  private cleanAttributes(defs: any[], raw: unknown, partial = false): Record<string, unknown> {
    const values: Record<string, unknown> = {};
    const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    for (const d of defs) {
      const v = input[d.key];
      if (v === undefined || v === null || v === '') continue;
      values[d.key] = v;
    }
    const unknownKey = Object.keys(input).find((k) => !defs.some((d) => d.key === k) && input[k] !== null && input[k] !== '' && input[k] !== undefined);
    if (unknownKey) throw badRequest('unknown_attribute', { key: unknownKey });
    const issues = validateAttributes(defs, values);
    if (issues.length) throw badRequest('invalid_attributes', { issues });
    void partial;
    return values;
  }

  /** Apply a validated operation. Returns the id of the affected entity. */
  async apply(q: Q, ctx: ApplyContext, o: Operation): Promise<{ id: string; kind: 'object' | 'relationship' }> {
    const a = ctx.actor;
    switch (o.op) {
      case 'create_object': {
        const p = o.payload;
        const r = await q.query(
          `insert into objects(org_id, type_key, name, name_ar, description, attributes, created_by, updated_by)
           values ($1,$2,$3,$4,$5,$6::jsonb,$7,$7) returning *`,
          [a.orgId, p.typeKey, p.name, p.nameAr, p.description, json(p.attributes ?? {}), a.userId ?? null],
        );
        await this.linkOwner(q, r.rows[0].id);
        await this.snapshot(q, r.rows[0], 'create', a, ctx.changeSetId);
        await this.audit.log(q, a, { action: 'object.created', entityType: 'object', entityId: r.rows[0].id, details: { type: p.typeKey, name: p.name, changeSet: ctx.changeSetId } });
        return { id: r.rows[0].id, kind: 'object' };
      }
      case 'update_object': {
        const cur = (await q.query('select * from objects where id = $1 for update', [o.targetId])).rows[0];
        if (!cur) throw notFound('object_not_found');
        if (o.baseVersion !== undefined && o.baseVersion !== null && Number(cur.version) !== Number(o.baseVersion)) {
          throw conflict('version_conflict', { current: Number(cur.version), base: Number(o.baseVersion) });
        }
        const p = o.payload;
        const r = await q.query(
          `update objects set name = $2, name_ar = $3, description = $4, status = $5, attributes = $6::jsonb,
                  version = version + 1, updated_by = $7, updated_at = now() where id = $1 returning *`,
          [
            cur.id,
            p.name ?? cur.name,
            p.nameAr !== undefined ? p.nameAr : cur.name_ar,
            p.description !== undefined ? p.description : cur.description,
            p.status ?? cur.status,
            json(p.attributes !== undefined ? p.attributes : cur.attributes),
            a.userId ?? null,
          ],
        );
        await this.linkOwner(q, cur.id);
        const retiring = cur.status !== 'retired' && r.rows[0].status === 'retired';
        await this.snapshot(q, r.rows[0], retiring ? 'retire' : 'update', a, ctx.changeSetId, retiring ? p.retireReason : undefined);
        await this.audit.log(q, a, { action: retiring ? 'object.retired' : 'object.updated', entityType: 'object', entityId: cur.id, details: { fields: Object.keys(p), version: r.rows[0].version, changeSet: ctx.changeSetId, ...(retiring ? { reason: p.retireReason } : {}) } });
        return { id: cur.id, kind: 'object' };
      }
      case 'delete_object': {
        const cur = (await q.query('select * from objects where id = $1 for update', [o.targetId])).rows[0];
        if (!cur) throw notFound('object_not_found');
        const rels = Number((await q.query('select count(*)::int as n from relationships where source_id = $1 or target_id = $1', [cur.id])).rows[0].n);
        await this.snapshot(q, cur, 'delete', a, ctx.changeSetId);
        await q.query('delete from objects where id = $1', [cur.id]);
        // nothing keeps pointing at an element that is gone
        await forgetObject(q, cur.id, {
          exceptChangeSetId: ctx.changeSetId,
          onChangeSetItemRemoved: (x) => this.audit.log(q, a, { action: 'change_set.item_removed', entityType: 'change_set', entityId: x.changeSetId, details: { number: x.number, op: x.op, reason: 'element_deleted', element: cur.name } }),
        });
        await this.audit.log(q, a, { action: 'object.deleted', entityType: 'object', entityId: cur.id, details: { type: cur.type_key, name: cur.name, relationships: rels, changeSet: ctx.changeSetId } });
        return { id: cur.id, kind: 'object' };
      }
      case 'create_relationship': {
        const p = o.payload;
        const resolve = (id: string | null, ref: number | null) => {
          if (id) return id;
          const found = ref !== null && ref !== undefined ? ctx.refs?.get(Number(ref)) : undefined;
          if (!found) throw badRequest('invalid_item_reference');
          return found;
        };
        const sourceId = resolve(p.sourceId, p.sourceRef);
        const targetId = resolve(p.targetId, p.targetRef);
        // validate again with the real ids (items created in the same change set only have ids now)
        const rows = (await q.query('select id, type_key from objects where id = any($1::uuid[])', [[sourceId, targetId]])).rows;
        const s = rows.find((r) => r.id === sourceId);
        const t = rows.find((r) => r.id === targetId);
        if (!s || !t) throw notFound('object_not_found');
        const check = await this.mm.checkRelationship(q, { relation: p.relation, sourceType: s.type_key, targetType: t.type_key, sourceId, targetId });
        if (!check.ok) throw badRequest(`relationship_${check.code}`, { relation: p.relation, sourceType: s.type_key, targetType: t.type_key, suggestions: check.suggestions ?? [] });
        const typeKey = `${p.relation}:${s.type_key}:${t.type_key}`;
        const r = await q.query(
          `insert into relationships(org_id, relation, type_key, source_id, target_id, label, created_by) values ($1,$2,$3,$4,$5,$6,$7) returning id`,
          [a.orgId, p.relation, typeKey, sourceId, targetId, p.label ?? null, a.userId ?? null],
        );
        await this.audit.log(q, a, { action: 'relationship.created', entityType: 'relationship', entityId: r.rows[0].id, details: { relation: p.relation, sourceId, targetId, changeSet: ctx.changeSetId } });
        return { id: r.rows[0].id, kind: 'relationship' };
      }
      case 'delete_relationship': {
        const cur = (await q.query('select * from relationships where id = $1', [o.targetId])).rows[0];
        if (!cur) throw notFound('relationship_not_found');
        await q.query('delete from relationships where id = $1', [cur.id]);
        await this.audit.log(q, a, { action: 'relationship.deleted', entityType: 'relationship', entityId: cur.id, details: { relation: cur.relation, sourceId: cur.source_id, targetId: cur.target_id, changeSet: ctx.changeSetId } });
        return { id: cur.id, kind: 'relationship' };
      }
    }
    throw new AppError(400, 'unknown_operation');
  }

  /** The owner written on an element points at the organization unit of that name (so a rename or merge of the unit reaches the element). */
  private async linkOwner(q: Q, id: string): Promise<void> {
    await q.query(
      `update objects o set owner_unit_id = (
         select u.id from objects u where u.type_key = 'organization_unit' and (u.name_ar = o.attributes->>'owner' or u.name = o.attributes->>'owner') order by u.created_at limit 1
       ) where o.id = $1 and o.type_key <> 'organization_unit'`,
      [id],
    );
  }

  private async snapshot(q: Q, row: any, action: string, a: Actor, changeSetId?: string, retireReason?: string): Promise<void> {
    await q.query(
      'insert into object_versions(org_id, object_id, version, action, snapshot, changed_by, change_set_id) values ($1,$2,$3,$4,$5::jsonb,$6,$7)',
      [
        a.orgId,
        row.id,
        row.version,
        action,
        json({ typeKey: row.type_key, name: row.name, nameAr: row.name_ar, description: row.description, status: row.status, attributes: row.attributes, ...(retireReason ? { retireReason } : {}) }),
        a.userId ?? null,
        changeSetId ?? null,
      ],
    );
  }

  /** One-line English description of an operation, stored with change set items. */
  async describe(q: Q, o: Operation): Promise<string> {
    const p = o.payload;
    switch (o.op) {
      case 'create_object':
        return `Create ${p.typeKey}: ${p.name}`;
      case 'update_object': {
        const cur = (await q.query('select name from objects where id = $1', [o.targetId])).rows[0];
        return `Update ${cur?.name ?? o.targetId}: ${Object.keys(p).join(', ')}`;
      }
      case 'delete_object': {
        const cur = (await q.query('select name from objects where id = $1', [o.targetId])).rows[0];
        return `Delete ${cur?.name ?? o.targetId}`;
      }
      case 'create_relationship': {
        const ends = await this.endNames(q, p.sourceId, p.targetId);
        return `Create ${p.relation} relationship${ends ? `: ${ends}` : ''}`;
      }
      case 'delete_relationship': {
        const r = (await q.query('select relation, source_id, target_id from relationships where id = $1', [o.targetId])).rows[0];
        const ends = r ? await this.endNames(q, r.source_id, r.target_id) : '';
        return `Delete ${r?.relation ?? ''} relationship${ends ? `: ${ends}` : ''}`.replace('  ', ' ');
      }
    }
  }
}
