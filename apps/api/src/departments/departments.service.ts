import { Injectable } from '@nestjs/common';
import { can } from '@bunyan/metamodel';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthCtx } from '../common/auth-context';
import { clampInt, isUuid, str } from '../common/util';
import { DbService, Q, json } from '../db/db.service';
import { AppError, badRequest, conflict, forbidden, notFound } from '../errors';
import { NotificationsService } from '../notifications/notifications.service';
import { AiService, KnownProject, OtherDepartment, ProfileDraft, pickKnownProjects } from './ai.service';
import { currentFiscalYear, splitAmount, yearBudgetSql, yearCommittedSql, yearSpentSql } from './fiscal';
import { rollups } from './rollup';

/** Roles that see every department and request (read only). The others see the departments they manage or advise, and their sub-departments. */
export const SEE_ALL = ['administrator', 'auditor', 'viewer'];

/** Columns of a department. Budget, committed, spent and remaining are those of the fiscal year (the current one by default). */
const deptCols = (y = currentFiscalYear()) => `d.id, d.parent_id as "parentId", d.unit_kind as "unitKind", d.org_object_id as "orgObjectId", d.name_ar as "nameAr", d.name_en as "nameEn",
  d.manager_id as "managerId", m.name as "managerName", d.advisor_id as "advisorId", a.name as "advisorName", d.secondary_advisor_id as "secondaryAdvisorId", sa.name as "secondaryAdvisorName",
  (${yearBudgetSql(y)})::float8 as budget, (${yearCommittedSql(y)})::float8 as committed, (${yearSpentSql(y)})::float8 as spent,
  ((${yearBudgetSql(y)}) - (${yearCommittedSql(y)}))::float8 as remaining, d.budget::float8 as "annualBudget", ${y}::int as "fiscalYear",
  (d.scope_text <> '') as "hasProfile", d.profile_updated_at as "profileUpdatedAt",
  (select count(*)::int from project_requests r where r.department_id = d.id and r.status = 'consult') as "openConsults"`;
const DEPT_FROM = 'from departments d left join users m on m.id = d.manager_id left join users a on a.id = d.advisor_id left join users sa on sa.id = d.secondary_advisor_id';

const REQ_COLS = `r.id, r.seq, r.title, r.amount::float8 as amount, r.years, r.start_year as "startYear", r.execution_status as "executionStatus", r.status, r.decided_by as "decidedBy", r.ai_verdict as "aiVerdict",
  r.reason_code as "reasonCode", r.reason_text as "reasonText", r.reason_params as "reasonParams",
  r.department_id as "departmentId", d.name_ar as "departmentNameAr", d.name_en as "departmentNameEn",
  r.requester_id as "requesterId", u.name as "requesterName", r.advisor_id as "advisorId", r.previous_request_id as "previousRequestId",
  r.created_at as "createdAt", r.updated_at as "updatedAt"`;
const REQ_FROM = 'from project_requests r join departments d on d.id = r.department_id join users u on u.id = r.requester_id';

const MAX_MONEY = 1e12;

/** Text compared for duplicates: case, diacritics, punctuation and spacing do not matter. */
export const normText = (v: unknown): string =>
  String(v ?? '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export interface DepartmentInput {
  nameAr?: string;
  nameEn?: string;
  parentId?: string | null;
  managerId?: string | null;
  advisorId?: string | null;
  secondaryAdvisorId?: string | null;
  budget?: number;
  /** Profile read by the language model: field of work and required tasks, directions, characteristics and rules. */
  scope?: string;
  directions?: string;
  characteristics?: string;
  /** A narrative description of the department (120 to 160 words), shown on its page and read when a request is screened. */
  description?: string;
}

