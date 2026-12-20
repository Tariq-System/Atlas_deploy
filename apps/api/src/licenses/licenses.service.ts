import { Injectable, Logger } from '@nestjs/common';
import { can } from '@bunyan/metamodel';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthCtx } from '../common/auth-context';
import { toCsv, parseYearRange } from '../common/csv';
import { isUuid, str } from '../common/util';
import { DbService, Q } from '../db/db.service';
import { DepartmentsService, SEE_ALL } from '../departments/departments.service';
import { badRequest, forbidden, notFound } from '../errors';
import { NotificationsService, NotificationKind } from '../notifications/notifications.service';
import { CryptoService } from '../security/crypto.service';

const KINDS = ['license', 'subscription', 'support', 'certificate', 'domain'];
const ASSETS = ['server', 'application', 'database', 'other'];
const CYCLES = ['one_time', 'monthly', 'quarterly', 'yearly'];
const EXPIRY_STEPS = [60, 30, 14, 7, 0];
const PAYMENT_STEPS = [30, 14, 7, 0];
const MAX_MONEY = 1e12;

const COLS = `l.id, l.name, l.vendor, l.kind, l.asset_type as "assetType", l.asset_object_id as "assetObjectId", o.name as "assetName",
  l.department_id as "departmentId", d.name_ar as "departmentNameAr", d.name_en as "departmentNameEn",
  (l.key_encrypted is not null) as "hasKey", l.key_hint as "keyHint", l.seats, l.cost::float8 as cost, l.billing_cycle as "billingCycle",
  to_char(l.start_date, 'YYYY-MM-DD') as "startDate", to_char(l.expiry_date, 'YYYY-MM-DD') as "expiryDate", to_char(l.next_payment_date, 'YYYY-MM-DD') as "nextPaymentDate",
  (l.expiry_date - current_date)::int as "daysToExpiry", (l.next_payment_date - current_date)::int as "daysToPayment",
  l.auto_renew as "autoRenew", l.notes, d.manager_id as "managerId"`;
const FROM = 'from licenses l left join departments d on d.id = l.department_id left join objects o on o.id = l.asset_object_id';

export interface LicenseInput {
  name?: string;
  vendor?: string;
  kind?: string;
  assetType?: string;
  assetObjectId?: string | null;
  departmentId?: string | null;
  licenseKey?: string;
  clearKey?: boolean;
  seats?: number | string | null;
  cost?: number | string;
  billingCycle?: string;
  startDate?: string | null;
  expiryDate?: string | null;
  nextPaymentDate?: string | null;
  autoRenew?: boolean;
  notes?: string;
}

