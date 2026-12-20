import { Q, json } from '../db/db.service';

/**
 * When an element is deleted from the repository, whatever keeps its identifier without a foreign key is cleaned in the same transaction,
 * so that nothing is left pointing at an element that is gone: the records of inventory requests (what a request wrote, the existing
 * record it links to, the references in its fields), the history of what an applied request created, and the drawings.
 * (Relationships, owners, versions and the like are cleaned by the database itself.)
 */
export async function forgetObject(q: Q, id: string, opts: { exceptChangeSetId?: string; onChangeSetItemRemoved?: (info: { changeSetId: string; number: number; op: string }) => Promise<void> } = {}): Promise<void> {
  const like = `%${id}%`;

  // the fields of the records: a reference to the element becomes empty, and the checks then say what is missing
  const items = (
    await q.query('select id, target_object_id, applied_object_id, applied_ids, payload from inventory_items where target_object_id = $1 or applied_object_id = $1 or applied_ids::text like $2 or payload::text like $2', [id, like])
  ).rows as { id: string; target_object_id: string | null; applied_object_id: string | null; applied_ids: string[]; payload: unknown }[];
  for (const it of items) {
    const ids = (it.applied_ids ?? []).filter((x) => x !== id);
    await q.query('update inventory_items set target_object_id = $2, applied_object_id = $3, applied_ids = $4::jsonb, payload = $5::jsonb, updated_at = now() where id = $1', [
      it.id,
      it.target_object_id === id ? null : it.target_object_id,
      it.applied_object_id === id ? (ids[0] ?? null) : it.applied_object_id,
      json(ids),
      json(scrub(it.payload, id)),
    ]);
  }

  // what an applied request created, kept for taking it back later
  const events = (await q.query('select id, details from inventory_events where details::text like $1', [like])).rows as { id: string; details: any }[];
  for (const e of events) await q.query('update inventory_events set details = $2::jsonb where id = $1', [e.id, json(scrub(e.details, id))]);

  // change sets still open: an item about an element that is gone can never be applied, so it leaves the change set (the change set that
  // is deleting the element is left alone: it is being applied)
  const open = (
    await q.query(
      `select i.id, i.op, cs.id as cs_id, cs.number from change_set_items i join change_sets cs on cs.id = i.change_set_id
        where cs.status not in ('applied','rejected','withdrawn') and ($3::uuid is null or cs.id <> $3) and (i.target_id = $1 or i.payload::text like $2)`,
      [id, like, opts.exceptChangeSetId ?? null],
    )
  ).rows as { id: string; op: string; cs_id: string; number: number }[];
  for (const it of open) {
    await q.query('delete from change_set_items where id = $1', [it.id]);
    await opts.onChangeSetItemRemoved?.({ changeSetId: it.cs_id, number: Number(it.number), op: it.op });
  }

  // Smart create proposals still being edited: an item that names the element (the existing system it was going to link to, a relationship to it)
  // is dropped, with the relationships that hung on a dropped item
  const proposals = (await q.query("select id, items, duplicates from smart_proposals where status = 'draft' and (items::text like $1 or duplicates::text like $1)", [like])).rows as { id: string; items: any[]; duplicates: any }[];
  for (const pr of proposals) {
    const gone = new Set<string>();
    let items = pr.items ?? [];
    for (const it of items) if (JSON.stringify(it?.data ?? {}).includes(id) && it.kind !== 'relationship') gone.add(it.id);
    items = items.filter((it) => {
      if (gone.has(it?.id)) return false;
      if (it?.kind === 'relationship') {
        const d = it.data ?? {};
        return !JSON.stringify(d).includes(id) && !gone.has(d.source) && !gone.has(d.target);
      }
      return !JSON.stringify(it?.data ?? {}).includes(id);
    });
    await q.query('update smart_proposals set items = $2::jsonb, duplicates = $3::jsonb, updated_at = now() where id = $1', [pr.id, json(items), json(dropRefs(pr.duplicates ?? {}, id))]);
  }

  // the drawings: the box of the element and the lines of its relationships
  const drawings = (await q.query('select id, content from diagrams where content::text like $1', [like])).rows as { id: string; content: { nodes?: any[]; edges?: any[] } }[];
  for (const d of drawings) {
    const c = d.content ?? {};
    const next = {
      ...c,
      nodes: (c.nodes ?? []).filter((n) => n?.objectId !== id),
      edges: (c.edges ?? []).filter((e) => e?.sourceId !== id && e?.targetId !== id),
    };
    await q.query('update diagrams set content = $2::jsonb where id = $1', [d.id, json(next)]);
  }
}

/** A copy of a JSON value without the identifier: a string equal to it becomes null (or leaves its list), a { id } reference to it becomes null. */
export function scrub(v: unknown, id: string): any {
  if (typeof v === 'string') return v === id ? null : v;
  if (Array.isArray(v)) return v.map((x) => scrub(x, id)).filter((x) => x !== null);
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (o.id === id && Object.keys(o).length === 1) return null;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(o)) out[k] = scrub(x, id);
    return out;
  }
  return v;
}

/** Like scrub, and the entries of a list that are objects with this identifier (candidates found by name) leave the list too. */
function dropRefs(v: unknown, id: string): any {
  if (Array.isArray(v)) return v.filter((x) => x !== id && !(x && typeof x === 'object' && (x as any).id === id)).map((x) => dropRefs(x, id));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, dropRefs(x, id)]));
  return v;
}
