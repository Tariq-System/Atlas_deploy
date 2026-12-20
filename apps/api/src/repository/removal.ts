import { Actor } from '../common/auth-context';
import { Q } from '../db/db.service';
import { Catalog } from '../metamodel/metamodel.service';
import { RepositoryOps } from './repository-ops';

/**
 * Taking back what a request or a proposal wrote in the repository. Every element is looked at first:
 *  - safe: nothing but the request itself depends on it, so it goes with the request;
 *  - risky: other elements, drawings or requests depend on it (a core system, for example): it goes only when the person has read
 *    what depends on it and chose to delete it anyway, and then its links go with it;
 *  - blocked: an architecture decision depends on it, so it cannot be deleted (it is retired instead).
 */
export interface ObjectImpact {
  id: string;
  name: string;
  nameAr: string | null;
  typeKey: string;
  level: 'safe' | 'risky' | 'blocked';
  /** A core element: critical, or many things depend on it. The warning says so. */
  core: boolean;
  dependents: {
    relationships: number;
    linked: { name: string; nameAr: string | null; typeKey: string }[];
    diagrams: string[];
    decisions: string[];
    requests: string[];
    edited: boolean;
  };
}

/** `except`: what goes together with the request and so is not a dependent: its own request, its own diagram and its own decision drafts. */
export async function assessObjects(q: Q, ids: string[], ownRelationships: string[], except?: { inventoryRequestId?: string; diagramId?: string | null; decisionIds?: string[] }): Promise<ObjectImpact[]> {
  if (!ids.length) return [];
  const rows = (await q.query('select id, name, name_ar as "nameAr", type_key as "typeKey", version, attributes from objects where id = any($1::uuid[]) order by created_at', [ids])).rows as any[];
  const out: ObjectImpact[] = [];
  for (const o of rows) {
    const like = `%${o.id}%`;
    const rels = Number((await q.query('select count(*)::int as n from relationships where (source_id = $1 or target_id = $1) and not (id = any($2::uuid[]))', [o.id, ownRelationships])).rows[0].n);
    const linked = (
      await q.query(
        `select x.name, x.name_ar as "nameAr", x.type_key as "typeKey" from relationships r
           join objects x on x.id = case when r.source_id = $1 then r.target_id else r.source_id end
          where (r.source_id = $1 or r.target_id = $1) and not (r.id = any($2::uuid[])) limit 6`,
        [o.id, ownRelationships],
      )
    ).rows;
    const noDiagram = except?.diagramId ?? '00000000-0000-0000-0000-000000000000';
    const noDecisions = (except?.decisionIds?.length ? except.decisionIds : ['00000000-0000-0000-0000-000000000000']) as string[];
    const diagrams = (await q.query('select name from diagrams where content::text like $1 and id <> $2 order by name limit 6', [like, noDiagram])).rows.map((x: any) => x.name as string);
    const decisions = (await q.query('select d.number from decision_elements e join decisions d on d.id = e.decision_id where e.object_id = $1 and not (d.id = any($2::uuid[])) order by d.number', [o.id, noDecisions])).rows.map((x: any) => `ADR-${String(x.number).padStart(4, '0')}`);
    const requests = (
      await q.query('select distinct r.code from inventory_items i join inventory_requests r on r.id = i.request_id where r.id <> $3 and (i.target_object_id = $1 or i.payload::text like $2 or i.applied_ids::text like $2) limit 6', [o.id, like, except?.inventoryRequestId ?? '00000000-0000-0000-0000-000000000000'])
    ).rows.map((x: any) => x.code as string);
    const edited = Number(o.version) > 1;
    const level = decisions.length ? 'blocked' : rels || diagrams.length || requests.length || edited ? 'risky' : 'safe';
    const crit = String(o.attributes?.criticality ?? '');
    const core = decisions.length > 0 || crit === 'critical' || crit === 'high' || rels >= 5 || diagrams.length >= 2;
    out.push({ id: o.id, name: o.name, nameAr: o.nameAr, typeKey: o.typeKey, level, core, dependents: { relationships: rels, linked, diagrams, decisions, requests, edited } });
  }
  return out;
}

/** Delete what may go: the links the request made first, then the safe elements, and the risky ones the person asked for. */
export async function removeObjects(
  q: Q,
  ops: RepositoryOps,
  catalog: Catalog,
  actor: Actor,
  impacts: ObjectImpact[],
  ownRelationships: string[],
  force: Set<string>,
): Promise<{ removed: string[]; kept: { id: string; name: string; reason: string }[] }> {
  const removed: string[] = [];
  const kept: { id: string; name: string; reason: string }[] = [];
  for (const rid of ownRelationships) {
    if (!(await q.query('select 1 from relationships where id = $1', [rid])).rows.length) continue;
    const op = await ops.validate(q, { op: 'delete_relationship', targetId: rid, payload: {} }, catalog);
    await ops.apply(q, { actor }, op);
  }
  for (const o of impacts) {
    if (o.level === 'blocked') {
      kept.push({ id: o.id, name: o.name, reason: 'has_decisions' });
      continue;
    }
    if (o.level === 'risky' && !force.has(o.id)) {
      kept.push({ id: o.id, name: o.name, reason: 'has_dependents' });
      continue;
    }
    try {
      const op = await ops.validate(q, { op: 'delete_object', targetId: o.id, payload: {} }, catalog);
      await ops.apply(q, { actor }, op); // its links, and every reference to it, go with it
      removed.push(o.name);
    } catch {
      kept.push({ id: o.id, name: o.name, reason: 'refused' });
    }
  }
  return { removed, kept };
}
