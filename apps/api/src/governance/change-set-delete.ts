import { AuditService } from '../audit/audit.service';
import { Actor } from '../common/auth-context';
import { Q } from '../db/db.service';

/**
 * Deletes change sets for good, with everything that hangs on them: their items, their workflow events, the notifications that point at
 * them, and the link a smart proposal keeps (the proposal goes back to "discarded"). An applied change set is never deleted here: what it
 * changed is already in the repository, and it is the record of who approved it. The number of a deleted change set is kept in the audit
 * log, so that the number is never given to another one.
 */
export async function deleteChangeSets(q: Q, audit: AuditService, actor: Actor, ids: string[], why: string): Promise<{ id: string; number: number; title: string }[]> {
  if (!ids.length) return [];
  const rows = (await q.query("select id, number::int as number, title from change_sets where id = any($1::uuid[]) and status <> 'applied' order by number", [ids])).rows as { id: string; number: number; title: string }[];
  if (!rows.length) return [];
  const gone = rows.map((r) => r.id);
  await q.query("update smart_proposals set change_set_id = null, status = 'discarded', updated_at = now() where change_set_id = any($1::uuid[]) and status <> 'applied'", [gone]);
  await q.query('delete from workflow_events where subject_id = any($1::uuid[])', [gone]);
  await q.query("delete from notifications n where exists (select 1 from unnest($1::uuid[]) u where n.link like '%' || u::text || '%')", [gone]);
  await q.query('delete from change_sets where id = any($1::uuid[])', [gone]);
  for (const r of rows) await audit.log(q, actor, { action: 'change_set.deleted', entityType: 'change_set', entityId: r.id, details: { number: r.number, title: r.title, why } });
  return rows;
}
