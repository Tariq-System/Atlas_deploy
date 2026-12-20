import { Injectable } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { AuthCtx } from '../common/auth-context';
import { clampInt, isUuid } from '../common/util';
import { DbService, Q } from '../db/db.service';
import { badRequest, conflict, notFound } from '../errors';
import { AiService } from '../departments/ai.service';
import { compareNames, normName, sharedWords } from '../common/names';
import { GovernanceService } from '../governance/governance.service';
import { MetamodelService } from '../metamodel/metamodel.service';
import { Operation, RepositoryOps } from './repository-ops';

const OBJ_COLS = `o.id, o.type_key as "typeKey", o.name, o.name_ar as "nameAr", o.description, o.status, o.attributes, o.version,
  o.created_at as "createdAt", o.updated_at as "updatedAt", o.created_by as "createdBy", o.updated_by as "updatedBy", o.owner_unit_id as "ownerUnitId"`;

export type WriteResult =
  | { routed: false; id: string; kind: 'object' | 'relationship' }
  | { routed: true; changeSetId: string; number?: number; status?: string; seq?: number };

/** Weight of each quality dimension in the score of an element. Attributes carry the most, since a record that is filled in is what makes the repository useful. */
const QUALITY_WEIGHTS: Record<string, number> = { attributes: 40, connection: 20, owner: 15, description: 15, freshness: 10 };

export type QualityBand = 'critical' | 'poor' | 'fair' | 'good' | 'excellent';
/** The class of an element or of the whole repository by its score. */
function qualityBand(score: number): QualityBand {
  return score < 50 ? 'critical' : score < 70 ? 'poor' : score < 85 ? 'fair' : score < 95 ? 'good' : 'excellent';
}

export interface QualityElement {
  id: string;
  typeKey: string;
  name: string;
  nameAr: string | null;
  score: number;
  band: QualityBand;
  attrFilled: number;
  attrPossible: number;
  missing: string[];
  flags: string[];
  /** when the element was added to the repository (ISO time) */
  createdAt: string;
}

@Injectable()
export class RepositoryService {
  constructor(
    private readonly db: DbService,
    private readonly ops: RepositoryOps,
    private readonly gov: GovernanceService,
    private readonly mm: MetamodelService,
    private readonly auth: AuthService,
    private readonly ai: AiService,
  ) {}

  // -------------------------------------------------------- duplicate checks

