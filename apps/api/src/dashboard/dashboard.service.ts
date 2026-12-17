import { Injectable } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { AuthCtx } from '../common/auth-context';
import { DbService } from '../db/db.service';
import { currentFiscalYear } from '../departments/fiscal';
import { forbidden } from '../errors';
import { LicensesService } from '../licenses/licenses.service';

/**
 * The rules that sort a project into a bucket. They are returned with the dashboard, so that what the page says is what the code does.
 * A project is put in the first bucket that applies: overdue, then needs intervention, then on track.
 */
export const RULES = {
  adviceLateDays: 3, // a consultation waits for the advisor longer than this
  clarificationStaleDays: 14, // the department has not answered a clarification for longer than this
  notStartedLateDays: 30, // approved, but execution has not started for longer than this
} as const;

export type Bucket = 'overdue' | 'attention' | 'onTrack' | 'done';
type Reason = 'advice_late' | 'clarification_stale' | 'not_started_late' | 'start_year_passed' | 'past_end_year' | 'awaiting_advice' | 'over_budget' | 'clarification_waiting' | 'running' | 'approved_waiting' | 'completed' | 'cancelled' | 'rejected';

interface Row {
  id: string;
  seq: string;
  title: string;
  amount: number;
  spent: number;
  years: number;
  startYear: number;
  status: 'approved' | 'consult' | 'clarification' | 'rejected' | 'final_rejected';
  executionStatus: 'not_started' | 'in_progress' | 'completed' | 'cancelled';
  departmentId: string;
  departmentNameAr: string;
  departmentNameEn: string;
  idleDays: number;
  createdAt: string;
  updatedAt: string;
}

/** Which bucket a project belongs to and why. Pure, so that it can be tested with chosen numbers. */
export function classify(r: Pick<Row, 'status' | 'executionStatus' | 'idleDays' | 'amount' | 'spent' | 'startYear' | 'years'>, year: number): { bucket: Bucket; reason: Reason } {
  if (r.status === 'rejected' || r.status === 'final_rejected') return { bucket: 'done', reason: 'rejected' };
  if (r.status === 'consult') return r.idleDays > RULES.adviceLateDays ? { bucket: 'overdue', reason: 'advice_late' } : { bucket: 'attention', reason: 'awaiting_advice' };
  if (r.status === 'clarification') return r.idleDays > RULES.clarificationStaleDays ? { bucket: 'overdue', reason: 'clarification_stale' } : { bucket: 'onTrack', reason: 'clarification_waiting' };
  if (r.executionStatus === 'completed') return { bucket: 'done', reason: 'completed' };
  if (r.executionStatus === 'cancelled') return { bucket: 'done', reason: 'cancelled' };
  const endYear = r.startYear + r.years - 1;
  if (r.executionStatus === 'not_started') {
    if (r.startYear < year) return { bucket: 'overdue', reason: 'start_year_passed' };
    if (r.idleDays > RULES.notStartedLateDays) return { bucket: 'overdue', reason: 'not_started_late' };
    return { bucket: 'onTrack', reason: 'approved_waiting' };
  }
  if (endYear < year) return { bucket: 'overdue', reason: 'past_end_year' };
  if (r.spent > r.amount) return { bucket: 'attention', reason: 'over_budget' };
  return { bucket: 'onTrack', reason: 'running' };
}

const ITEMS = 10;

@Injectable()
export class DashboardService {
  constructor(
    private readonly db: DbService,
    private readonly auth: AuthService,
    private readonly licenses: LicensesService,
  ) {}