const dateOrNull = (v: unknown): string | null => {
  if (v === undefined || v === null || v === '') return null;
  const s = String(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw badRequest('invalid_date');
  return s;
};

function status(days: number | null): 'none' | 'ok' | 'warning' | 'critical' | 'expired' {
  if (days === null || days === undefined) return 'none';
  if (days < 0) return 'expired';
  if (days <= 30) return 'critical';
  if (days <= 90) return 'warning';
  return 'ok';
}

/** Licences, subscriptions and serial keys of servers, applications and databases: expiry, payment and renewal dates, with alerts. */
@Injectable()
export class LicensesService {
  private readonly log = new Logger('Licenses');

  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly crypto: CryptoService,
    private readonly departments: DepartmentsService,
    private readonly notifications: NotificationsService,
  ) {}

  // -------------------------------------------------------------- access

  private canManage(ctx: AuthCtx, managerId: string | null | undefined, departmentId: string | null | undefined): boolean {
    if (this.auth.allows(ctx.role, ctx.username, 'dept.manage')) return true;
    return !!departmentId && managerId === ctx.userId;
  }

  /** Licences are followed by the whole advisory office, not by the one who advises a given department. */
  private async scope(q: Q, ctx: AuthCtx): Promise<Set<string> | null> {
    return ctx.role === 'architect' ? null : this.departments.visibleIds(q, ctx);
  }

  private async visible(q: Q, ctx: AuthCtx, departmentId: string | null): Promise<boolean> {
    const ids = await this.scope(q, ctx);
    if (!ids) return true;
    return !!departmentId && ids.has(departmentId);
  }

  // ---------------------------------------------------------------- list

  async list(ctx: AuthCtx, f: { department?: string; filter?: string }) {
    return this.db.tx(ctx, async (q) => {
      const ids = await this.scope(q, ctx);
      const params: any[] = [];
      const where: string[] = [];
      if (f.department && isUuid(f.department)) {
        params.push(f.department);
        where.push(`l.department_id = $${params.length}`);
      }
      const w = where.length ? `where ${where.join(' and ')}` : '';
      let rows = (await q.query(`select ${COLS} ${FROM} ${w} order by l.expiry_date nulls last, l.name`, params)).rows;
      if (ids) rows = rows.filter((r: any) => r.departmentId && ids.has(r.departmentId));
      let out = rows.map((r: any) => ({
        ...r,
        expiryStatus: status(r.daysToExpiry),
        paymentStatus: status(r.daysToPayment),
        // total cost = seats or units x cost of one payment (a licence without a count is one unit)
        totalCost: Math.round((r.seats ?? 1) * r.cost * 100) / 100,
        canManage: this.canManage(ctx, r.managerId, r.departmentId),
        managerId: undefined,
      }));
      const summary = {
        total: out.length,
        totalCost: Math.round(out.reduce((a, r) => a + r.totalCost, 0) * 100) / 100,
        expired: out.filter((r) => r.expiryStatus === 'expired').length,
        within30: out.filter((r) => r.daysToExpiry !== null && r.daysToExpiry >= 0 && r.daysToExpiry <= 30).length,
        within90: out.filter((r) => r.daysToExpiry !== null && r.daysToExpiry >= 0 && r.daysToExpiry <= 90).length,
        paymentsWithin30: out.filter((r) => r.daysToPayment !== null && r.daysToPayment >= 0 && r.daysToPayment <= 30).length,
      };
      if (f.filter === 'attention') out = out.filter((r) => ['expired', 'critical', 'warning'].includes(r.expiryStatus) || ['expired', 'critical'].includes(r.paymentStatus));
      return { summary, rows: out, canCreate: true };
    });
  }

  // ------------------------------------------------------- create, change

  private async clean(q: Q, input: LicenseInput, base?: any) {
    const has = (k: keyof LicenseInput) => Object.prototype.hasOwnProperty.call(input, k);
    const name = has('name') ? str(input.name, 200) : base.name;
    if (!name) throw badRequest('name_required');
    const kind = has('kind') ? String(input.kind) : base?.kind ?? 'license';
    const assetType = has('assetType') ? String(input.assetType) : base?.asset_type ?? 'application';
    const cycle = has('billingCycle') ? String(input.billingCycle) : base?.billing_cycle ?? 'yearly';
    if (!KINDS.includes(kind)) throw badRequest('invalid_license_kind');
    if (!ASSETS.includes(assetType)) throw badRequest('invalid_asset_type');
    if (!CYCLES.includes(cycle)) throw badRequest('invalid_billing_cycle');
    const costValue = has('cost') ? Number(input.cost) : Number(base?.cost ?? 0);
    if (!Number.isFinite(costValue) || costValue < 0 || costValue > MAX_MONEY) throw badRequest('invalid_amount');
    let seats: number | null = base?.seats ?? null;
    if (has('seats')) {
      if (input.seats === null || input.seats === '' || input.seats === undefined) seats = null;
      else {
        seats = Number(input.seats);
        if (!Number.isInteger(seats) || seats < 0) throw badRequest('invalid_seats');
      }
    }
    const departmentId = has('departmentId') ? input.departmentId || null : base?.department_id ?? null;
    if (departmentId && (!isUuid(departmentId) || !(await q.query('select 1 from departments where id = $1', [departmentId])).rows.length)) throw badRequest('invalid_department');
    const assetObjectId = has('assetObjectId') ? input.assetObjectId || null : base?.asset_object_id ?? null;
    if (assetObjectId && (!isUuid(assetObjectId) || !(await q.query('select 1 from objects where id = $1', [assetObjectId])).rows.length)) throw badRequest('invalid_asset');
    const startDate = has('startDate') ? dateOrNull(input.startDate) : base?.start_date_text ?? null;
    const expiryDate = has('expiryDate') ? dateOrNull(input.expiryDate) : base?.expiry_date_text ?? null;
    const nextPaymentDate = has('nextPaymentDate') ? dateOrNull(input.nextPaymentDate) : base?.next_payment_text ?? null;
    if (startDate && expiryDate && expiryDate < startDate) throw badRequest('expiry_before_start');
    return {
      name,
      vendor: has('vendor') ? str(input.vendor, 200) || null : base?.vendor ?? null,
      kind,
      assetType,
      cycle,
      cost: Math.round(costValue * 100) / 100,
      seats,
      departmentId,
      assetObjectId,
      startDate,
      expiryDate,
      nextPaymentDate,
      autoRenew: has('autoRenew') ? !!input.autoRenew : base?.auto_renew ?? false,
      notes: has('notes') ? str(input.notes, 1000) || null : base?.notes ?? null,
    };
  }

  private keyColumns(input: LicenseInput): { encrypted: string | null; hint: string | null } | null {
    if (input.clearKey) return { encrypted: null, hint: null };
    const key = typeof input.licenseKey === 'string' ? input.licenseKey.trim().slice(0, 500) : '';
    if (!key) return null;
    return { encrypted: this.crypto.encryptSecret(key), hint: key.length > 4 ? `••••${key.slice(-4)}` : '••••' };
  }

  async create(ctx: AuthCtx, input: LicenseInput) {
    return this.db.tx(ctx, async (q) => {
      const c = await this.clean(q, input);
      const mgr = c.departmentId ? (await q.query('select manager_id from departments where id = $1', [c.departmentId])).rows[0]?.manager_id : null;
      if (!this.canManage(ctx, mgr, c.departmentId)) throw forbidden('permission_denied');
      const k = this.keyColumns(input);
      const r = await q.query(
        `insert into licenses(org_id, department_id, name, vendor, kind, asset_type, asset_object_id, key_encrypted, key_hint, seats, cost, billing_cycle, start_date, expiry_date, next_payment_date, auto_renew, notes, created_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) returning id`,
        [ctx.orgId, c.departmentId, c.name, c.vendor, c.kind, c.assetType, c.assetObjectId, k?.encrypted ?? null, k?.hint ?? null, c.seats, c.cost, c.cycle, c.startDate, c.expiryDate, c.nextPaymentDate, c.autoRenew, c.notes, ctx.userId],
      );
      await this.audit.log(q, this.auth.actor(ctx), { action: 'license.created', entityType: 'license', entityId: r.rows[0].id, details: { name: c.name, expiry: c.expiryDate } });
      return { id: r.rows[0].id };
    });
  }

  async update(ctx: AuthCtx, id: string, input: LicenseInput) {
    if (!isUuid(id)) throw notFound('license_not_found');
    return this.db.tx(ctx, async (q) => {
      const base = (
        await q.query(
          `select l.*, to_char(l.start_date,'YYYY-MM-DD') as start_date_text, to_char(l.expiry_date,'YYYY-MM-DD') as expiry_date_text, to_char(l.next_payment_date,'YYYY-MM-DD') as next_payment_text, d.manager_id
           from licenses l left join departments d on d.id = l.department_id where l.id = $1 for update of l`,
          [id],
        )
      ).rows[0];
      if (!base) throw notFound('license_not_found');
      if (!(await this.visible(q, ctx, base.department_id)) || !this.canManage(ctx, base.manager_id, base.department_id)) throw forbidden('permission_denied');
      const c = await this.clean(q, input, base);
      if (c.departmentId !== base.department_id) {
        const mgr = c.departmentId ? (await q.query('select manager_id from departments where id = $1', [c.departmentId])).rows[0]?.manager_id : null;
        if (!this.canManage(ctx, mgr, c.departmentId)) throw forbidden('permission_denied');
      }
      const k = this.keyColumns(input);
      // a new date means a renewal or a payment was made: the alerts start again
      const expiryChanged = c.expiryDate !== base.expiry_date_text;
      const paymentChanged = c.nextPaymentDate !== base.next_payment_text;
      await q.query(
        `update licenses set department_id = $2, name = $3, vendor = $4, kind = $5, asset_type = $6, asset_object_id = $7, seats = $8, cost = $9, billing_cycle = $10,
           start_date = $11, expiry_date = $12, next_payment_date = $13, auto_renew = $14, notes = $15,
           key_encrypted = case when $16::boolean then $17 else key_encrypted end, key_hint = case when $16::boolean then $18 else key_hint end,
           expiry_alert_days = case when $19::boolean then null else expiry_alert_days end, payment_alert_days = case when $20::boolean then null else payment_alert_days end, updated_at = now()
         where id = $1`,
        [id, c.departmentId, c.name, c.vendor, c.kind, c.assetType, c.assetObjectId, c.seats, c.cost, c.cycle, c.startDate, c.expiryDate, c.nextPaymentDate, c.autoRenew, c.notes, !!k, k?.encrypted ?? null, k?.hint ?? null, expiryChanged, paymentChanged],
      );
      await this.audit.log(q, this.auth.actor(ctx), { action: 'license.updated', entityType: 'license', entityId: id, details: { expiry: [base.expiry_date_text, c.expiryDate], keyChanged: !!k } });
      return { ok: true };
    });
  }

  async remove(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('license_not_found');
    return this.db.tx(ctx, async (q) => {
      const base = (await q.query('select l.name, l.department_id, d.manager_id from licenses l left join departments d on d.id = l.department_id where l.id = $1', [id])).rows[0];
      if (!base) throw notFound('license_not_found');
      if (!(await this.visible(q, ctx, base.department_id)) || !this.canManage(ctx, base.manager_id, base.department_id)) throw forbidden('permission_denied');
      await q.query('delete from licenses where id = $1', [id]);
      // the reminders about its expiry and payments point at it
      await q.query("delete from notifications n where n.link like '%' || $1::text || '%'", [id]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'license.deleted', entityType: 'license', entityId: id, details: { name: base.name } });
      return { ok: true };
    });
  }

  /** The serial key is shown only to the people who manage the licence, and every viewing is recorded in the audit log. */
  async revealKey(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('license_not_found');
    return this.db.tx(ctx, async (q) => {
      const base = (await q.query('select l.name, l.key_encrypted, l.department_id, d.manager_id from licenses l left join departments d on d.id = l.department_id where l.id = $1', [id])).rows[0];
      if (!base) throw notFound('license_not_found');
      if (!(await this.visible(q, ctx, base.department_id)) || !this.canManage(ctx, base.manager_id, base.department_id)) throw forbidden('permission_denied');
      if (!base.key_encrypted) throw notFound('license_key_missing');
      await this.audit.log(q, this.auth.actor(ctx), { action: 'license.key_viewed', entityType: 'license', entityId: id, details: { name: base.name } });
      return { key: this.crypto.decryptSecret(base.key_encrypted) };
    });
  }

  // ------------------------------------------------------------ forecast

  /** Payments expected in a calendar year (the fiscal year), by month, from the next payment date and the billing cycle. */
  async forecast(ctx: AuthCtx, yearValue: unknown) {
    const year = yearValue === undefined || yearValue === '' ? new Date().getFullYear() : Number(yearValue);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) throw badRequest('invalid_year');
    const p = await this.forecastPeriod(ctx, year, year);
    return { year, total: p.years[0].total, months: p.years[0].months };
  }

  /** Payments expected in each year of a period (two years before and after today by default), month by month. */
  async forecastPeriod(ctx: AuthCtx, fromValue: unknown, toValue: unknown) {
    const range = parseYearRange(fromValue, toValue);
    if (!range) throw badRequest('invalid_range');
    const { rows } = await this.list(ctx, {});
    const years = Array.from({ length: range.to - range.from + 1 }, (_, i) => ({
      year: range.from + i,
      total: 0,
      payments: 0,
      months: Array.from({ length: 12 }, (_, m) => ({ month: m + 1, amount: 0, payments: [] as { id: string; name: string; amount: number; date: string; department: string | null }[] })),
    }));
    const step = { monthly: 1, quarterly: 3, yearly: 12 } as Record<string, number>;
    for (const l of rows) {
      if (!l.nextPaymentDate || !l.cost) continue;
      let [y, m, d] = l.nextPaymentDate.split('-').map(Number);
      for (let guard = 0; guard < 2000 && y <= range.to; guard++) {
        const date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        if (l.expiryDate && date > l.expiryDate) break;
        if (y >= range.from) {
          const yr = years[y - range.from];
          yr.months[m - 1].amount += l.cost;
          yr.months[m - 1].payments.push({ id: l.id, name: l.name, amount: l.cost, date, department: l.departmentNameEn ?? null });
          yr.total += l.cost;
          yr.payments++;
        }
        if (l.billingCycle === 'one_time') break;
        m += step[l.billingCycle];
        while (m > 12) {
          m -= 12;
          y++;
        }
      }
    }
    return { from: range.from, to: range.to, total: years.reduce((s, y) => s + y.total, 0), years };
  }

  /** A CSV report: the list of licenses, or the expected payments of a period. Serial keys are never included. */
  async report(ctx: AuthCtx, type: unknown, fromValue: unknown, toValue: unknown) {
    let csv: string;
    let name: string;
    if (type === 'forecast') {
      const p = await this.forecastPeriod(ctx, fromValue, toValue);
      const out: (string | number | null)[][] = [];
      for (const y of p.years) for (const m of y.months) for (const x of m.payments) out.push([y.year, m.month, x.name, x.department, x.date, x.amount]);
      csv = toCsv(['Year', 'Month', 'License', 'Department', 'Payment date', 'Amount'], out);
      name = `bunyan-license-payments-${p.from}-${p.to}.csv`;
    } else {
      const { rows } = await this.list(ctx, {});
      csv = toCsv(
        ['Name', 'Vendor', 'Type', 'Applies to', 'Department', 'Seats', 'Cost', 'Billing', 'Start date', 'Expiry date', 'Days to expiry', 'Status', 'Next payment', 'Auto renew'],
        rows.map((r: any) => [r.name, r.vendor, r.kind, r.assetType, r.departmentNameEn ?? 'Whole organization', r.seats, r.cost, r.billingCycle, r.startDate, r.expiryDate, r.daysToExpiry, r.expiryStatus, r.nextPaymentDate, r.autoRenew ? 'yes' : 'no']),
      );
      name = 'bunyan-licenses.csv';
    }
    await this.audit.logStandalone(this.auth.actor(ctx), { action: 'license.exported', entityType: 'report', details: { type: type === 'forecast' ? 'forecast' : 'list' } });
    return { csv, filename: name };
  }

  // -------------------------------------------------------------- alerts

  /** Run by the scheduler: warn about licences that expire soon and payments that are due, once per step (60, 30, 14, 7 days, today, overdue). */
  async runAlerts(orgId: string): Promise<number> {
    return this.db.tx({ orgId }, async (q) => {
      const rows = (
        await q.query(
          `select l.id, l.name, l.department_id, l.expiry_alert_days, l.payment_alert_days, d.manager_id, d.advisor_id, d.secondary_advisor_id,
                  (l.expiry_date - current_date)::int as days_expiry, (l.next_payment_date - current_date)::int as days_payment
           from licenses l left join departments d on d.id = l.department_id
           where l.expiry_date is not null or l.next_payment_date is not null`,
        )
      ).rows;
      const admins = (await q.query("select id from users where role = 'administrator' and status = 'active'")).rows.map((r: any) => r.id);
      let sent = 0;
      const step = (days: number | null, steps: number[], last: number | null): number | null => {
        if (days === null) return null;
        const t = days < 0 ? -1 : steps.filter((s) => days <= s).sort((a, b) => a - b)[0];
        if (t === undefined) return null;
        return last === null || t < last ? t : null;
      };
      for (const l of rows) {
        const people = [...admins, l.manager_id, l.advisor_id, l.secondary_advisor_id].filter(Boolean);
        const e = step(l.days_expiry, EXPIRY_STEPS, l.expiry_alert_days);
        if (e !== null) {
          const kind: NotificationKind = e < 0 ? 'license_expired' : 'license_expiring';
          await this.notifications.notify(q, orgId, people, kind, { name: l.name, days: Math.max(l.days_expiry, 0) }, '/licenses');
          await q.query('update licenses set expiry_alert_days = $2 where id = $1', [l.id, e]);
          sent++;
        }
        const p = step(l.days_payment, PAYMENT_STEPS, l.payment_alert_days);
        if (p !== null) {
          const kind: NotificationKind = p < 0 ? 'license_payment_overdue' : 'license_payment_due';
          await this.notifications.notify(q, orgId, people, kind, { name: l.name, days: Math.max(l.days_payment, 0) }, '/licenses');
          await q.query('update licenses set payment_alert_days = $2 where id = $1', [l.id, p]);
          sent++;
        }
      }
      if (sent) this.log.log(`${sent} licence alert(s) sent`);
      return sent;
    });
  }
}