@Injectable()
export class DepartmentsService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly notifications: NotificationsService,
    private readonly ai: AiService,
  ) {}

  // ------------------------------------------------------------ visibility

  /** Ids of the departments the caller may see, or `null` for all of them. */
  async visibleIds(q: Q, ctx: AuthCtx): Promise<Set<string> | null> {
    if (SEE_ALL.includes(ctx.role)) return null;
    const rows = (
      await q.query(
        `with recursive t as (
           select id from departments where manager_id = $1 or advisor_id = $1 or secondary_advisor_id = $1
           or exists (select 1 from department_delegates x where x.department_id = departments.id and x.user_id = $1)
           union
           select d.id from departments d join t on d.parent_id = t.id
         ) select id from t`,
        [ctx.userId],
      )
    ).rows;
    return new Set(rows.map((r: any) => r.id));
  }

  private async requireVisible(q: Q, ctx: AuthCtx, id: string): Promise<void> {
    const ids = await this.visibleIds(q, ctx);
    if (ids && !ids.has(id)) throw notFound('department_not_found');
  }

  /**
   * Supervision: the departments the caller advises directly (primary advisor) or as an assistant (backup advisor), and, for
   * those who advise or manage departments, how many each member of the advisory office carries.
   */
  async supervision(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const rows = (
        await q.query(
          `select d.id, d.name_ar as "nameAr", d.name_en as "nameEn", d.advisor_id as "advisorId", d.secondary_advisor_id as "secondaryAdvisorId",
                  m.name as "managerName", p.name_ar as "parentNameAr", p.name_en as "parentNameEn",
                  (select count(*)::int from project_requests r where r.department_id = d.id and r.status = 'consult') as "openConsults"
             from departments d left join users m on m.id = d.manager_id left join departments p on p.id = d.parent_id
            where d.advisor_id = $1 or d.secondary_advisor_id = $1 order by d.name_ar`,
          [ctx.userId],
        )
      ).rows;
      const view = (r: any) => ({ id: r.id, nameAr: r.nameAr, nameEn: r.nameEn, managerName: r.managerName, parentNameAr: r.parentNameAr, parentNameEn: r.parentNameEn, openConsults: r.openConsults });
      const direct = rows.filter((r: any) => r.advisorId === ctx.userId).map(view);
      const assistant = rows.filter((r: any) => r.secondaryAdvisorId === ctx.userId && r.advisorId !== ctx.userId).map(view);
      let members: any[] | null = null;
      if (SEE_ALL.includes(ctx.role) || this.auth.allows(ctx.role, ctx.username, 'dept.advise') || this.auth.allows(ctx.role, ctx.username, 'dept.manage')) {
        members = (
          await q.query(
            `select u.id, u.name, u.username,
                    (select count(*)::int from departments d where d.advisor_id = u.id) as direct,
                    (select count(*)::int from departments d where d.secondary_advisor_id = u.id) as assistant
               from users u where u.status = 'active' and u.role = 'architect'
                and (exists (select 1 from departments d where d.advisor_id = u.id or d.secondary_advisor_id = u.id) or u.id = $1
                     or exists (select 1 from department_delegates x join departments o on o.id = x.department_id where x.user_id = u.id and o.org_key = 'tvtc-x-eao'))
              order by (select count(*) from departments d where d.advisor_id = u.id) desc, u.name`,
            [ctx.userId],
          )
        ).rows;
      }
      return { direct, assistant, total: direct.length + assistant.length, members };
    });
  }

  /** The manager of a department and the people an administrator authorised to act for it. */
  private async actors(q: Q, departmentId: string): Promise<string[]> {
    const m = (await q.query('select manager_id from departments where id = $1', [departmentId])).rows[0]?.manager_id;
    const d = (await q.query('select user_id from department_delegates where department_id = $1', [departmentId])).rows.map((r: any) => r.user_id);
    return [...new Set([m, ...d].filter(Boolean))] as string[];
  }

  private async isActor(q: Q, departmentId: string, userId: string): Promise<boolean> {
    return (await this.actors(q, departmentId)).includes(userId);
  }

  /** An administrator sets who may file and follow the requests of a department besides its manager. */
  async setDelegates(ctx: AuthCtx, id: string, input: { userIds?: string[] }) {
    if (!isUuid(id)) throw notFound('department_not_found');
    const ids = [...new Set(Array.isArray(input?.userIds) ? input.userIds : [])];
    if (ids.length > 20 || ids.some((x) => !isUuid(x))) throw badRequest('invalid_delegates');
    return this.db.tx(ctx, async (q) => {
      if (!(await q.query('select 1 from departments where id = $1', [id])).rows.length) throw notFound('department_not_found');
      for (const u of ids) if (!(await q.query("select 1 from users where id = $1 and status = 'active'", [u])).rows.length) throw badRequest('invalid_delegates');
      await q.query('delete from department_delegates where department_id = $1', [id]);
      for (const u of ids) await q.query('insert into department_delegates(org_id, department_id, user_id) values ($1,$2,$3)', [ctx.orgId, id, u]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'department.delegates_set', entityType: 'department', entityId: id, details: { count: ids.length } });
      if (ids.length) await this.notifications.notify(q, ctx.orgId, ids, 'request_delegate_added', { actor: ctx.username }, `/departments/${id}`);
      return { ok: true, userIds: ids };
    });
  }

  // ----------------------------------------------------------- departments

  async list(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const ids = await this.visibleIds(q, ctx);
      const rows = (await q.query(`select ${deptCols()} ${DEPT_FROM} order by d.sort_order, d.name_en`)).rows;
      const mine = new Set((await q.query('select department_id from department_delegates where user_id = $1', [ctx.userId])).rows.map((r: any) => r.department_id));
      const roll = rollups(rows);
      const withFlag = rows.map((r: any) => ({ ...r, ...roll.get(r.id), canRequest: r.managerId === ctx.userId || mine.has(r.id) }));
      return { aiEnabled: this.ai.enabled, rows: ids ? withFlag.filter((r: any) => ids.has(r.id)) : withFlag };
    });
  }

  async get(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('department_not_found');
    return this.db.tx(ctx, async (q) => {
      await this.requireVisible(q, ctx, id);
      const row = (await q.query(`select ${deptCols()}, d.scope_text as scope, d.directions_text as directions, d.characteristics_text as characteristics, d.profile_source as "profileSource", d.description as description ${DEPT_FROM} where d.id = $1`, [id])).rows[0];
      if (!row) throw notFound('department_not_found');
      const canEditProfile = this.auth.allows(ctx.role, ctx.username, 'dept.manage') || row.managerId === ctx.userId;
      const delegates = (await q.query('select u.id, u.name from department_delegates x join users u on u.id = x.user_id where x.department_id = $1 order by u.name', [id])).rows;
      const canRequest = row.managerId === ctx.userId || delegates.some((x: any) => x.id === ctx.userId);
      const y = currentFiscalYear();
      const money = (await q.query(`select d.id, d.parent_id as "parentId", (${yearBudgetSql(y)})::float8 as budget, (${yearCommittedSql(y)})::float8 as committed, (${yearSpentSql(y)})::float8 as spent,
        ((${yearBudgetSql(y)}) - (${yearCommittedSql(y)}))::float8 as remaining from departments d`)).rows;
      return { ...row, ...rollups(money).get(id), aiEnabled: this.ai.enabled, canEditProfile, canRequest, delegates, canSetDelegates: this.auth.allows(ctx.role, ctx.username, 'dept.manage') };
    });
  }

  private async checkPeople(q: Q, input: DepartmentInput): Promise<void> {
    if (input.managerId) {
      if (!isUuid(input.managerId) || !(await q.query("select 1 from users where id = $1 and status = 'active'", [input.managerId])).rows.length) throw badRequest('invalid_manager');
    }
    for (const advisor of [input.advisorId, input.secondaryAdvisorId]) {
      if (advisor && (!isUuid(advisor) || !(await q.query("select 1 from users where id = $1 and status = 'active' and role = 'architect'", [advisor])).rows.length)) throw badRequest('invalid_advisor');
    }
  }

  /** The language model reads these three fields to decide on every request, so none of them may be empty. */
  private requireProfile(p: { scope?: string; directions?: string; characteristics?: string }): void {
    if (!str(p.scope, 1500)) throw badRequest('scope_required');
    if (!str(p.directions, 1500)) throw badRequest('directions_required');
    if (!str(p.characteristics, 1500)) throw badRequest('characteristics_required');
  }

  private parseBudget(v: unknown): number {
    const n = Number(v ?? 0);
    if (!Number.isFinite(n) || n < 0 || n > MAX_MONEY) throw badRequest('invalid_amount');
    return Math.round(n * 100) / 100;
  }

  async create(ctx: AuthCtx, input: DepartmentInput) {
    const nameAr = str(input.nameAr, 120);
    const nameEn = str(input.nameEn, 120);
    if (!nameAr || !nameEn) throw badRequest('name_required');
    const budget = this.parseBudget(input.budget);
    this.requireProfile(input);
    if (input.advisorId && input.advisorId === input.secondaryAdvisorId) throw badRequest('same_advisor');
    return this.db.tx(ctx, async (q) => {
      if (input.parentId) {
        if (!isUuid(input.parentId) || !(await q.query('select 1 from departments where id = $1', [input.parentId])).rows.length) throw badRequest('invalid_parent');
      }
      await this.checkPeople(q, input);
      const scope = str(input.scope, 1500);
      const r = await q.query(
        `insert into departments(org_id, parent_id, name_ar, name_en, manager_id, advisor_id, budget, scope_text, directions_text, characteristics_text, profile_source, profile_updated_at, secondary_advisor_id)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, case when $8 <> '' then now() end, $12) returning id`,
        [ctx.orgId, input.parentId || null, nameAr, nameEn, input.managerId || null, input.advisorId || null, budget, scope, str(input.directions, 1500), str(input.characteristics, 1500), scope ? 'manual' : null, input.secondaryAdvisorId || null],
      );
      if (input.description) await q.query('update departments set description = $2 where id = $1', [r.rows[0].id, str(input.description, 2500)]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'department.created', entityType: 'department', entityId: r.rows[0].id, details: { name: nameEn, budget } });
      return { id: r.rows[0].id };
    });
  }

  async update(ctx: AuthCtx, id: string, input: DepartmentInput) {
    if (!isUuid(id)) throw notFound('department_not_found');
    return this.db.tx(ctx, async (q) => {
      const d = (await q.query('select * from departments where id = $1 for update', [id])).rows[0];
      if (!d) throw notFound('department_not_found');
      const has = (k: keyof DepartmentInput) => Object.prototype.hasOwnProperty.call(input, k);
      const nameAr = has('nameAr') ? str(input.nameAr, 120) : d.name_ar;
      const nameEn = has('nameEn') ? str(input.nameEn, 120) : d.name_en;
      if (!nameAr || !nameEn) throw badRequest('name_required');
      const parentId = has('parentId') ? input.parentId || null : d.parent_id;
      if (parentId) {
        if (!isUuid(parentId) || !(await q.query('select 1 from departments where id = $1', [parentId])).rows.length) throw badRequest('invalid_parent');
        // a department cannot move below itself or one of its own sub-departments
        const loop = await q.query(
          `with recursive up as (select id, parent_id from departments where id = $1 union select p.id, p.parent_id from departments p join up on p.id = up.parent_id) select 1 from up where id = $2`,
          [parentId, id],
        );
        if (loop.rows.length) throw badRequest('department_cycle');
      }
      const managerId = has('managerId') ? input.managerId || null : d.manager_id;
      const advisorId = has('advisorId') ? input.advisorId || null : d.advisor_id;
      const secondaryId = has('secondaryAdvisorId') ? input.secondaryAdvisorId || null : d.secondary_advisor_id;
      if (advisorId && advisorId === secondaryId) throw badRequest('same_advisor');
      await this.checkPeople(q, {
        managerId: managerId !== d.manager_id ? managerId : null,
        advisorId: advisorId !== d.advisor_id ? advisorId : null,
        secondaryAdvisorId: secondaryId !== d.secondary_advisor_id ? secondaryId : null,
      });
      const budget = has('budget') ? this.parseBudget(input.budget) : Number(d.budget);
      await q.query('update departments set name_ar = $2, name_en = $3, parent_id = $4, manager_id = $5, advisor_id = $6, budget = $7, secondary_advisor_id = $8 where id = $1', [id, nameAr, nameEn, parentId, managerId, advisorId, budget, secondaryId]);
      if (has('scope') || has('directions') || has('characteristics')) {
        this.requireProfile({
          scope: has('scope') ? input.scope : d.scope_text,
          directions: has('directions') ? input.directions : d.directions_text,
          characteristics: has('characteristics') ? input.characteristics : d.characteristics_text,
        });
        const scope = has('scope') ? str(input.scope, 1500) : d.scope_text;
        await q.query(
          `update departments set scope_text = $2, directions_text = $3, characteristics_text = $4, profile_source = 'manual', profile_updated_at = now() where id = $1`,
          [id, scope, has('directions') ? str(input.directions, 1500) : d.directions_text, has('characteristics') ? str(input.characteristics, 1500) : d.characteristics_text],
        );
      }
      if (has('description')) await q.query('update departments set description = $2 where id = $1', [id, str(input.description, 2500)]);
      await this.audit.log(q, this.auth.actor(ctx), {
        action: 'department.updated',
        entityType: 'department',
        entityId: id,
        details: { budget: { from: Number(d.budget), to: budget }, manager: managerId, advisor: advisorId, secondaryAdvisor: secondaryId, parent: parentId },
      });
      return { ok: true };
    });
  }

  async remove(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('department_not_found');
    return this.db.tx(ctx, async (q) => {
      const d = (await q.query('select name_en from departments where id = $1 for update', [id])).rows[0];
      if (!d) throw notFound('department_not_found');
      // everything that still points at the department keeps it: sub-departments, project requests, inventory requests, Smart create proposals, licences
      const use = (await q.query(
        `select (select count(*)::int from departments where parent_id = $1) as subs, (select count(*)::int from project_requests where department_id = $1) as projects,
                (select count(*)::int from inventory_requests where department_id = $1) as inventories, (select count(*)::int from smart_proposals where main_department_id = $1) as proposals,
                (select count(*)::int from licenses where department_id = $1) as licenses`,
        [id],
      )).rows[0];
      if (Number(use.subs) + Number(use.projects) + Number(use.inventories) + Number(use.proposals) + Number(use.licenses) > 0) throw conflict('department_in_use', { subs: Number(use.subs), projects: Number(use.projects), inventories: Number(use.inventories), proposals: Number(use.proposals), licenses: Number(use.licenses) });
      await q.query('delete from departments where id = $1', [id]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'department.deleted', entityType: 'department', entityId: id, details: { name: d.name_en } });
      return { ok: true };
    });
  }

  // --------------------------------------------------------------- profile

  private async requireProfileEditor(q: Q, ctx: AuthCtx, id: string) {
    const d = (await q.query('select id, manager_id from departments where id = $1', [id])).rows[0];
    if (!d) throw notFound('department_not_found');
    if (!this.auth.allows(ctx.role, ctx.username, 'dept.manage') && d.manager_id !== ctx.userId) throw forbidden('permission_denied');
    return d;
  }

  /** Ask the language model to turn free text into the profile fields. Nothing is saved: the manager reviews the result first. */
  async analyzeProfile(ctx: AuthCtx, id: string, input: { text?: string }): Promise<ProfileDraft> {
    if (!isUuid(id)) throw notFound('department_not_found');
    const text = str(input?.text, 6000);
    if (text.length < 20) throw badRequest('text_too_short');
    await this.db.tx(ctx, (q) => this.requireProfileEditor(q, ctx, id));
    if (!this.ai.enabled) throw new AppError(503, 'ai_unavailable');
    const draft = await this.ai.extractProfile(text);
    if (!draft) throw new AppError(503, 'ai_failed');
    return draft;
  }

  async saveProfile(ctx: AuthCtx, id: string, input: { scope?: string; directions?: string; characteristics?: string; description?: string; source?: string }) {
    if (!isUuid(id)) throw notFound('department_not_found');
    this.requireProfile(input ?? {});
    const scope = str(input.scope, 1500);
    return this.db.tx(ctx, async (q) => {
      await this.requireProfileEditor(q, ctx, id);
      await q.query(
        `update departments set scope_text = $2, directions_text = $3, characteristics_text = $4, profile_source = $5, profile_updated_at = now(),
           description = case when $6::text is null then description else $6::text end where id = $1`,
        [id, scope, str(input.directions, 1500), str(input.characteristics, 1500), input.source === 'ai' ? 'ai' : 'manual', input.description === undefined ? null : str(input.description, 2500)],
      );
      await this.audit.log(q, this.auth.actor(ctx), { action: 'department.profile_saved', entityType: 'department', entityId: id, details: { source: input.source === 'ai' ? 'ai' : 'manual' } });
      return { ok: true };
    });
  }

  // -------------------------------------------------------------- requests

  async listRequests(ctx: AuthCtx, f: { scope?: string; status?: string; department?: string; limit?: number; offset?: number }) {
    const limit = clampInt(f.limit, 100, 1, 300);
    const offset = clampInt(f.offset, 0, 0, 100000);
    return this.db.tx(ctx, async (q) => {
      const params: any[] = [];
      const where: string[] = [];
      if (f.scope === 'mine') {
        params.push(ctx.userId);
        where.push(`r.requester_id = $${params.length}`);
      } else if (f.scope === 'consults') {
        where.push(`r.status = 'consult'`);
        if (!SEE_ALL.includes(ctx.role)) {
          params.push(ctx.userId);
          where.push(`(d.advisor_id = $${params.length} or d.secondary_advisor_id = $${params.length})`);
        }
      }
      if (f.status) {
        params.push(f.status);
        where.push(`r.status = $${params.length}`);
      }
      if (f.department && isUuid(f.department)) {
        params.push(f.department);
        where.push(`r.department_id = $${params.length}`);
      }
      const ids = await this.visibleIds(q, ctx);
      const w = where.length ? `where ${where.join(' and ')}` : '';
      let rows = (await q.query(`select ${REQ_COLS} ${REQ_FROM} ${w} order by r.created_at desc`, params)).rows;
      if (ids) rows = rows.filter((r: any) => ids.has(r.departmentId) || r.requesterId === ctx.userId);
      return { total: rows.length, rows: rows.slice(offset, offset + limit) };
    });
  }

  async getRequest(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('request_not_found');
    return this.db.tx(ctx, async (q) => {
      const r = (await q.query(`select ${REQ_COLS}, r.description, r.consult_note as "consultNote" ${REQ_FROM} where r.id = $1`, [id])).rows[0];
      if (!r) throw notFound('request_not_found');
      const ids = await this.visibleIds(q, ctx);
      if (ids && !ids.has(r.departmentId) && r.requesterId !== ctx.userId) throw notFound('request_not_found');
      const dept = (await q.query(`select ${deptCols()} ${DEPT_FROM} where d.id = $1`, [r.departmentId])).rows[0];
      const events = (await q.query('select id, kind, actor_name as "actorName", note, created_at as "createdAt" from request_events where request_id = $1 order by created_at, id', [id])).rows;
      const isManager = dept.managerId === ctx.userId || r.requesterId === ctx.userId || (await this.isActor(q, r.departmentId, ctx.userId));
      const allocations = (
        await q.query(
          `select a.fiscal_year as year, a.amount::float8 as amount,
                  coalesce((select sum(e.amount) from project_expenses e where e.request_id = a.request_id and extract(year from e.spent_on) = a.fiscal_year), 0)::float8 as spent
           from request_allocations a where a.request_id = $1 order by a.fiscal_year`,
          [id],
        )
      ).rows;
      const expenses = (await q.query('select e.id, e.spent_on as "spentOn", e.amount::float8 as amount, e.note, u.name as "createdByName" from project_expenses e left join users u on u.id = e.created_by where e.request_id = $1 order by e.spent_on, e.created_at', [id])).rows;
      return {
        ...r,
        department: dept,
        allocations,
        expenses,
        canTrack: r.status === 'approved' && (dept.managerId === ctx.userId || this.auth.allows(ctx.role, ctx.username, 'dept.manage')),
        autoDecided: r.decidedBy === 'ai' || r.decidedBy === 'budget',
        events,
        canConsult: isManager && r.status === 'rejected' && !!(dept.advisorId || dept.secondaryAdvisorId),
        canClarify: isManager && r.status === 'clarification',
        canAdvise: can(ctx.role, 'dept.advise') && r.status === 'consult' && (dept.advisorId === ctx.userId || dept.secondaryAdvisorId === ctx.userId),
      };
    });
  }

  private event(q: Q, orgId: string, requestId: string, kind: string, ctx: AuthCtx | null, note?: string | null) {
    return q.query('insert into request_events(org_id, request_id, kind, actor_id, actor_name, note) values ($1,$2,$3,$4,$5,$6)', [orgId, requestId, kind, ctx?.userId ?? null, ctx?.username ?? null, note ?? null]);
  }

  private async remaining(q: Q, id: string, y = currentFiscalYear()): Promise<number> {
    return Number((await q.query(`select ((${yearBudgetSql(y)}) - (${yearCommittedSql(y)}))::float8 as r from departments d where d.id = $1`, [id])).rows[0].r);
  }

  /** Remaining budget of every fiscal year of a payment schedule. */
  private async scheduleRemaining(q: Q, departmentId: string, schedule: { year: number; amount: number }[]) {
    const out: { year: number; amount: number; remaining: number }[] = [];
    for (const s of schedule) out.push({ ...s, remaining: await this.remaining(q, departmentId, s.year) });
    return out;
  }

  /** The first year of a schedule whose payment is higher than what remains of that year's budget. */
  private firstOver(rows: { year: number; amount: number; remaining: number }[]) {
    return rows.find((r) => r.amount > r.remaining + 0.005) ?? null;
  }

  /**
   * A request is a duplicate when the same department already has one with the same title that is still alive
   * (approved, with an advisor, or waiting for clarification), or one with the same title, description and amount.
   * Sending a rejected request again as a follow-up of that request is not a duplicate.
   */
  private async assertNotDuplicate(q: Q, departmentId: string, title: string, description: string, amount: number, previousId: string | null): Promise<void> {
    const rows = (await q.query('select id, title, description, amount::float8 as amount, status from project_requests where department_id = $1', [departmentId])).rows;
    const t = normText(title);
    const d = normText(description);
    const hit = rows.find((x: any) => x.id !== previousId && normText(x.title) === t && (['approved', 'consult', 'clarification'].includes(x.status) || (normText(x.description) === d && Math.abs(x.amount - amount) < 0.005)));
    if (hit) throw conflict('duplicate_request', { existingId: hit.id });
  }

  /** What the model needs besides the profile: the projects that are alive, and what the other departments do. */
  private async reviewContext(q: Q, departmentId: string, title: string, description: string, previousId: string | null): Promise<{ name: string; existing: KnownProject[]; others: OtherDepartment[]; subUnits: string[] }> {
    const name = (await q.query('select name_ar, name_en from departments where id = $1', [departmentId])).rows[0];
    const projects = (
      await q.query(
        `select r.id, r.title, r.description, r.department_id, d.name_ar as dept from project_requests r join departments d on d.id = r.department_id
         where r.status in ('approved','consult','clarification') order by r.created_at desc limit 600`,
      )
    ).rows.filter((r: any) => r.id !== previousId);
    const existing = pickKnownProjects(
      projects.map((r: any) => ({ department: r.dept, title: r.title, description: r.description, sameDepartment: r.department_id === departmentId })),
      title,
      description,
    );
    // the sub-departments of the submitting department are part of it: their work is its work, not "another department"
    const subs = (
      await q.query(
        `with recursive t as (select id, name_ar from departments where parent_id = $1 union select d.id, d.name_ar from departments d join t on d.parent_id = t.id) select id, name_ar from t`,
        [departmentId],
      )
    ).rows;
    const subIds = new Set(subs.map((r: any) => r.id));
    const others = (await q.query(`select id, name_ar, scope_text from departments where id <> $1 and scope_text <> '' order by sort_order, name_en`, [departmentId])).rows
      .filter((r: any) => !subIds.has(r.id))
      .map((r: any) => ({ name: r.name_ar, scope: r.scope_text }));
    return { name: name ? `${name.name_ar} (${name.name_en})` : '', existing, others, subUnits: subs.map((r: any) => r.name_ar) };
  }

  /**
   * Submit a project request. The budget is checked in code (not by the model). If it fits, the language model
   * compares the request with the department profile. A rejection is final for this request; the department may
   * ask for a consultation, or submit a new request.
   */
  async submit(ctx: AuthCtx, departmentId: string, input: { title?: string; description?: string; amount?: number | string; years?: number | string; startYear?: number | string; previousRequestId?: string }) {
    if (!isUuid(departmentId)) throw notFound('department_not_found');
    const title = str(input?.title, 200);
    const description = str(input?.description, 3000);
    if (!title) throw badRequest('title_required');
    if (description.length < 10) throw badRequest('description_required');
    const amount = Number(input?.amount);
    if (!Number.isFinite(amount) || amount < 0 || amount > MAX_MONEY) throw badRequest('invalid_amount');
    const money = Math.round(amount * 100) / 100;
    const years = input?.years === undefined || input.years === '' ? 1 : Number(input.years);
    if (!Number.isInteger(years) || years < 1 || years > 10) throw badRequest('invalid_years');
    const startYear = input?.startYear === undefined || input.startYear === '' ? currentFiscalYear() : Number(input.startYear);
    if (!Number.isInteger(startYear) || startYear < currentFiscalYear() || startYear > currentFiscalYear() + 10) throw badRequest('invalid_start_year');
    // the amount is the total cost; it is paid in equal parts over the fiscal years of the project
    const schedule = splitAmount(money, years).map((a, i) => ({ year: startYear + i, amount: a }));
    const previous = input?.previousRequestId;
    if (previous !== undefined && previous !== null && previous !== '' && !isUuid(previous)) throw badRequest('invalid_previous_request');

    const dept = await this.db.tx(ctx, async (q) => {
      const d = (await q.query('select id, manager_id, advisor_id, secondary_advisor_id, scope_text, directions_text, characteristics_text, description from departments where id = $1', [departmentId])).rows[0];
      if (!d) throw notFound('department_not_found');
      if (!(await this.isActor(q, departmentId, ctx.userId))) throw forbidden('permission_denied');
      if (!d.scope_text) throw badRequest('profile_required');
      if (previous) {
        const p = (await q.query('select department_id, status from project_requests where id = $1', [previous])).rows[0];
        if (!p || p.department_id !== departmentId || !['rejected', 'final_rejected'].includes(p.status)) throw badRequest('invalid_previous_request');
      }
      await this.assertNotDuplicate(q, departmentId, title, description, money, previous || null);
      const context = await this.reviewContext(q, departmentId, title, description, previous || null);
      return { ...d, ...context, rows: await this.scheduleRemaining(q, departmentId, schedule) };
    });

    // 1) budget: decided by code. 2) fit with the department: decided by the language model (outside the transaction).
    const overBudget = this.firstOver(dept.rows);
    const review = overBudget ? null : await this.ai.review({ departmentName: dept.name, subUnits: dept.subUnits, existing: dept.existing, others: dept.others, profile: { scope: dept.scope_text, directions: dept.directions_text, characteristics: dept.characteristics_text, description: dept.description }, title, description, amount: money, remaining: dept.rows[0].remaining, schedule: dept.rows });

    return this.db.tx(ctx, async (q) => {
      await q.query('select 1 from departments where id = $1 for update', [departmentId]);
      // a second identical submit that raced past the first check is stopped here, under the department lock
      await this.assertNotDuplicate(q, departmentId, title, description, money, previous || null);
      const rows = await this.scheduleRemaining(q, departmentId, schedule); // may have changed while the model was thinking
      const over = this.firstOver(rows);
      let status: 'approved' | 'rejected' | 'consult';
      let decidedBy: 'budget' | 'ai' | null = 'ai';
      let aiVerdict: 'approve' | 'reject' | 'unavailable' | null = null;
      let reasonCode: string;
      let reasonText: string | null = null;
      let advisorId: string | null = null;
      if (over) {
        status = 'rejected';
        decidedBy = 'budget';
        reasonCode = 'over_budget';
      } else if (!review) {
        aiVerdict = 'unavailable';
        reasonCode = 'ai_unavailable';
        decidedBy = null;
        if (dept.advisor_id || dept.secondary_advisor_id) {
          status = 'consult'; // nobody could judge it automatically: an advisor reviews it
          advisorId = dept.advisor_id ?? dept.secondary_advisor_id;
        } else status = 'rejected';
      } else if (review.verdict === 'approve') {
        status = 'approved';
        aiVerdict = 'approve';
        reasonCode = 'ai_approved';
        reasonText = review.reason;
      } else {
        status = 'rejected';
        aiVerdict = 'reject';
        reasonCode = 'ai_rejected';
        reasonText = review.reason;
      }
      const r = (
        await q.query(
          `insert into project_requests(org_id, department_id, requester_id, title, description, amount, status, decided_by, ai_verdict, reason_code, reason_text, reason_params, advisor_id, previous_request_id, years, start_year)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,$15,$16) returning id`,
          [ctx.orgId, departmentId, ctx.userId, title, description, money, status, decidedBy, aiVerdict, reasonCode, reasonText, json(over ? { year: over.year, amount: over.amount, remaining: over.remaining } : {}), advisorId, previous || null, years, startYear],
        )
      ).rows[0];
      for (const s of schedule) await q.query('insert into request_allocations(org_id, request_id, fiscal_year, amount) values ($1,$2,$3,$4)', [ctx.orgId, r.id, s.year, s.amount]);
      await this.event(q, ctx.orgId, r.id, 'submitted', ctx);
      await this.event(q, ctx.orgId, r.id, status === 'approved' ? 'auto_approved' : status === 'consult' ? 'forwarded_to_advisor' : 'auto_rejected', null, reasonText);
      await this.audit.log(q, this.auth.actor(ctx), { action: `request.${status === 'consult' ? 'forwarded' : status}`, entityType: 'project_request', entityId: r.id, details: { amount: money, decidedBy, reason: reasonCode } });
      if (status === 'consult' && advisorId) await this.notifications.notify(q, ctx.orgId, [dept.advisor_id, dept.secondary_advisor_id].filter(Boolean), 'consult_requested', { title, actor: ctx.username }, `/requests/${r.id}`);
      // the manager, the authorised people and the requester are told, in their notifications, what the system decided
      if (status === 'rejected' || status === 'approved') {
        const audience = [...(await this.actors(q, departmentId)), ctx.userId];
        await this.notifications.notify(q, ctx.orgId, audience, status === 'rejected' ? 'request_auto_rejected' : 'request_auto_approved', { title, by: decidedBy ?? 'ai' }, `/requests/${r.id}`);
      }
      return { id: r.id, status, decidedBy, reasonCode, reasonText, remaining: rows[0].remaining, schedule: rows };
    });
  }

  /** The department asks a digital transformation advisor to review a rejected request. */
  async consult(ctx: AuthCtx, id: string, input: { note?: string }) {
    if (!isUuid(id)) throw notFound('request_not_found');
    const note = str(input?.note, 1000);
    return this.db.tx(ctx, async (q) => {
      const r = (await q.query('select r.*, d.manager_id, d.advisor_id as dept_advisor, d.secondary_advisor_id as dept_secondary from project_requests r join departments d on d.id = r.department_id where r.id = $1 for update of r', [id])).rows[0];
      if (!r) throw notFound('request_not_found');
      if (r.manager_id !== ctx.userId && r.requester_id !== ctx.userId && !(await this.isActor(q, r.department_id, ctx.userId))) throw forbidden('permission_denied');
      if (r.status !== 'rejected') throw conflict('wrong_state');
      const advisors = [r.dept_advisor, r.dept_secondary].filter(Boolean);
      if (!advisors.length) throw conflict('no_advisor');
      await q.query(`update project_requests set status = 'consult', advisor_id = $2, consult_note = $3, updated_at = now() where id = $1`, [id, advisors[0], note || null]);
      await this.event(q, ctx.orgId, id, 'consult_requested', ctx, note || null);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'consult.requested', entityType: 'project_request', entityId: id });
      await this.notifications.notify(q, ctx.orgId, advisors, 'consult_requested', { title: r.title, actor: ctx.username }, `/requests/${id}`);
      return { ok: true };
    });
  }

  /** The advisor decides a consultation: approve, send back for clarification, or reject for good. */
  async advise(ctx: AuthCtx, id: string, input: { decision?: string; note?: string }) {
    if (!isUuid(id)) throw notFound('request_not_found');
    const decision = input?.decision;
    if (!['approve', 'clarify', 'reject'].includes(decision as string)) throw badRequest('invalid_decision');
    const note = str(input?.note, 1000);
    if (decision !== 'approve' && note.length < 3) throw badRequest('note_required');
    return this.db.tx(ctx, async (q) => {
      const r = (await q.query('select * from project_requests where id = $1 for update', [id])).rows[0];
      if (!r) throw notFound('request_not_found');
      const dept = (await q.query('select advisor_id, secondary_advisor_id from departments where id = $1', [r.department_id])).rows[0];
      if (!can(ctx.role, 'dept.advise') || (dept.advisor_id !== ctx.userId && dept.secondary_advisor_id !== ctx.userId)) throw forbidden('permission_denied', { permission: 'dept.advise' });
      if (r.requester_id === ctx.userId) throw forbidden('segregation_of_duties');
      if (r.status !== 'consult') throw conflict('wrong_state');
      let status: string;
      let kind: 'consult_approved' | 'consult_returned' | 'consult_rejected';
      if (decision === 'approve') {
        await q.query('select 1 from departments where id = $1 for update', [r.department_id]);
        const allocations = (await q.query('select fiscal_year as year, amount::float8 as amount from request_allocations where request_id = $1 order by fiscal_year', [id])).rows;
        const over = this.firstOver(await this.scheduleRemaining(q, r.department_id, allocations));
        if (over) throw conflict('over_budget', { year: over.year, amount: over.amount, remaining: over.remaining });
        status = 'approved';
        kind = 'consult_approved';
      } else if (decision === 'clarify') {
        status = 'clarification';
        kind = 'consult_returned';
      } else {
        status = 'final_rejected';
        kind = 'consult_rejected';
      }
      await q.query('update project_requests set status = $2, decided_by = case when $2 = \'clarification\' then decided_by else \'advisor\' end, updated_at = now() where id = $1', [id, status]);
      await this.event(q, ctx.orgId, id, `advisor_${decision}`, ctx, note || null);
      await this.audit.log(q, this.auth.actor(ctx), { action: `consult.${decision}`, entityType: 'project_request', entityId: id });
      await this.notifications.notify(q, ctx.orgId, [r.requester_id], kind, { title: r.title, actor: ctx.username }, `/requests/${id}`);
      return { ok: true, status };
    });
  }

  /** The department answers a clarification request. The request goes straight back to the advisor. */
  async clarify(ctx: AuthCtx, id: string, input: { note?: string; description?: string; amount?: number | string }) {
    if (!isUuid(id)) throw notFound('request_not_found');
    const note = str(input?.note, 1000);
    if (note.length < 3) throw badRequest('note_required');
    return this.db.tx(ctx, async (q) => {
      const r = (await q.query('select r.*, d.manager_id, d.advisor_id as dept_advisor, d.secondary_advisor_id as dept_secondary from project_requests r join departments d on d.id = r.department_id where r.id = $1 for update of r', [id])).rows[0];
      if (!r) throw notFound('request_not_found');
      if (r.manager_id !== ctx.userId && r.requester_id !== ctx.userId && !(await this.isActor(q, r.department_id, ctx.userId))) throw forbidden('permission_denied');
      if (r.status !== 'clarification') throw conflict('wrong_state');
      let description = r.description;
      if (input.description !== undefined) {
        description = str(input.description, 3000);
        if (description.length < 10) throw badRequest('description_required');
      }
      let amount = Number(r.amount);
      if (input.amount !== undefined) {
        amount = Number(input.amount);
        if (!Number.isFinite(amount) || amount < 0 || amount > MAX_MONEY) throw badRequest('invalid_amount');
        amount = Math.round(amount * 100) / 100;
      }
      await q.query(`update project_requests set status = 'consult', description = $2, amount = $3, updated_at = now() where id = $1`, [id, description, amount]);
      if (amount !== Number(r.amount)) {
        await q.query('delete from request_allocations where request_id = $1', [id]);
        for (const [i, a] of splitAmount(amount, Number(r.years)).entries()) await q.query('insert into request_allocations(org_id, request_id, fiscal_year, amount) values ($1,$2,$3,$4)', [ctx.orgId, id, Number(r.start_year) + i, a]);
      }
      await this.event(q, ctx.orgId, id, 'clarified', ctx, note);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'consult.clarified', entityType: 'project_request', entityId: id });
      await this.notifications.notify(q, ctx.orgId, [r.dept_advisor, r.dept_secondary].filter(Boolean), 'consult_requested', { title: r.title, actor: ctx.username }, `/requests/${id}`);
      return { ok: true };
    });
  }

  /** What waits for the caller, shown as a message at the top of every page. */
  async attention(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const advise = (
        await q.query(`select r.id from project_requests r join departments d on d.id = r.department_id where r.status = 'consult' and (d.advisor_id = $1 or d.secondary_advisor_id = $1) order by r.created_at`, [ctx.userId])
      ).rows;
      const mineWhere = `(r.requester_id = $1 or d.manager_id = $1 or exists (select 1 from department_delegates x where x.department_id = d.id and x.user_id = $1))`;
      const rejected = (
        await q.query(`select r.id from project_requests r join departments d on d.id = r.department_id where r.status = 'rejected' and r.decided_by in ('ai','budget') and ${mineWhere} order by r.created_at desc`, [ctx.userId])
      ).rows;
      const clarify = (await q.query(`select r.id from project_requests r join departments d on d.id = r.department_id where r.status = 'clarification' and ${mineWhere} order by r.created_at desc`, [ctx.userId])).rows;
      return {
        awaitingAdvice: { count: advise.length, firstId: advise[0]?.id ?? null },
        autoRejected: { count: rejected.length, firstId: rejected[0]?.id ?? null },
        needsClarification: { count: clarify.length, firstId: clarify[0]?.id ?? null },
      };
    });
  }
}