  /**
   * The dashboard of a member of the advisory office: the projects of the departments he or she advises (an administrator sees all),
   * the licences and payments of the whole corporation, and what changed in the repository lately. Every figure comes from the database.
   */
  async ea(ctx: AuthCtx, daysParam?: string) {
    if (!this.auth.allows(ctx.role, ctx.username, 'dept.advise') && !this.auth.allows(ctx.role, ctx.username, 'dept.manage')) throw forbidden('permission_denied', { permission: 'dept.advise' });
    const days = Math.min(90, Math.max(1, Math.trunc(Number(daysParam)) || 7));
    const all = ctx.role === 'administrator';
    const year = currentFiscalYear();

    const projectsRows: Row[] = await this.db.tx(ctx, async (q) =>
      (
        await q.query(
          `select r.id, r.seq::text as seq, r.title, r.amount::float8 as amount, r.years, r.start_year as "startYear", r.status, r.execution_status as "executionStatus",
                  r.department_id as "departmentId", d.name_ar as "departmentNameAr", d.name_en as "departmentNameEn",
                  floor(extract(epoch from (now() - r.updated_at)) / 86400)::int as "idleDays", r.created_at as "createdAt", r.updated_at as "updatedAt",
                  coalesce((select sum(e.amount) from project_expenses e where e.request_id = r.id), 0)::float8 as spent
             from project_requests r join departments d on d.id = r.department_id
            where ($2::boolean or d.advisor_id = $1 or d.secondary_advisor_id = $1 or r.advisor_id = $1)
            order by r.updated_at`,
          [ctx.userId, all],
        )
      ).rows,
    );
    const buckets: Record<Exclude<Bucket, 'all'>, any[]> = { overdue: [], attention: [], onTrack: [], done: [] };
    for (const r of projectsRows) {
      const c = classify(r, year);
      buckets[c.bucket].push({ bucket: c.bucket, id: r.id, seq: Number(r.seq), title: r.title, departmentNameAr: r.departmentNameAr, departmentNameEn: r.departmentNameEn, amount: r.amount, spent: r.spent, status: r.status, executionStatus: r.executionStatus, idleDays: r.idleDays, reason: c.reason });
    }
    const sorted = (list: any[]) => [...list].sort((a, b) => b.idleDays - a.idleDays);
    const counts = { all: projectsRows.length, overdue: buckets.overdue.length, attention: buckets.attention.length, onTrack: buckets.onTrack.length, done: buckets.done.length };
    // the whole list in one view: every project in the scope, the most idle first
    const everything = sorted([...buckets.overdue, ...buckets.attention, ...buckets.onTrack, ...buckets.done]);
    const projects = {
      total: projectsRows.length,
      counts,
      items: { all: everything.slice(0, ITEMS * 3), overdue: sorted(buckets.overdue).slice(0, ITEMS), attention: sorted(buckets.attention).slice(0, ITEMS), onTrack: sorted(buckets.onTrack).slice(0, ITEMS), done: sorted(buckets.done).slice(0, ITEMS) },
      amount: projectsRows.filter((r) => r.status === 'approved' && r.executionStatus !== 'cancelled').reduce((n, r) => n + r.amount, 0),
      spent: projectsRows.reduce((n, r) => n + r.spent, 0),
    };

    // licences: the whole corporation, the same figures as the licences page
    const lic = await this.licenses.list(ctx, {});
    const due = lic.rows.filter((l: any) => l.daysToPayment !== null && l.daysToPayment <= 30).sort((a: any, b: any) => a.daysToPayment - b.daysToPayment);
    const expiring = lic.rows.filter((l: any) => l.daysToExpiry !== null && l.daysToExpiry <= 30).sort((a: any, b: any) => a.daysToExpiry - b.daysToExpiry);
    const slim = (l: any) => ({ id: l.id, name: l.name, vendor: l.vendor, cost: l.cost, departmentNameAr: l.departmentNameAr, departmentNameEn: l.departmentNameEn, nextPaymentDate: l.nextPaymentDate, daysToPayment: l.daysToPayment, expiryDate: l.expiryDate, daysToExpiry: l.daysToExpiry });
    const licenses = {
      total: lic.summary.total,
      paymentsOverdue: due.filter((l: any) => l.daysToPayment < 0).length,
      paymentsDue: due.filter((l: any) => l.daysToPayment >= 0).length,
      paymentsAmount: due.reduce((n: number, l: any) => n + l.cost, 0),
      expired: lic.summary.expired,
      expiringSoon: lic.summary.within30,
      payments: due.slice(0, ITEMS).map(slim),
      expiry: expiring.slice(0, ITEMS).map(slim),
    };

    // the repository: what was added in the last `days` days
    const repository = await this.db.tx(ctx, async (q) => {
      const since = `now() - ($1::int * interval '1 day')`;
      const systems = (
        await q.query(
          `select o.id, o.name, o.name_ar as "nameAr", o.type_key as "typeKey", o.created_at as "createdAt", u.name as "createdByName"
             from objects o left join users u on u.id = o.created_by
            where o.type_key = 'application_component' and o.status = 'active' and o.created_at >= ${since} order by o.created_at desc`,
          [days],
        )
      ).rows;
      const byType = (await q.query(`select type_key as "typeKey", count(*)::int as n from objects where status = 'active' and created_at >= ${since} group by type_key order by n desc`, [days])).rows;
      const relCount = Number((await q.query(`select count(*)::int as n from relationships where created_at >= ${since}`, [days])).rows[0].n);
      const rels = (
        await q.query(
          `select r.id, r.relation, s.id as "sourceId", s.name as "sourceName", s.name_ar as "sourceNameAr", t.id as "targetId", t.name as "targetName", t.name_ar as "targetNameAr", r.created_at as "createdAt"
             from relationships r join objects s on s.id = r.source_id join objects t on t.id = r.target_id
            where r.created_at >= ${since} order by r.created_at desc limit ${ITEMS}`,
          [days],
        )
      ).rows;
      return {
        days,
        newObjects: byType.reduce((n: number, r: any) => n + r.n, 0),
        newSystems: systems.length,
        newRelationships: relCount,
        systems: systems.slice(0, ITEMS),
        relationships: rels,
        byType,
      };
    });

    return { scope: all ? 'all' : 'mine', asOf: new Date().toISOString(), year, rules: RULES, projects, licenses, repository };
  }
}
