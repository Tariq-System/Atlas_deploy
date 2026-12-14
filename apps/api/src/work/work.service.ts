import { Injectable } from '@nestjs/common';
import { AttributeDef, can, completeness as measureCompleteness } from '@bunyan/metamodel';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { Actor, AuthCtx } from '../common/auth-context';
import { clampInt, isUuid, str } from '../common/util';
import { DbService, Q, json } from '../db/db.service';
import { badRequest, forbidden, notFound } from '../errors';
import { GovernanceService } from '../governance/governance.service';
import { MetamodelService } from '../metamodel/metamodel.service';
import { NotificationsService } from '../notifications/notifications.service';

const TASK_COLS = `t.id, t.title, t.description, t.status, t.due_date as "dueDate", t.related_type as "relatedType", t.related_id as "relatedId",
  t.assignee_id as "assigneeId", a.name as "assigneeName", t.created_by as "createdBy", c.name as "createdByName", t.created_at as "createdAt", t.completed_at as "completedAt"`;
const TASK_JOIN = 'from tasks t left join users a on a.id = t.assignee_id left join users c on c.id = t.created_by';

const hasValue = (v: unknown) => v !== undefined && v !== null && v !== '';

@Injectable()
export class WorkService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly notifications: NotificationsService,
    private readonly mm: MetamodelService,
    private readonly gov: GovernanceService,
  ) {}

  // ----------------------------------------------------------------- tasks

  async users(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => (await q.query("select id, name, username, role from users where status = 'active' order by name")).rows);
  }

  async listTasks(ctx: AuthCtx, f: { scope?: string; status?: string; limit?: number; offset?: number }) {
    const limit = clampInt(f.limit, 100, 1, 300);
    const offset = clampInt(f.offset, 0, 0, 100000);
    const all = f.scope === 'all';
    if (all && !can(ctx.role, 'task.assign')) throw forbidden('permission_denied');
    return this.db.tx(ctx, async (q) => {
      const params: any[] = [];
      const where: string[] = [];
      if (!all) {
        params.push(ctx.userId);
        where.push(`(t.assignee_id = $${params.length} or t.created_by = $${params.length})`);
      }
      if (f.status) {
        params.push(f.status);
        where.push(`t.status = $${params.length}`);
      }
      const w = where.length ? `where ${where.join(' and ')}` : '';
      const total = Number((await q.query(`select count(*)::int as n from tasks t ${w}`, params)).rows[0].n);
      const rows = (await q.query(`select ${TASK_COLS} ${TASK_JOIN} ${w} order by (t.status = 'open') desc, t.due_date nulls last, t.created_at desc limit ${limit} offset ${offset}`, params)).rows;
      return { total, rows };
    });
  }

  async createTask(ctx: AuthCtx, input: { title?: string; description?: string; assigneeId?: string; dueDate?: string; relatedType?: string; relatedId?: string }) {
    const title = str(input?.title, 200);
    if (!title) throw badRequest('title_required');
    const assigneeId = input.assigneeId || ctx.userId;
    if (!isUuid(assigneeId)) throw badRequest('invalid_assignee');
    if (assigneeId !== ctx.userId && !can(ctx.role, 'task.assign')) throw forbidden('permission_denied', { permission: 'task.assign' });
    if (input.dueDate && Number.isNaN(Date.parse(input.dueDate))) throw badRequest('invalid_due_date');
    return this.db.tx(ctx, async (q) => {
      if (!(await q.query("select 1 from users where id = $1 and status = 'active'", [assigneeId])).rows.length) throw badRequest('invalid_assignee');
      const r = await q.query(
        `insert into tasks(org_id, title, description, assignee_id, created_by, due_date, related_type, related_id) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
        [ctx.orgId, title, str(input.description, 2000) || null, assigneeId, ctx.userId, input.dueDate || null, input.relatedType ? str(input.relatedType, 40) : null, isUuid(input.relatedId) ? input.relatedId : null],
      );
      await this.audit.log(q, this.auth.actor(ctx), { action: 'task.created', entityType: 'task', entityId: r.rows[0].id, details: { assignee: assigneeId } });
      if (assigneeId !== ctx.userId) await this.notifications.notify(q, ctx.orgId, [assigneeId], 'task_assigned', { title, actor: ctx.username }, '/tasks');
      return { id: r.rows[0].id };
    });
  }

  async updateTask(ctx: AuthCtx, id: string, input: { status?: string; title?: string; description?: string; assigneeId?: string; dueDate?: string | null }) {
    if (!isUuid(id)) throw notFound('task_not_found');
    return this.db.tx(ctx, async (q) => {
      const t = (await q.query('select * from tasks where id = $1 for update', [id])).rows[0];
      if (!t) throw notFound('task_not_found');
      const manager = t.created_by === ctx.userId || can(ctx.role, 'task.assign');
      const assignee = t.assignee_id === ctx.userId;
      if (!manager && !assignee) throw forbidden('permission_denied');
      const status = input.status ?? t.status;
      if (!['open', 'done', 'cancelled'].includes(status)) throw badRequest('invalid_status');
      if ((input.title !== undefined || input.description !== undefined || input.dueDate !== undefined || input.assigneeId !== undefined) && !manager) throw forbidden('permission_denied');
      let newAssignee = t.assignee_id;
      if (input.assigneeId !== undefined) {
        if (!isUuid(input.assigneeId) || !(await q.query("select 1 from users where id = $1 and status = 'active'", [input.assigneeId])).rows.length) throw badRequest('invalid_assignee');
        newAssignee = input.assigneeId;
      }
      const title = input.title !== undefined ? str(input.title, 200) : t.title;
      if (!title) throw badRequest('title_required');
      await q.query(
        `update tasks set status = $2, title = $3, description = $4, assignee_id = $5, due_date = $6, completed_at = case when $2 = 'done' then coalesce(completed_at, now()) else null end where id = $1`,
        [id, status, title, input.description !== undefined ? str(input.description, 2000) || null : t.description, newAssignee, input.dueDate !== undefined ? input.dueDate || null : t.due_date],
      );
      if (newAssignee !== t.assignee_id) await this.notifications.notify(q, ctx.orgId, [newAssignee], 'task_assigned', { title, actor: ctx.username }, '/tasks');
      await this.audit.log(q, this.auth.actor(ctx), { action: status !== t.status ? `task.${status}` : 'task.updated', entityType: 'task', entityId: id });
      return { ok: true };
    });
  }

  // ------------------------------------------------------- questionnaires

  async listQuestionnaires(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) =>
      (
        await q.query(
          `select qn.id, qn.title, qn.description, qn.target_type as "targetType", qn.attribute_keys as "attributeKeys", qn.status, qn.created_at as "createdAt", u.name as "createdByName",
                  (select count(*)::int from questionnaire_assignments a where a.questionnaire_id = qn.id) as total,
                  (select count(*)::int from questionnaire_assignments a where a.questionnaire_id = qn.id and a.status = 'answered') as answered
           from questionnaires qn left join users u on u.id = qn.created_by order by qn.created_at desc`,
        )
      ).rows,
    );
  }

  /** Data quality of the questionnaire's objects (shared calculation from the analytics library). */
  private async completeness(q: Q, type: string, keys: string[], ids?: string[]) {
    const rows = (await q.query(ids ? 'select attributes from objects where id = any($1::uuid[])' : 'select attributes from objects where type_key = $1', [ids ?? type])).rows;
    return measureCompleteness(rows, keys);
  }

  async createQuestionnaire(ctx: AuthCtx, input: { title?: string; description?: string; targetType?: string; attributeKeys?: string[]; assigneeId?: string; onlyIncomplete?: boolean }) {
    const title = str(input?.title, 200);
    if (!title) throw badRequest('title_required');
    const keys = Array.isArray(input.attributeKeys) ? input.attributeKeys.map(String) : [];
    if (!keys.length) throw badRequest('attributes_required');
    const assigneeId = input.assigneeId;
    if (!isUuid(assigneeId)) throw badRequest('invalid_assignee');
    return this.db.tx(ctx, async (q) => {
      const cat = await this.mm.loadCatalog(q);
      const type = cat.types.get(String(input.targetType ?? ''));
      if (!type) throw badRequest('unknown_object_type');
      const defs: AttributeDef[] = type.attributes;
      if (keys.some((k) => !defs.some((d) => d.key === k))) throw badRequest('unknown_attribute');
      if (!(await q.query("select 1 from users where id = $1 and status = 'active' and role in ('administrator','architect','contributor','department_manager')", [assigneeId])).rows.length) throw badRequest('invalid_assignee');
      let objects = (await q.query('select id, attributes from objects where type_key = $1 order by name limit 300', [type.key])).rows;
      if (input.onlyIncomplete !== false) objects = objects.filter((o) => keys.some((k) => !hasValue(o.attributes?.[k])));
      if (!objects.length) throw badRequest('nothing_to_review');
      const qn = (
        await q.query('insert into questionnaires(org_id, title, description, target_type, attribute_keys, created_by) values ($1,$2,$3,$4,$5::jsonb,$6) returning id', [
          ctx.orgId,
          title,
          str(input.description, 2000) || null,
          type.key,
          json(keys),
          ctx.userId,
        ])
      ).rows[0];
      const task = (
        await q.query(`insert into tasks(org_id, title, description, assignee_id, created_by, related_type, related_id) values ($1,$2,$3,$4,$5,'questionnaire',$6) returning id`, [
          ctx.orgId,
          title,
          str(input.description, 2000) || null,
          assigneeId,
          ctx.userId,
          qn.id,
        ])
      ).rows[0];
      for (const o of objects) {
        await q.query('insert into questionnaire_assignments(org_id, questionnaire_id, object_id, assignee_id, task_id) values ($1,$2,$3,$4,$5)', [ctx.orgId, qn.id, o.id, assigneeId, task.id]);
      }
      await this.notifications.notify(q, ctx.orgId, [assigneeId], 'questionnaire_assigned', { title, count: objects.length, actor: ctx.username }, `/questionnaires/${qn.id}`);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'questionnaire.created', entityType: 'questionnaire', entityId: qn.id, details: { type: type.key, objects: objects.length } });
      return { id: qn.id, assignments: objects.length };
    });
  }

  async getQuestionnaire(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('questionnaire_not_found');
    return this.db.tx(ctx, async (q) => {
      const qn = (
        await q.query(
          `select qn.id, qn.title, qn.description, qn.target_type as "targetType", qn.attribute_keys as "attributeKeys", qn.status, qn.created_at as "createdAt", u.name as "createdByName"
           from questionnaires qn left join users u on u.id = qn.created_by where qn.id = $1`,
          [id],
        )
      ).rows[0];
      if (!qn) throw notFound('questionnaire_not_found');
      const type = (await q.query('select key, name_en as "nameEn", name_ar as "nameAr", attributes from object_types where key = $1', [qn.targetType])).rows[0];
      const assignments = (
        await q.query(
          `select a.id, a.status, a.answers, a.answered_at as "answeredAt", a.change_set_id as "changeSetId", a.assignee_id as "assigneeId", u.name as "assigneeName",
                  o.id as "objectId", o.name as "objectName", o.name_ar as "objectNameAr", o.attributes as "currentValues", o.version
           from questionnaire_assignments a join objects o on o.id = a.object_id join users u on u.id = a.assignee_id where a.questionnaire_id = $1 order by o.name`,
          [id],
        )
      ).rows;
      const ids = assignments.map((a) => a.objectId);
      const quality = await this.completeness(q, qn.targetType, qn.attributeKeys, ids);
      return { ...qn, type, assignments, quality, mine: assignments.filter((a) => a.assigneeId === ctx.userId && a.status === 'pending').length };
    });
  }

  /**
   * Submit answers. Every answer that changes a value becomes an update inside ONE change set
   * (source "questionnaire") that is sent to the approval path; nothing is written to the repository directly.
   */
  async respond(ctx: AuthCtx, id: string, input: { answers?: { assignmentId?: string; values?: Record<string, unknown> }[] }) {
    if (!isUuid(id)) throw notFound('questionnaire_not_found');
    const answers = Array.isArray(input?.answers) ? input.answers : [];
    if (!answers.length) throw badRequest('no_answers');
    return this.db.tx(ctx, async (q) => {
      const qn = (await q.query('select * from questionnaires where id = $1', [id])).rows[0];
      if (!qn) throw notFound('questionnaire_not_found');
      if (qn.status !== 'active') throw badRequest('questionnaire_closed');
      const keys: string[] = qn.attribute_keys;
      const actor = this.auth.actor(ctx) as Actor & { userId: string };
      let csId: string | null = null;
      let changes = 0;
      for (const ans of answers) {
        if (!isUuid(ans?.assignmentId)) throw badRequest('invalid_assignment');
        const a = (await q.query('select * from questionnaire_assignments where id = $1 and questionnaire_id = $2 for update', [ans.assignmentId, id])).rows[0];
        if (!a) throw notFound('assignment_not_found');
        if (a.assignee_id !== ctx.userId) throw forbidden('not_assignee');
        if (a.status === 'answered') throw badRequest('already_answered');
        const obj = (await q.query('select id, attributes, version from objects where id = $1', [a.object_id])).rows[0];
        if (!obj) throw notFound('object_not_found');
        const values = ans.values ?? {};
        const diff: Record<string, unknown> = {};
        for (const k of keys) {
          if (!(k in values)) continue;
          const v = values[k];
          if (hasValue(v) && v !== obj.attributes?.[k]) diff[k] = v;
        }
        let itemChangeSet: string | null = null;
        if (Object.keys(diff).length) {
          if (!csId) csId = await this.gov.createDraft(q, actor, { title: `Questionnaire: ${qn.title}`, description: qn.description ?? undefined, source: 'questionnaire' });
          await this.gov.appendItem(q, ctx.orgId, csId, { op: 'update_object', targetId: obj.id, baseVersion: obj.version, payload: { attributes: diff } });
          itemChangeSet = csId;
          changes++;
        }
        await q.query("update questionnaire_assignments set status = 'answered', answers = $2::jsonb, answered_at = now(), change_set_id = $3 where id = $1", [a.id, json(values), itemChangeSet]);
      }
      let submitted: { id: string; status: string } | null = null;
      if (csId) {
        const r = await this.gov.performTransition(q, ctx, csId, 'submit');
        submitted = { id: csId, status: r.status };
      }
      // close the task when nothing is pending for this user
      const left = Number((await q.query("select count(*)::int as n from questionnaire_assignments where questionnaire_id = $1 and assignee_id = $2 and status = 'pending'", [id, ctx.userId])).rows[0].n);
      if (!left) await q.query("update tasks set status = 'done', completed_at = now() where related_type = 'questionnaire' and related_id = $1 and assignee_id = $2", [id, ctx.userId]);
      const pending = Number((await q.query("select count(*)::int as n from questionnaire_assignments where questionnaire_id = $1 and status = 'pending'", [id])).rows[0].n);
      if (!pending) await q.query("update questionnaires set status = 'closed' where id = $1", [id]);
      if (qn.created_by !== ctx.userId) await this.notifications.notify(q, ctx.orgId, [qn.created_by], 'questionnaire_answered', { title: qn.title, actor: ctx.username }, `/questionnaires/${id}`);
      await this.audit.log(q, actor, { action: 'questionnaire.answered', entityType: 'questionnaire', entityId: id, details: { answers: answers.length, changes, changeSet: csId } });
      return { answered: answers.length, changes, changeSet: submitted };
    });
  }
}
