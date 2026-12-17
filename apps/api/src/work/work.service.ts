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
/** A task is assigned only to enterprise architecture staff (role architect) and the system administrator. */
const TASK_ROLES = "'administrator','architect'";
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
      if (!(await q.query(`select 1 from users where id = $1 and status = 'active' and role in (${TASK_ROLES})`, [assigneeId])).rows.length) throw badRequest('assignee_not_ea');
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
        if (!isUuid(input.assigneeId) || !(await q.query(`select 1 from users where id = $1 and status = 'active' and role in (${TASK_ROLES})`, [input.assigneeId])).rows.length) throw badRequest('assignee_not_ea');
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

}