  /** Elements with the same or a similar name (English or Arabic), and, when a description is given, the opinion of the language model. */
  async check(ctx: AuthCtx, input: { typeKey?: string; name?: string; nameAr?: string; description?: string; excludeId?: string }) {
    const name = String(input?.name ?? '').trim().slice(0, 200);
    const nameAr = String(input?.nameAr ?? '').trim().slice(0, 200);
    const description = String(input?.description ?? '').trim().slice(0, 2000);
    const exclude = input?.excludeId && isUuid(input.excludeId) ? input.excludeId : null;
    const rows: any[] = await this.db.tx(ctx, async (q) => (await q.query(`select o.id, o.type_key as "typeKey", o.name, o.name_ar as "nameAr", o.description, o.status from objects o ${exclude ? 'where o.id <> $1' : ''} limit 20001`, exclude ? [exclude] : [])).rows);
    const truncated = rows.length > 20000;
    if (truncated) rows.length = 20000;
    const matches: { id: string; typeKey: string; name: string; nameAr: string | null; match: 'exact' | 'similar'; sameType: boolean; by?: 'description' }[] = [];
    const descKey = normName(description);
    for (const o of rows) {
      const m = [compareNames(name, o.name), compareNames(nameAr, o.nameAr), compareNames(name, o.nameAr), compareNames(nameAr, o.name)].reduce<'exact' | 'similar' | null>((best, x) => (best === 'exact' || x === 'exact' ? 'exact' : x ?? best), null);
      if (m) matches.push({ id: o.id, typeKey: o.typeKey, name: o.name, nameAr: o.nameAr, match: m, sameType: o.typeKey === input?.typeKey });
      // the same description word for word (long enough to mean something) is a repeat even under another name
      else if (descKey.length >= 20 && normName(o.description ?? '') === descKey) matches.push({ id: o.id, typeKey: o.typeKey, name: o.name, nameAr: o.nameAr, match: 'exact', sameType: o.typeKey === input?.typeKey, by: 'description' });
    }
    matches.sort((a, b) => Number(b.match === 'exact') - Number(a.match === 'exact') || Number(b.sameType) - Number(a.sameType) || a.name.localeCompare(b.name));
    let review: { verdict: string; reason: string; related: { id: string; name: string; nameAr: string | null; typeKey: string } | null } | null = null;
    if (description.length >= 20 && name && this.ai.enabled) {
      // the elements that share the most words with the new one (names count double), same type first
      const text = `${name} ${nameAr} ${name} ${nameAr} ${description}`;
      const ranked = rows
        .map((o) => ({ o, s: sharedWords(text, `${o.name} ${o.nameAr ?? ''} ${o.name} ${o.nameAr ?? ''} ${o.description ?? ''}`) + (o.typeKey === input?.typeKey ? 1 : 0) }))
        .filter((x) => x.s > 1)
        .sort((a, b) => b.s - a.s)
        .slice(0, 25);
      if (ranked.length) {
        const existing = ranked.map((x, i) => ({ index: i + 1, type: x.o.typeKey, name: x.o.name, nameAr: x.o.nameAr ?? undefined, description: x.o.description ?? '' }));
        const r = await this.ai.reviewObject({ type: input?.typeKey ?? '', name, nameAr, description, existing });
        if (r) {
          const rel = r.related ? ranked[r.related - 1]?.o : null;
          review = { verdict: r.verdict, reason: r.reason, related: rel ? { id: rel.id, name: rel.name, nameAr: rel.nameAr, typeKey: rel.typeKey } : null };
        }
      }
    }
    return { matches: matches.slice(0, 8), ai: review, aiEnabled: this.ai.enabled, truncated };
  }

  /**
   * A new element whose description repeats another's word for word is refused when it comes from the form. The name rule lives in the
   * core (`RepositoryOps.validate`); descriptions stay here because bulk loads legitimately share boilerplate text.
   */
  async assertNoRepeatedDescription(ctx: AuthCtx, payload: any) {
    const description = String(payload?.description ?? '').trim();
    if (normName(description).length < 20 || !String(payload?.name ?? '').trim()) return; // an empty name is reported as such first
    const { matches } = await this.check(ctx, { typeKey: payload?.typeKey, name: payload?.name, nameAr: payload?.nameAr, description });
    const hit = matches.find((m) => m.by === 'description');
    if (hit) throw conflict('duplicate_description', { id: hit.id, name: hit.name });
  }

  // ---------------------------------------------------------------- reads

  async list(ctx: AuthCtx, f: { type?: string; q?: string; status?: string; owner?: string; layer?: string; unit?: string; linkedTo?: string; limit?: number; offset?: number; ids?: string[] }) {
    const limit = clampInt(f.limit, 50, 1, 500);
    const offset = clampInt(f.offset, 0, 0, 1_000_000);
    return this.db.tx(ctx, async (q) => {
      const params: any[] = [];
      const where: string[] = [];
      if (f.type) {
        params.push(f.type);
        where.push(`o.type_key = $${params.length}`);
      }
      if (f.status) {
        params.push(f.status);
        where.push(`o.status = $${params.length}`);
      }
      if (f.owner) {
        // a dash filters the elements that have no owner at all
        if (f.owner === '-') where.push("coalesce(o.attributes->>'owner','') = ''");
        else {
          params.push(f.owner);
          where.push(`o.attributes->>'owner' = $${params.length}`);
        }
      }
      if (f.unit) {
        // the elements a department (organization unit) owns; a dash filters those owned by no unit
        if (f.unit === '-') where.push('o.owner_unit_id is null');
        else {
          params.push(isUuid(f.unit) ? f.unit : '00000000-0000-0000-0000-000000000000');
          where.push(`o.owner_unit_id = $${params.length}`);
        }
      }
      if (f.linkedTo) {
        // the elements connected to one element (a system, for example) by a relationship, in either direction
        params.push(isUuid(f.linkedTo) ? f.linkedTo : '00000000-0000-0000-0000-000000000000');
        where.push(`o.id in (select target_id from relationships where source_id = $${params.length} union select source_id from relationships where target_id = $${params.length})`);
      }
      if (f.layer) {
        params.push(f.layer);
        where.push(`o.type_key in (select key from object_types where layer = $${params.length})`);
      }
      if (f.q) {
        params.push(`%${f.q.replace(/[%_]/g, '\\$&')}%`);
        where.push(`(o.name ilike $${params.length} or coalesce(o.name_ar,'') ilike $${params.length} or coalesce(o.description,'') ilike $${params.length})`);
      }
      if (f.ids?.length) {
        params.push(f.ids.filter(isUuid));
        where.push(`o.id = any($${params.length}::uuid[])`);
      }
      const w = where.length ? `where ${where.join(' and ')}` : '';
      const total = Number((await q.query(`select count(*)::int as n from objects o ${w}`, params)).rows[0].n);
      const rows = (await q.query(`select ${OBJ_COLS} from objects o ${w} order by o.type_key, o.name limit ${limit} offset ${offset}`, params)).rows;
      return { total, rows };
    });
  }

