import { Injectable } from '@nestjs/common';
import { can } from '@bunyan/metamodel';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthCtx } from '../common/auth-context';
import { toCsv, parseYearRange } from '../common/csv';
import { isUuid, str } from '../common/util';
import { DbService, Q } from '../db/db.service';
import { badRequest, conflict, forbidden, notFound } from '../errors';
import { DepartmentsService } from './departments.service';
import { currentFiscalYear, yearBudgetSql, yearCommittedSql, yearSpentSql } from './fiscal';
import { rollups } from './rollup';

const MAX_MONEY = 1e12;
const EXECUTION_NEXT: Record<string, string[]> = {
  not_started: ['in_progress', 'cancelled'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

/** Budgets by fiscal year, project execution and spending. */
@Injectable()
export class BudgetService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly departments: DepartmentsService,
  ) {}

  private parseYear(v: unknown, def = currentFiscalYear()): number {
    if (v === undefined || v === null || v === '') return def;
    const y = Number(v);
    if (!Number.isInteger(y) || y < 2000 || y > 2100) throw badRequest('invalid_year');
    return y;
  }

  private money(v: unknown): number {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > MAX_MONEY) throw badRequest('invalid_amount');
    return Math.round(n * 100) / 100;
  }

  // ------------------------------------------------------ budgets by year

  /** Budget of a department for the years around today: the annual budget, or the amount set for that year. */
  async listBudgets(ctx: AuthCtx, departmentId: string) {
    if (!isUuid(departmentId)) throw notFound('department_not_found');
    return this.db.tx(ctx, async (q) => {
      const ids = await this.departments.visibleIds(q, ctx);
      if (ids && !ids.has(departmentId)) throw notFound('department_not_found');
      const now = currentFiscalYear();
      const years = Array.from({ length: 7 }, (_, i) => now - 1 + i);
      const rows = [];
      for (const y of years) {
        const r = (
          await q.query(
            `select (${yearBudgetSql(y)})::float8 as budget, (${yearCommittedSql(y)})::float8 as committed, (${yearSpentSql(y)})::float8 as spent,
                    exists(select 1 from department_budgets b where b.department_id = d.id and b.fiscal_year = ${y}) as "isOverride"
             from departments d where d.id = $1`,
            [departmentId],
          )
        ).rows[0];
        if (!r) throw notFound('department_not_found');
        rows.push({ year: y, ...r, remaining: r.budget - r.committed });
      }
      return { currentYear: now, rows };
    });
  }

  /** Set the budget of one fiscal year (replaces the annual budget for that year). */
  async setYearBudget(ctx: AuthCtx, departmentId: string, yearValue: unknown, amountValue: unknown) {
    if (!isUuid(departmentId)) throw notFound('department_not_found');
    const year = this.parseYear(yearValue);
    const amount = this.money(amountValue);
    return this.db.tx(ctx, async (q) => {
      if (!(await q.query('select 1 from departments where id = $1 for update', [departmentId])).rows.length) throw notFound('department_not_found');
      await q.query(
        `insert into department_budgets(org_id, department_id, fiscal_year, amount) values ($1,$2,$3,$4)
         on conflict (department_id, fiscal_year) do update set amount = excluded.amount`,
        [ctx.orgId, departmentId, year, amount],
      );
      await this.audit.log(q, this.auth.actor(ctx), { action: 'department.year_budget_set', entityType: 'department', entityId: departmentId, details: { year, amount } });
      return { ok: true };
    });
  }

  /** Remove the amount of one year: the annual budget applies again. */
  async clearYearBudget(ctx: AuthCtx, departmentId: string, yearValue: unknown) {
    if (!isUuid(departmentId)) throw notFound('department_not_found');
    const year = this.parseYear(yearValue);
    return this.db.tx(ctx, async (q) => {
      await q.query('delete from department_budgets where department_id = $1 and fiscal_year = $2', [departmentId, year]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'department.year_budget_cleared', entityType: 'department', entityId: departmentId, details: { year } });
      return { ok: true };
    });
  }

  // --------------------------------------------------------------- periods

  private range(from: unknown, to: unknown) {
    const r = parseYearRange(from, to);
    if (!r) throw badRequest('invalid_range');
    return r;
  }

  /** Budget, committed, spent and remaining for a period of years: by year, and by department over the whole period. */
  async periodOverview(ctx: AuthCtx, fromValue: unknown, toValue: unknown) {
    const { from, to } = this.range(fromValue, toValue);
    const years: any[] = [];
    const byDept = new Map<string, any>();
    for (let y = from; y <= to; y++) {
      const o = await this.overview(ctx, y);
      years.push({ year: y, ...o.totals });
      for (const r of o.rows) {
        const d = byDept.get(r.id) ?? { id: r.id, nameAr: r.nameAr, nameEn: r.nameEn, budget: 0, committed: 0, spent: 0, remaining: 0 };
        d.budget += r.budget;
        d.committed += r.committed;
        d.spent += r.spent;
        d.remaining += r.remaining;
        byDept.set(r.id, d);
      }
    }
    const sum = (k: string) => years.reduce((s: number, y: any) => s + Number(y[k]), 0);
    return { from, to, years, departments: [...byDept.values()], totals: { budget: sum('budget'), committed: sum('committed'), spent: sum('spent'), remaining: sum('remaining') } };
  }

  /** A CSV report of the period: the budget of every department by year, or every approved project with its yearly payments. */
  async report(ctx: AuthCtx, fromValue: unknown, toValue: unknown, type: unknown) {
    const { from, to } = this.range(fromValue, toValue);
    let csv: string;
    if (type === 'projects') {
      csv = await this.db.tx(ctx, async (q) => {
        const ids = await this.departments.visibleIds(q, ctx);
        const rows = (
          await q.query(
            `select d.id as dept, d.name_en as "nameEn", d.name_ar as "nameAr", r.title, r.execution_status as execution, r.amount::float8 as total, r.years, a.fiscal_year as year, a.amount::float8 as planned,
                    coalesce((select sum(e.amount) from project_expenses e where e.request_id = r.id and extract(year from e.spent_on) = a.fiscal_year), 0)::float8 as spent
             from project_requests r join departments d on d.id = r.department_id join request_allocations a on a.request_id = r.id
             where r.status = 'approved' and a.fiscal_year between $1 and $2 order by d.name_en, r.title, a.fiscal_year`,
            [from, to],
          )
        ).rows.filter((r: any) => !ids || ids.has(r.dept));
        return toCsv(
          ['Department', 'Department (Arabic)', 'Project', 'Execution', 'Total amount', 'Years', 'Year', 'Planned', 'Spent', 'Left'],
          rows.map((r: any) => [r.nameEn, r.nameAr, r.title, r.execution, r.total, r.years, r.year, r.planned, r.spent, Math.round((r.planned - r.spent) * 100) / 100]),
        );
      });
    } else {
      const out: (string | number)[][] = [];
      for (let y = from; y <= to; y++) {
        const o = await this.overview(ctx, y);
        for (const r of o.rows) out.push([r.nameEn, r.nameAr, y, r.budget, r.committed, r.spent, r.remaining, r.budget > 0 ? Math.round((r.committed / r.budget) * 1000) / 10 : 0]);
      }
      csv = toCsv(['Department', 'Department (Arabic)', 'Year', 'Budget', 'Committed', 'Spent', 'Remaining', 'Committed %'], out);
    }
    await this.audit.logStandalone(this.auth.actor(ctx), { action: 'budget.exported', entityType: 'report', details: { type: type === 'projects' ? 'projects' : 'budget', from, to } });
    return { csv, filename: `bunyan-${type === 'projects' ? 'projects' : 'budget'}-${from}-${to}.csv` };
  }

  // ------------------------------------------------------------ overview

  /** Budget, committed, spent and remaining of every visible department for a fiscal year, with the totals. */
  async overview(ctx: AuthCtx, yearValue: unknown) {
    const year = this.parseYear(yearValue);
    return this.db.tx(ctx, async (q) => {
      const ids = await this.departments.visibleIds(q, ctx);
      const rows = (
        await q.query(
          `select d.id, d.parent_id as "parentId", d.name_ar as "nameAr", d.name_en as "nameEn",
                  (${yearBudgetSql(year)})::float8 as budget, (${yearCommittedSql(year)})::float8 as committed, (${yearSpentSql(year)})::float8 as spent,
                  (select count(*)::int from request_allocations a join project_requests r on r.id = a.request_id where r.department_id = d.id and r.status = 'approved' and a.fiscal_year = ${year}) as projects,
                  (select count(*)::int from request_allocations a join project_requests r on r.id = a.request_id where r.department_id = d.id and r.status = 'approved' and a.fiscal_year = ${year} and r.execution_status = 'in_progress') as running
           from departments d order by d.name_en`,
        )
      ).rows;
      // branch sums are computed over the whole tree, then the rows the reader may see are kept
      const withRemaining = rows.map((r: any) => ({ ...r, remaining: r.budget - r.committed }));
      const roll = rollups(withRemaining);
      const out = withRemaining.filter((r: any) => !ids || ids.has(r.id)).map((r: any) => ({ ...r, ...roll.get(r.id) }));
      const sum = (k: string) => out.reduce((s: number, r: any) => s + Number(r[k]), 0);
      return { year, rows: out, totals: { budget: sum('budget'), committed: sum('committed'), spent: sum('spent'), remaining: sum('remaining'), projects: sum('projects') } };
    });
  }

  /** Spending by month of a fiscal year (one department, or all visible ones), with the running total. */
  async timeline(ctx: AuthCtx, yearValue: unknown, departmentId?: string) {
    const year = this.parseYear(yearValue);
    return this.db.tx(ctx, async (q) => {
      const ids = await this.departments.visibleIds(q, ctx);
      const params: any[] = [year];
      let where = '';
      if (departmentId) {
        if (!isUuid(departmentId) || (ids && !ids.has(departmentId))) throw notFound('department_not_found');
        params.push(departmentId);
        where = 'and r.department_id = $2';
      }
      const rows = (
        await q.query(
          `select extract(month from e.spent_on)::int as month, sum(e.amount)::float8 as spent, count(*)::int as n, r.department_id as dept
           from project_expenses e join project_requests r on r.id = e.request_id
           where extract(year from e.spent_on) = $1 ${where} group by 1, r.department_id`,
          params,
        )
      ).rows.filter((r: any) => !ids || ids.has(r.dept));
      let budget = 0;
      let committed = 0;
      const depts = departmentId
        ? [departmentId]
        : (await q.query('select id from departments')).rows.map((r: any) => r.id).filter((id: string) => !ids || ids.has(id));
      for (const id of depts) {
        const r = (await q.query(`select (${yearBudgetSql(year)})::float8 as b, (${yearCommittedSql(year)})::float8 as c from departments d where d.id = $1`, [id])).rows[0];
        budget += r.b;
        committed += r.c;
      }
      let running = 0;
      const months = Array.from({ length: 12 }, (_, i) => {
        const spent = rows.filter((r: any) => r.month === i + 1).reduce((s: number, r: any) => s + r.spent, 0);
        const n = rows.filter((r: any) => r.month === i + 1).reduce((s: number, r: any) => s + r.n, 0);
        running += spent;
        return { month: i + 1, spent, payments: n, cumulative: Math.round(running * 100) / 100 };
      });
      return { year, budget, committed, spent: running, months };
    });
  }

  // ------------------------------------------------- execution and spending

  private async projectForTracking(q: Q, ctx: AuthCtx, requestId: string) {
    const r = (
      await q.query(
        'select r.id, r.title, r.status, r.execution_status, r.start_year, r.years, r.department_id, d.manager_id from project_requests r join departments d on d.id = r.department_id where r.id = $1 for update of r',
        [requestId],
      )
    ).rows[0];
    if (!r) throw notFound('request_not_found');
    const ids = await this.departments.visibleIds(q, ctx);
    if (ids && !ids.has(r.department_id)) throw notFound('request_not_found');
    if (r.manager_id !== ctx.userId && !this.auth.allows(ctx.role, ctx.username, 'dept.manage')) throw forbidden('permission_denied');
    if (r.status !== 'approved') throw conflict('wrong_state');
    return r;
  }

  /** The manager of the department (or the administrator) records a payment of an approved project. */
  async addExpense(ctx: AuthCtx, requestId: string, input: { spentOn?: string; amount?: number | string; note?: string }) {
    if (!isUuid(requestId)) throw notFound('request_not_found');
    const amount = this.money(input?.amount);
    if (amount <= 0) throw badRequest('invalid_amount');
    const spentOn = String(input?.spentOn ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(spentOn) || Number.isNaN(Date.parse(spentOn))) throw badRequest('invalid_date');
    return this.db.tx(ctx, async (q) => {
      const r = await this.projectForTracking(q, ctx, requestId);
      if (['completed', 'cancelled'].includes(r.execution_status)) throw conflict('project_closed');
      const y = Number(spentOn.slice(0, 4));
      if (y < r.start_year || y > r.start_year + r.years - 1) throw badRequest('date_outside_project', { from: r.start_year, to: r.start_year + r.years - 1 });
      const e = await q.query('insert into project_expenses(org_id, request_id, spent_on, amount, note, created_by) values ($1,$2,$3,$4,$5,$6) returning id', [ctx.orgId, requestId, spentOn, amount, str(input?.note, 300) || null, ctx.userId]);
      if (r.execution_status === 'not_started') await q.query("update project_requests set execution_status = 'in_progress', updated_at = now() where id = $1", [requestId]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'project.expense_added', entityType: 'project_request', entityId: requestId, details: { amount, spentOn } });
      return { id: e.rows[0].id };
    });
  }

  async removeExpense(ctx: AuthCtx, requestId: string, expenseId: string) {
    if (!isUuid(requestId) || !isUuid(expenseId)) throw notFound('request_not_found');
    return this.db.tx(ctx, async (q) => {
      const r = await this.projectForTracking(q, ctx, requestId);
      if (['completed', 'cancelled'].includes(r.execution_status)) throw conflict('project_closed');
      const gone = await q.query('delete from project_expenses where id = $1 and request_id = $2 returning amount::float8 as amount, spent_on', [expenseId, requestId]);
      if (!gone.rows.length) throw notFound('expense_not_found');
      await this.audit.log(q, this.auth.actor(ctx), { action: 'project.expense_removed', entityType: 'project_request', entityId: requestId, details: { amount: gone.rows[0].amount } });
      return { ok: true };
    });
  }

  /** not started, then in progress, then completed or cancelled. A closed project releases the part of its budget it did not spend. */
  async setExecution(ctx: AuthCtx, requestId: string, input: { status?: string }) {
    if (!isUuid(requestId)) throw notFound('request_not_found');
    const next = String(input?.status ?? '');
    if (!Object.keys(EXECUTION_NEXT).includes(next)) throw badRequest('invalid_status');
    return this.db.tx(ctx, async (q) => {
      const r = await this.projectForTracking(q, ctx, requestId);
      if (!EXECUTION_NEXT[r.execution_status].includes(next)) throw conflict('wrong_state');
      await q.query('update project_requests set execution_status = $2, updated_at = now() where id = $1', [requestId, next]);
      await this.audit.log(q, this.auth.actor(ctx), { action: `project.${next}`, entityType: 'project_request', entityId: requestId });
      return { ok: true, status: next };
    });
  }
}
