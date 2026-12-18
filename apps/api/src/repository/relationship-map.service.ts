import { Injectable } from '@nestjs/common';
import { AuthCtx } from '../common/auth-context';
import { DbService } from '../db/db.service';

/** Most relationships one answer carries; the repository is far below this, and the page says so when it is reached. */
const MAX_RELATIONSHIPS = 20000;

export interface End {
  id: string;
  name: string;
  nameAr: string | null;
  typeKey: string;
  layer: string | null;
  unitId: string | null;
  status: string;
}

/**
 * The relationships of the repository seen by department, layer, type, application or element, and the elements that have
 * none (who made them, which department answers for them, and the likely reason). Everything is read through the caller's own
 * organization (row level security), nothing is written.
 */
@Injectable()
export class RelationshipMapService {
  constructor(private readonly db: DbService) {}

  async overview(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const types = (await q.query('select key, layer, name_en as "nameEn", name_ar as "nameAr" from object_types order by layer, key')).rows as { key: string; layer: string; nameEn: string; nameAr: string }[];
      const layerOf = new Map(types.map((t) => [t.key, t.layer]));
      const ends = (
        await q.query(`select id, name, name_ar as "nameAr", type_key as "typeKey", owner_unit_id as "unitId", status from objects`)
      ).rows as Omit<End, 'layer'>[];
      const byId = new Map<string, End>(ends.map((o) => [o.id, { ...o, layer: layerOf.get(o.typeKey) ?? null }]));
      const total = Number((await q.query('select count(*)::int as n from relationships')).rows[0].n);
      const rows = (
        await q.query(
          `select r.id, r.relation, r.label, r.created_at as "createdAt", r.source_id as "sourceId", r.target_id as "targetId", u.name as "createdByName"
           from relationships r left join users u on u.id = r.created_by order by r.created_at desc limit ${MAX_RELATIONSHIPS}`,
        )
      ).rows as any[];
      const relationships = rows
        .map((r) => ({ id: r.id, relation: r.relation, label: r.label, createdAt: r.createdAt, createdByName: r.createdByName, source: byId.get(r.sourceId), target: byId.get(r.targetId) }))
        .filter((r) => r.source && r.target);
      const unitIds = new Set<string>();
      for (const r of relationships) for (const e of [r.source!, r.target!]) if (e.unitId) unitIds.add(e.unitId);
      const units = unitIds.size
        ? (await q.query('select id, name, name_ar as "nameAr" from objects where id = any($1::uuid[]) order by name', [[...unitIds]])).rows
        : [];
      return { total, truncated: total > relationships.length && total > MAX_RELATIONSHIPS, relationships, units, types };
    });
  }

  /** The elements with no relationship at all (in either direction), with who made them and why they may stand alone. */
  async unconnected(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const types = (await q.query('select key, layer from object_types')).rows as { key: string; layer: string }[];
      const layerOf = new Map(types.map((t) => [t.key, t.layer]));
      const rows = (
        await q.query(
          `select o.id, o.type_key as "typeKey", o.name, o.name_ar as "nameAr", o.description, o.status, o.created_at as "createdAt",
                  coalesce(o.attributes->>'owner','') as "ownerText", cu.name as "createdByName",
                  un.id as "unitId", un.name as "unitName", un.name_ar as "unitNameAr",
                  fv.change_set_id as "changeSetId", cs.number as "changeSetNumber", cs.source as "changeSetSource"
           from objects o
           left join users cu on cu.id = o.created_by
           left join objects un on un.id = o.owner_unit_id
           left join lateral (select change_set_id from object_versions v where v.object_id = o.id order by v.version asc, v.changed_at asc limit 1) fv on true
           left join change_sets cs on cs.id = fv.change_set_id
           where not exists (select 1 from relationships r where r.source_id = o.id or r.target_id = o.id)
           order by o.status, o.type_key, o.name`,
        )
      ).rows as any[];
      // elements a change set still waiting for a decision is about to link
      const pending = (
        await q.query(
          `select distinct x.id from (
             select i.payload->>'sourceId' as id from change_set_items i join change_sets cs on cs.id = i.change_set_id where cs.status not in ('applied','rejected','withdrawn')
             union select i.payload->>'targetId' from change_set_items i join change_sets cs on cs.id = i.change_set_id where cs.status not in ('applied','rejected','withdrawn')
           ) x where x.id is not null`,
        )
      ).rows.map((r: any) => r.id as string);
      const waiting = new Set(pending);
      const fresh = Date.now() - 30 * 86_400_000;
      const out = rows.map((r) => {
        const origin = r.changeSetId ? (r.changeSetSource === 'ai' ? 'ai' : 'change_set') : r.createdByName ? 'direct' : 'import';
        const reasons: string[] = [];
        if (waiting.has(r.id)) reasons.push('pending_links');
        if (r.status === 'retired') reasons.push('retired');
        if (new Date(r.createdAt).getTime() > fresh) reasons.push('recent');
        if (!r.unitId && !r.ownerText) reasons.push('no_owner');
        if (origin === 'import') reasons.push('imported');
        if (!reasons.length) reasons.push('unexplained');
        return {
          id: r.id,
          typeKey: r.typeKey,
          layer: layerOf.get(r.typeKey) ?? null,
          name: r.name,
          nameAr: r.nameAr,
          description: r.description ?? '',
          status: r.status,
          createdAt: r.createdAt,
          createdByName: r.createdByName,
          origin,
          changeSetId: r.changeSetId,
          changeSetNumber: r.changeSetNumber === null || r.changeSetNumber === undefined ? null : Number(r.changeSetNumber),
          unit: r.unitId ? { id: r.unitId, name: r.unitName, nameAr: r.unitNameAr } : null,
          ownerText: r.ownerText,
          reasons,
        };
      });
      const total = Number((await q.query('select count(*)::int as n from objects')).rows[0].n);
      return { total, count: out.length, rows: out };
    });
  }
}