  /** The departments (organization units) that own elements, with how many each owns, for the department filter. */
  async units(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) =>
      (
        await q.query(
          `select u.id, u.name, u.name_ar as "nameAr", count(o.id)::int as n from objects o join objects u on u.id = o.owner_unit_id
           group by u.id, u.name, u.name_ar order by u.name`,
        )
      ).rows,
    );
  }

  /** The owners written on elements, with the number of elements each one owns, for the owner filter. */
  async owners(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) =>
      (await q.query("select attributes->>'owner' as owner, count(*)::int as n from objects where coalesce(attributes->>'owner','') <> '' group by 1 order by 1")).rows,
    );
  }

  async get(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('object_not_found');
    return this.db.tx(ctx, async (q) => {
      const obj = (await q.query(`select ${OBJ_COLS} from objects o where o.id = $1`, [id])).rows[0];
      if (!obj) throw notFound('object_not_found');
      const type = (await q.query('select key, layer, name_en as "nameEn", name_ar as "nameAr", attributes from object_types where key = $1', [obj.typeKey])).rows[0];
      const rel = `r.id, r.relation, r.label, r.created_at as "createdAt"`;
      const outgoing = (
        await q.query(
          `select ${rel}, o.id as "otherId", o.name as "otherName", o.name_ar as "otherNameAr", o.type_key as "otherType" from relationships r join objects o on o.id = r.target_id where r.source_id = $1 order by r.relation, o.name`,
          [id],
        )
      ).rows;
      const incoming = (
        await q.query(
          `select ${rel}, o.id as "otherId", o.name as "otherName", o.name_ar as "otherNameAr", o.type_key as "otherType" from relationships r join objects o on o.id = r.source_id where r.target_id = $1 order by r.relation, o.name`,
          [id],
        )
      ).rows;
      const versions = (
        await q.query(
          `select v.version, v.action, v.changed_at as "changedAt", v.change_set_id as "changeSetId", u.name as "changedByName", v.snapshot
           from object_versions v left join users u on u.id = v.changed_by where v.object_id = $1 order by v.version desc, v.changed_at desc`,
          [id],
        )
      ).rows;
      const pending = (
        await q.query(
          `select distinct cs.id, cs.number, cs.title, cs.status from change_set_items i join change_sets cs on cs.id = i.change_set_id
           where cs.status not in ('applied','rejected','withdrawn') and (i.target_id = $1::uuid or i.payload->>'sourceId' = $1::text or i.payload->>'targetId' = $1::text)`,
          [id],
        )
      ).rows;
      return { ...obj, type, outgoing, incoming, versions, pendingChangeSets: pending };
    });
  }

  async stats(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const n = async (sql: string) => Number((await q.query<{ n: number }>(sql)).rows[0].n);
      const byType = (await q.query('select type_key as "typeKey", count(*)::int as n from objects group by type_key order by n desc')).rows;
      const byLayer = (await q.query('select t.layer, count(*)::int as n from objects o join object_types t on t.key = o.type_key group by t.layer order by n desc')).rows;
      return {
        objects: await n('select count(*)::int as n from objects'),
        relationships: await n('select count(*)::int as n from relationships'),
        diagrams: await n('select count(*)::int as n from diagrams'),
        byType,
        byLayer,
        withoutOwner: await n("select count(*)::int as n from objects where coalesce(attributes->>'owner','') = ''"),
      };
    });
  }

  /**
   * Impact analysis (S8-a): which elements are reachable from this one through relationships, and how far.
   * The walk follows relationships in both directions up to `depth` hops, so the result is "what is connected to it",
   * grouped by distance. Retired elements are reported but not walked through.
   */
  async impact(ctx: AuthCtx, id: string, depthIn?: number) {
    if (!isUuid(id)) throw notFound('object_not_found');
    const depth = clampInt(depthIn, 2, 1, 5);
    return this.db.tx(ctx, async (q) => {
      const root = (await q.query('select id, type_key as "typeKey", name, name_ar as "nameAr", status from objects where id = $1', [id])).rows[0];
      if (!root) throw notFound('object_not_found');
      const edges = (await q.query('select id, relation, source_id as "s", target_id as "t" from relationships limit 50000')).rows as { id: string; relation: string; s: string; t: string }[];
      const adj = new Map<string, { to: string; relation: string; out: boolean }[]>();
      const put = (a: string, e: { to: string; relation: string; out: boolean }) => (adj.get(a) ?? adj.set(a, []).get(a)!).push(e);
      for (const e of edges) {
        put(e.s, { to: e.t, relation: e.relation, out: true });
        put(e.t, { to: e.s, relation: e.relation, out: false });
      }
      const seen = new Map<string, { distance: number; relation: string; out: boolean; from: string }>();
      seen.set(id, { distance: 0, relation: '', out: true, from: '' });
      let frontier = [id];
      for (let d = 1; d <= depth && frontier.length; d++) {
        const next: string[] = [];
        for (const cur of frontier) {
          for (const e of adj.get(cur) ?? []) {
            if (seen.has(e.to) || seen.size > 600) continue;
            seen.set(e.to, { distance: d, relation: e.relation, out: e.out, from: cur });
            next.push(e.to);
          }
        }
        frontier = next;
      }
      const ids = [...seen.keys()].filter((x) => x !== id);
      const rows = ids.length ? (await q.query('select id, type_key as "typeKey", name, name_ar as "nameAr", status from objects where id = any($1::uuid[])', [ids])).rows : [];
      const nodes = rows
        .map((o: any) => ({ ...o, ...seen.get(o.id)! }))
        .sort((a: any, b: any) => a.distance - b.distance || a.typeKey.localeCompare(b.typeKey) || a.name.localeCompare(b.name));
      const byType: Record<string, number> = {};
      for (const n of nodes) byType[n.typeKey] = (byType[n.typeKey] ?? 0) + 1;
      const byDistance: Record<string, number> = {};
      for (const n of nodes) byDistance[String(n.distance)] = (byDistance[String(n.distance)] ?? 0) + 1;
      const links = edges.filter((e) => seen.has(e.s) && seen.has(e.t)).map((e) => ({ id: e.id, relation: e.relation, source: e.s, target: e.t }));
      return { root, depth, total: nodes.length, truncated: seen.size > 600, byType, byDistance, nodes, links };
    });
  }

  /**
   * The notice for an element (what deleting or retiring it would cost): what is attached to it, grouped by kind, a level and
   * the sentences that explain it. Nothing is changed; the figures come from the tables that hold them.
   */
  async deletionRisk(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('object_not_found');
    return this.db.tx(ctx, async (q) => {
      const o = (await q.query('select id, type_key as "typeKey", name, name_ar as "nameAr", status, attributes from objects where id = $1', [id])).rows[0];
      if (!o) throw notFound('object_not_found');
      const n = async (sql: string) => Number((await q.query(sql, [id])).rows[0].n ?? 0);
      const outgoing = await n('select count(*)::int as n from relationships where source_id = $1');
      const incoming = await n('select count(*)::int as n from relationships where target_id = $1');
      const serves = await n("select count(distinct target_id)::int as n from relationships where source_id = $1 and relation in ('serving','realization','flow','triggering')");
      const dependsOn = await n("select count(distinct source_id)::int as n from relationships where target_id = $1 and relation in ('serving','realization','flow','triggering')");
      const diagrams = await n("select count(*)::int as n from diagrams d where d.content->'nodes' @> jsonb_build_array(jsonb_build_object('objectId', $1::text))");
      const decisions = await n('select count(*)::int as n from decision_elements where object_id = $1');
      const licenses = await n('select count(*)::int as n from licenses where asset_object_id = $1');
      const departments = await n('select count(*)::int as n from departments where org_object_id = $1');
      const children = await n("select count(*)::int as n from relationships where target_id = $1 and relation in ('composition','aggregation')");
      const pending = await n("select count(*)::int as n from change_set_items i join change_sets c on c.id = i.change_set_id where c.status in ('draft','in_review','approved') and (i.target_id = $1 or i.payload::text like '%' || $1::text || '%')");
      const facts = { outgoing, incoming, serves, dependsOn, diagrams, decisions, licenses, departments, parts: children, pendingChanges: pending };
      // each finding is a code the interface turns into a sentence, with its weight
      const findings: { code: string; n: number; weight: number }[] = [];
      const add = (code: string, count: number, weight: number) => count > 0 && findings.push({ code, n: count, weight: Math.min(30, weight * count) });
      add('dependents', serves, 6);
      add('relationships', outgoing + incoming, 1.5);
      add('diagrams', diagrams, 4);
      add('decisions', decisions, 10);
      add('licenses', licenses, 8);
      add('departments', departments, 25);
      add('parts', children, 3);
      add('pending', pending, 12);
      const score = Math.min(100, Math.round(findings.reduce((a, f) => a + f.weight, 0)));
      const level = score >= 60 ? 'high' : score >= 25 ? 'medium' : score > 0 ? 'low' : 'none';
      return { object: o, level, score, facts, findings };
    });
  }

  /** Repository quality (phase 0/1): how complete and connected the records are, with the worst offenders listed. */
  async quality(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const total = Number((await q.query("select count(*)::int as n from objects where status = 'active'")).rows[0].n);
      const list = async (where: string) =>
        (await q.query(`select o.id, o.type_key as "typeKey", o.name, o.name_ar as "nameAr" from objects o where o.status = 'active' and ${where} order by o.type_key, o.name limit 50`)).rows;
      const count = async (where: string) => Number((await q.query(`select count(*)::int as n from objects o where o.status = 'active' and ${where}`)).rows[0].n);
      const checks = {
        isolated: "not exists (select 1 from relationships r where r.source_id = o.id or r.target_id = o.id)",
        noOwner: "coalesce(o.attributes->>'owner','') = ''",
        noDescription: "coalesce(trim(o.description),'') = ''",
        // an owner written as text that points at no organization unit (an owner outside the corporation is allowed)
        ownerNotLinked: "coalesce(o.attributes->>'owner','') <> '' and o.owner_unit_id is null and o.type_key <> 'organization_unit' and o.attributes->>'owner' not in ('جهة خارجية','External party')",
        namingRule: "(o.name ~ '^\\s|\\s$|\\s{2,}' or o.name !~ '^[A-Za-z\\u0600-\\u06FF]')",
        stale: "o.updated_at < now() - interval '365 days'",
      } as const;
      const result: Record<string, { count: number; rate: number; sample: any[] }> = {};
      for (const [k, where] of Object.entries(checks)) {
        const n = await count(where);
        result[k] = { count: n, rate: total ? Math.round((1000 * n) / total) / 10 : 0, sample: n ? await list(where) : [] };
      }
      // rules of the office methodology that the repository can check by itself: they do not change the score above
      const rules = {
        'B-1': "o.type_key = 'capability' and not exists (select 1 from relationships r where r.target_id = o.id and r.relation = 'realization')",
        'C-2': "o.type_key = 'application_service' and not exists (select 1 from relationships r where r.source_id = o.id and r.relation = 'serving')",
        'D-2': "o.type_key = 'application_component' and not exists (select 1 from relationships r join objects s on s.id = r.source_id where r.target_id = o.id and s.type_key in ('technology_service','system_software','node','device','artifact')) and not exists (select 1 from relationships r join objects s on s.id = r.source_id where r.target_id = o.id and r.relation = 'composition' and s.type_key = 'application_component')",
      } as const;
      const methodology: { id: string; count: number; sample: any[] }[] = [];
      for (const [id, where] of Object.entries(rules)) {
        const c = await count(where);
        methodology.push({ id, count: c, sample: c ? await list(where) : [] });
      }
      // methodology rule M-10: a diagram shows at most 40 elements, larger ones are split
      const MAX_DIAGRAM_ELEMENTS = 40;
      const big = (await q.query("select id, name, jsonb_array_length(content->'nodes')::int as nodes from diagrams where jsonb_array_length(coalesce(content->'nodes', '[]'::jsonb)) > $1 order by nodes desc limit 20", [MAX_DIAGRAM_ELEMENTS])).rows;
      // ---- the score: every active element gets its own score, and the repository score is their mean ----
      const catalog = await this.mm.loadCatalog(q);
      const rows = (
        await q.query(
          `select o.id, o.type_key as "typeKey", o.name, o.name_ar as "nameAr", o.attributes, o.created_at as "createdAt",
                  coalesce(trim(o.description),'') <> '' as "hasDescription",
                  o.owner_unit_id is not null as "ownerLinked",
                  coalesce(o.attributes->>'owner','') as "ownerText",
                  exists (select 1 from relationships r where r.source_id = o.id or r.target_id = o.id) as "connected",
                  o.updated_at < now() - interval '365 days' as "stale",
                  (o.name ~ '^\\s|\\s$|\\s{2,}' or o.name !~ '^[A-Za-z\\u0600-\\u06FF]') as "badName"
           from objects o where o.status = 'active'`,
        )
      ).rows as any[];
      const EXTERNAL = ['جهة خارجية', 'External party'];
      const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
      const round1 = (n: number) => Math.round(n * 10) / 10;
      const dimSums: Record<string, { sum: number; n: number; failing: number }> = {};
      for (const d of Object.keys(QUALITY_WEIGHTS)) dimSums[d] = { sum: 0, n: 0, failing: 0 };
      const perType = new Map<string, { objects: number; filled: number; possible: number; scores: number[]; missing: Map<string, number> }>();
      const elements: QualityElement[] = [];
      for (const r of rows) {
        const def = catalog.types.get(r.typeKey);
        const attrs = ((def?.attributes ?? []) as { key: string }[]).filter((a) => a.key !== 'owner'); // the owner has its own dimension
        const missing: string[] = [];
        for (const a of attrs) {
          const v = r.attributes?.[a.key];
          if (v === undefined || v === null || v === '') missing.push(a.key);
        }
        const dims: Record<string, number | null> = {
          attributes: attrs.length ? (100 * (attrs.length - missing.length)) / attrs.length : null,
          connection: r.connected ? 100 : 0,
          owner: r.typeKey === 'organization_unit' ? null : r.ownerLinked ? 100 : r.ownerText && EXTERNAL.includes(r.ownerText) ? 100 : r.ownerText ? 50 : 0,
          description: r.hasDescription ? 100 : 0,
          freshness: r.stale ? 0 : 100,
        };
        let wSum = 0;
        let sSum = 0;
        for (const [d, v] of Object.entries(dims)) {
          if (v === null) continue;
          wSum += QUALITY_WEIGHTS[d];
          sSum += QUALITY_WEIGHTS[d] * v;
          dimSums[d].sum += v;
          dimSums[d].n += 1;
          if (v < 100) dimSums[d].failing += 1;
        }
        const score = round1(wSum ? sSum / wSum : 0);
        const e = perType.get(r.typeKey) ?? perType.set(r.typeKey, { objects: 0, filled: 0, possible: 0, scores: [], missing: new Map() }).get(r.typeKey)!;
        e.objects += 1;
        e.filled += attrs.length - missing.length;
        e.possible += attrs.length;
        e.scores.push(score);
        for (const k of missing) e.missing.set(k, (e.missing.get(k) ?? 0) + 1);
        elements.push({
          id: r.id,
          typeKey: r.typeKey,
          name: r.name,
          nameAr: r.nameAr,
          score,
          band: qualityBand(score),
          attrFilled: attrs.length - missing.length,
          attrPossible: attrs.length,
          missing,
          createdAt: new Date(r.createdAt).toISOString(),
          flags: [
            ...(!r.connected ? ['isolated'] : []),
            ...(dims.owner === 0 ? ['noOwner'] : dims.owner === 50 ? ['ownerNotLinked'] : []),
            ...(!r.hasDescription ? ['noDescription'] : []),
            ...(r.stale ? ['stale'] : []),
            ...(r.badName ? ['namingRule'] : []),
          ],
        });
      }
      elements.sort((a, b) => a.score - b.score || a.name.localeCompare(b.name));
      const overall = round1(mean(elements.map((e) => e.score)));
      const dimensions = Object.entries(QUALITY_WEIGHTS).map(([key, weight]) => ({
        key,
        weight,
        percent: dimSums[key].n ? round1(dimSums[key].sum / dimSums[key].n) : 100,
        applicable: dimSums[key].n,
        failing: dimSums[key].failing,
      }));
      const bands: Record<string, number> = { critical: 0, poor: 0, fair: 0, good: 0, excellent: 0 };
      for (const e of elements) bands[e.band] += 1;
      const types = [...perType.entries()]
        .map(([typeKey, e]) => ({
          typeKey,
          objects: e.objects,
          filled: e.filled,
          possible: e.possible,
          percent: e.possible ? round1((100 * e.filled) / e.possible) : 100,
          score: round1(mean(e.scores)),
          band: qualityBand(mean(e.scores)),
          missing: [...e.missing.entries()].sort((a, b) => b[1] - a[1]).map(([key, n]) => ({ key, n })),
        }))
        .sort((a, b) => a.score - b.score);
      const attributes = types
        .flatMap((t) => t.missing.map((m) => ({ typeKey: t.typeKey, key: m.key, missing: m.n, objects: t.objects, percent: round1((100 * m.n) / t.objects) })))
        .sort((a, b) => b.percent - a.percent || b.missing - a.missing);
      const filledAll = types.reduce((s, c) => s + c.filled, 0);
      const possibleAll = types.reduce((s, c) => s + c.possible, 0);
      const completeness = types.map((t) => ({ typeKey: t.typeKey, objects: t.objects, filled: t.filled, possible: t.possible, percent: t.percent, missing: t.missing.slice(0, 4) }));
      // elements of the same type that carry the same name once spaces, case and diacritics are ignored
      const names = (await q.query("select id, type_key as \"typeKey\", name, name_ar as \"nameAr\" from objects where status = 'active'")).rows as any[];
      const groups = new Map<string, any[]>();
      for (const n of names) {
        const k = `${n.typeKey}|${normName(n.name)}`;
        (groups.get(k) ?? groups.set(k, []).get(k)!).push(n);
      }
      const duplicates = [...groups.values()].filter((g) => g.length > 1);
      return {
        total,
        score: total ? overall : 0,
        grade: qualityBand(overall),
        dimensions,
        bands,
        elements: elements.slice(0, 5000),
        types,
        attributes,
        checks: result,
        methodology,
        completeness: { percent: possibleAll ? round1((100 * filledAll) / possibleAll) : 100, types: completeness },
        duplicates: { count: duplicates.length, sample: duplicates.slice(0, 20) },
        diagramSize: { limit: MAX_DIAGRAM_ELEMENTS, count: big.length, sample: big },
      };
    });
  }

  async relationships(ctx: AuthCtx, f: { objectId?: string; limit?: number }) {
    const limit = clampInt(f.limit, 500, 1, 2000);
    return this.db.tx(ctx, async (q) => {
      const params: any[] = [];
      let where = '';
      if (f.objectId) {
        if (!isUuid(f.objectId)) return [];
        params.push(f.objectId);
        where = 'where r.source_id = $1 or r.target_id = $1';
      }
      return (
        await q.query(
          `select r.id, r.relation, r.label, r.source_id as "sourceId", r.target_id as "targetId", s.name as "sourceName", s.type_key as "sourceType", t.name as "targetName", t.type_key as "targetType"
           from relationships r join objects s on s.id = r.source_id join objects t on t.id = r.target_id ${where} order by r.created_at limit ${limit}`,
          params,
        )
      ).rows;
    });
  }

  // --------------------------------------------------------------- writes

  /** Types touched by an operation, to decide whether the policy governs it. */
  private async typesTouched(q: Q, o: Operation): Promise<string[]> {
    switch (o.op) {
      case 'create_object':
        return [String(o.payload?.typeKey ?? '')];
      case 'update_object':
      case 'delete_object': {
        if (!isUuid(o.targetId)) throw notFound('object_not_found');
        const r = (await q.query('select type_key from objects where id = $1', [o.targetId])).rows[0];
        if (!r) throw notFound('object_not_found');
        return [r.type_key];
      }
      case 'create_relationship': {
        const ids = [o.payload?.sourceId, o.payload?.targetId].filter(isUuid);
        if (ids.length !== 2) throw badRequest('invalid_relationship_ends');
        const rows = (await q.query('select type_key from objects where id = any($1::uuid[])', [ids])).rows;
        if (rows.length < 1) throw notFound('object_not_found');
        return rows.map((r) => r.type_key);
      }
      case 'delete_relationship': {
        if (!isUuid(o.targetId)) throw notFound('relationship_not_found');
        const rows = (await q.query('select s.type_key as a, t.type_key as b from relationships r join objects s on s.id = r.source_id join objects t on t.id = r.target_id where r.id = $1', [o.targetId])).rows;
        if (!rows[0]) throw notFound('relationship_not_found');
        return [rows[0].a, rows[0].b];
      }
    }
    return [];
  }

  /**
   * Write entry point used by the API. Governed edits (and any edit that names a draft change set)
   * are routed to the approval path instead of changing the repository directly.
   */
  async write(ctx: AuthCtx, o: Operation, changeSetId?: string, diagramId?: string): Promise<WriteResult> {
    // the diagram an edit was drawn on: the change set it creates remembers it, and goes with the diagram when that is deleted
    const mark = async (q: Q, id: string) => {
      if (diagramId && isUuid(diagramId)) await q.query('update change_sets set diagram_id = $2 where id = $1 and diagram_id is null', [id, diagramId]);
    };
    return this.db.tx(ctx, async (q) => {
      if (changeSetId) {
        if (!isUuid(changeSetId)) throw notFound('change_set_not_found');
        const cs = (await q.query('select id, created_by, status from change_sets where id = $1 for update', [changeSetId])).rows[0];
        if (!cs) throw notFound('change_set_not_found');
        if (cs.created_by !== ctx.userId) throw badRequest('not_change_set_author');
        if (cs.status !== 'draft') throw badRequest('change_set_not_draft');
        const item = await this.gov.appendItem(q, ctx.orgId, changeSetId, o);
        await mark(q, changeSetId);
        return { routed: true as const, changeSetId, seq: item.seq };
      }
      const policy = await this.gov.loadPolicy(q);
      const types = await this.typesTouched(q, o);
      if (this.gov.isGoverned(policy, types, o.op)) {
        const catalog = await this.mm.loadCatalog(q);
        const clean = await this.ops.validate(q, o, catalog); // reject invalid edits before they reach reviewers
        const title = await this.ops.describe(q, clean);
        const routed = await this.gov.routeSingle(ctx, q, clean, title);
        await mark(q, routed.changeSetId);
        return routed;
      }
      const catalog = await this.mm.loadCatalog(q);
      const clean = await this.ops.validate(q, o, catalog);
      const res = await this.ops.apply(q, { actor: this.auth.actor(ctx) }, clean);
      return { routed: false as const, ...res };
    });
  }
}
