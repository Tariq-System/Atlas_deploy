import { Inject, Injectable, Logger } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { Role, parseRole } from '@bunyan/metamodel';
import { AuditService } from '../audit/audit.service';
import { BCRYPT_COST } from '../auth/auth.service';
import { AppConfig, CONFIG } from '../config';
import { DbService, Q, json } from '../db/db.service';
import { DEFAULT_GOVERNED_TYPES, GovernanceService } from '../governance/governance.service';
import { MetamodelService } from '../metamodel/metamodel.service';
import { NotificationsService } from '../notifications/notifications.service';
import { Operation, RepositoryOps } from '../repository/repository-ops';
import { CryptoService } from '../security/crypto.service';
import { ORG_STRUCTURE } from './org-structure';
import { ORG_PROFILES } from './org-profiles';
import { ORG_DESCRIPTIONS } from './org-descriptions';
import { EA_OFFICE_KEY, EA_OFFICE_MEMBERS, EA_STAFF, distributeAdvisors } from './org-ea-staff';
import { ORG_DESCRIPTION_EXTRA } from './org-descriptions-extra';
import { NEW_UNIT_DESCRIPTIONS, NEW_UNIT_PROFILES } from './org-new-units';
import { IT_ANNUAL_BUDGET, IT_PROJECTS } from './org-projects';
import { RAYAT_DIAGRAMS, RAYAT_EXTRA_DIAGRAMS, RAYAT_EXTRA_OBJECTS, RAYAT_EXTRA_RELS, RAYAT_OBJECTS, RAYAT_RELS, RObj } from './org-rayat';
import { GOV_DIAGRAMS, GOV_OBJECTS, GOV_RELS } from './org-governance';
import { FIN_CORE_DESCRIPTION, FIN_DIAGRAMS, FIN_OBJECTS, FIN_RELS } from './org-finance';
import { STRAT_DIAGRAMS, STRAT_OBJECTS, STRAT_RELS } from './org-strategy';
import { SAMPLE_DECISIONS } from './org-decisions';
import { DEMO_PASSWORD, LEGACY_POSITION_ACCOUNTS, ORG_PEOPLE } from './org-people';
import { DecisionsService } from '../decisions/decisions.service';
import { AuthCtx } from '../common/auth-context';
import { currentFiscalYear, splitAmount } from '../departments/fiscal';

export interface SeedUser {
  username: string;
  name: string;
  role: Role;
  password: string;
  /** Key of the unit this person manages (optional column manages). */
  manages?: string;
}

/** Read the users spreadsheet. Usernames, names and passwords are taken exactly as written in the file. */
export async function readUsersFile(file: string): Promise<SeedUser[]> {
  const ExcelJS = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const ws = wb.worksheets[0];
  const header = new Map<string, number>();
  ws.getRow(1).eachCell((cell, col) => header.set(String(cell.value ?? '').trim().toLowerCase(), col));
  for (const need of ['username', 'name', 'role', 'password']) if (!header.has(need)) throw new Error(`Users file: missing column "${need}"`);
  const text = (row: any, col: string): string => {
    const v = row.getCell(header.get(col)!).value as any;
    if (v && typeof v === 'object' && 'richText' in v) return v.richText.map((r: any) => r.text).join('');
    return v === null || v === undefined ? '' : String(v);
  };
  const users: SeedUser[] = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const username = text(row, 'username').trim();
    if (!username) return;
    users.push({
      username,
      name: text(row, 'name').trim(),
      role: parseRole(text(row, 'role')),
      password: text(row, 'password'),
      ...(header.has('manages') && text(row, 'manages').trim() ? { manages: text(row, 'manages').trim() } : {}),
    });
  });
  return users;
}

type Ref = string;
interface Obj {
  ref: Ref;
  type: string;
  en: string;
  ar: string;
  attrs?: Record<string, unknown>;
  description?: string;
}

const O = (ref: Ref, type: string, en: string, ar: string, attrs: Record<string, unknown> = {}, description?: string): Obj => ({ ref, type, en, ar, attrs, description });

const OBJECTS: Obj[] = [
  // motivation
  O('drv_digital', 'driver', 'Digital transformation programme', 'برنامج التحول الرقمي', { owner: 'Strategy office' }),
  O('stk_board', 'stakeholder', 'Executive board', 'المجلس التنفيذي', { owner: 'Strategy office' }),
  O('goal_sat', 'goal', 'Improve beneficiary satisfaction', 'تحسين رضا المستفيدين', { owner: 'Service delivery', target_date: '2027-12-31' }),
  O('goal_digital', 'goal', 'Deliver all services digitally', 'تقديم جميع الخدمات رقمياً', { owner: 'Service delivery', target_date: '2028-06-30' }),
  O('prin_reuse', 'principle', 'Reuse before buy before build', 'إعادة الاستخدام قبل الشراء قبل البناء', { owner: 'Enterprise architecture' }),
  O('req_invoice', 'requirement', 'Invoices issued within 24 hours', 'إصدار الفواتير خلال 24 ساعة', { owner: 'Finance IT', priority: 'high' }),
  O('req_audit', 'requirement', 'Every financial change is auditable', 'قابلية تدقيق كل تغيير مالي', { priority: 'high' }),
  // strategy
  O('cap_billing', 'capability', 'Billing and invoicing', 'الفوترة وإصدار الفواتير', { owner: 'Finance IT', lifecycle: 'active', priority: 'high' }),
  O('cap_payments', 'capability', 'Payment collection', 'تحصيل المدفوعات', { owner: 'Finance IT', lifecycle: 'active', priority: 'high' }),
  O('cap_customer', 'capability', 'Customer management', 'إدارة المستفيدين', { lifecycle: 'active', priority: 'medium' }),
  O('cap_fraud', 'capability', 'Fraud management', 'إدارة الاحتيال', { lifecycle: 'planned', priority: 'medium' }),
  // business
  O('org_finance', 'organization_unit', 'Finance department', 'إدارة المالية', { owner: 'Director of Finance' }),
  O('org_it', 'organization_unit', 'IT operations', 'عمليات تقنية المعلومات', { owner: 'Dawood Al-Dawood' }),
  O('role_billing', 'business_role', 'Billing officer', 'موظف الفوترة', { owner: 'Finance department' }),
  O('bp_issue', 'business_process', 'Issue invoice', 'إصدار الفاتورة', { owner: 'Finance department', lifecycle: 'active', criticality: 'high' }),
  O('bp_collect', 'business_process', 'Collect payment', 'تحصيل الدفعة', { owner: 'Finance department', lifecycle: 'active', criticality: 'high' }),
  O('bp_dispute', 'business_process', 'Handle billing dispute', 'معالجة نزاع الفاتورة', { lifecycle: 'active', criticality: 'medium' }),
  O('bs_invoicing', 'business_service', 'Invoicing service', 'خدمة الفوترة', { owner: 'Service delivery', lifecycle: 'active', criticality: 'high' }),
  O('bs_payment', 'business_service', 'Payment service', 'خدمة السداد', { owner: 'Service delivery', lifecycle: 'active', criticality: 'high' }),
  O('bo_invoice', 'business_object', 'Invoice', 'الفاتورة', { owner: 'Finance department', classification: 'confidential' }),
  O('bo_customer', 'business_object', 'Beneficiary record', 'سجل المستفيد', { owner: 'Service delivery', classification: 'confidential' }),
  // application
  O('app_billing', 'application_component', 'Billing core system', 'نظام الفوترة الأساسي', { owner: 'Finance IT', lifecycle: 'phasing_out', criticality: 'high', annual_cost: 240000, vendor: 'Oracle', version: '12', compliance: 'SOX' }),
  O('app_payhub', 'application_component', 'Payment hub', 'مركز المدفوعات', { owner: 'Finance IT', lifecycle: 'active', criticality: 'high', annual_cost: 180000, vendor: 'In-house', version: '3.1' }),
  O('app_portal', 'application_component', 'Beneficiary portal', 'بوابة المستفيدين', { owner: 'Service delivery', lifecycle: 'active', criticality: 'high', annual_cost: 120000, version: '5.2' }),
  O('app_orders', 'application_component', 'Orders gateway', 'بوابة الطلبات', { owner: 'Finance IT', lifecycle: 'active', criticality: 'medium', annual_cost: 90000 }),
  O('app_fraud', 'application_component', 'Fraud engine', 'محرك كشف الاحتيال', { lifecycle: 'planned', criticality: 'medium' }),
  O('app_registry', 'application_component', 'Document registry', 'سجل المستندات', { lifecycle: 'active', criticality: 'low', annual_cost: 30000 }),
  O('as_invoice', 'application_service', 'Invoice issuing service', 'خدمة إصدار الفواتير', { owner: 'Finance IT', lifecycle: 'active' }),
  O('as_payment', 'application_service', 'Payment processing service', 'خدمة معالجة المدفوعات', { owner: 'Finance IT', lifecycle: 'active' }),
  O('ai_billing', 'application_interface', 'Billing integration interface', 'واجهة تكامل الفوترة', { owner: 'Finance IT', lifecycle: 'active' }),
  O('ai_orders', 'application_interface', 'Orders integration interface', 'واجهة تكامل الطلبات', { owner: 'Finance IT', lifecycle: 'active' }),
  O('do_invoice', 'data_object', 'Invoice data', 'بيانات الفاتورة', { owner: 'Finance IT', classification: 'confidential' }),
  O('do_customer', 'data_object', 'Beneficiary data', 'بيانات المستفيد', { classification: 'confidential' }),
  // technology
  O('node_web', 'node', 'web-billing-01', 'web-billing-01', { owner: 'IT operations', lifecycle: 'active', criticality: 'high', annual_cost: 15000 }),
  O('node_db', 'node', 'db-server-01', 'db-server-01', { owner: 'IT operations', lifecycle: 'active', criticality: 'high', annual_cost: 40000 }),
  O('sw_oracle', 'system_software', 'Oracle Database 12', 'قاعدة بيانات Oracle 12', { owner: 'IT operations', lifecycle: 'phasing_out', vendor: 'Oracle', version: '12', annual_cost: 90000 }),
  O('sw_pg', 'system_software', 'PostgreSQL 16', 'قاعدة بيانات PostgreSQL 16', { owner: 'IT operations', lifecycle: 'active', vendor: 'PostgreSQL', version: '16', annual_cost: 0 }),
  O('sw_kafka', 'system_software', 'Kafka 3.5', 'منصة Kafka 3.5', { owner: 'IT operations', lifecycle: 'active', vendor: 'Apache', version: '3.5' }),
  O('ts_db', 'technology_service', 'Database service', 'خدمة قواعد البيانات', { owner: 'IT operations', lifecycle: 'active' }),
  // implementation
  O('wp_modern', 'work_package', 'Billing modernization', 'تحديث نظام الفوترة', { owner: 'Finance IT', priority: 'high', target_date: '2027-06-30', annual_cost: undefined }),
  O('plat_base', 'plateau', 'Baseline 2026', 'الوضع الراهن 2026', { owner: 'Enterprise architecture', target_date: '2026-12-31' }),
  O('plat_target', 'plateau', 'Target 2027', 'الوضع المستهدف 2027', { owner: 'Enterprise architecture', target_date: '2027-12-31' }),
  O('gap_billing', 'gap', 'Legacy billing gap', 'فجوة نظام الفوترة القديم', { owner: 'Enterprise architecture', priority: 'high' }),
];

const RELS: [string, Ref, Ref][] = [
  ['influence', 'drv_digital', 'goal_digital'],
  ['influence', 'stk_board', 'drv_digital'],
  ['influence', 'goal_digital', 'goal_sat'],
  ['realization', 'req_invoice', 'goal_sat'],
  ['association', 'req_audit', 'wp_modern'],
  ['serving', 'cap_payments', 'cap_billing'],
  ['assignment', 'org_finance', 'role_billing'],
  ['assignment', 'role_billing', 'bp_issue'],
  ['assignment', 'role_billing', 'bp_collect'],
  ['realization', 'bp_issue', 'bs_invoicing'],
  ['realization', 'bp_collect', 'bs_payment'],
  ['access', 'bp_issue', 'bo_invoice'],
  ['access', 'bp_collect', 'bo_invoice'],
  ['access', 'bp_dispute', 'bo_invoice'],
  ['serving', 'as_invoice', 'bp_issue'],
  ['serving', 'as_payment', 'bp_collect'],
  ['realization', 'app_billing', 'as_invoice'],
  ['realization', 'app_payhub', 'as_payment'],
  ['assignment', 'app_billing', 'ai_billing'],
  ['assignment', 'app_orders', 'ai_orders'],
  ['access', 'app_billing', 'do_invoice'],
  ['access', 'app_portal', 'do_customer'],
  ['access', 'app_payhub', 'do_invoice'],
  ['flow', 'app_orders', 'app_billing'],
  ['flow', 'app_billing', 'app_payhub'],
  ['flow', 'app_payhub', 'app_portal'],
  ['aggregation', 'plat_base', 'app_billing'],
  ['aggregation', 'plat_target', 'app_payhub'],
  ['aggregation', 'plat_target', 'app_fraud'],
  ['association', 'gap_billing', 'plat_base'],
  ['association', 'gap_billing', 'plat_target'],
  ['serving', 'ts_db', 'app_billing'],
  ['serving', 'ts_db', 'app_payhub'],
  ['serving', 'sw_oracle', 'app_billing'],
  ['serving', 'sw_pg', 'app_payhub'],
  ['serving', 'sw_kafka', 'app_payhub'],
  ['realization', 'node_db', 'ts_db'],
  ['realization', 'do_invoice', 'bo_invoice'],
];

const DIAGRAMS: { name: string; description: string; viewpoint: string; refs: Ref[] }[] = [
  {
    name: 'Billing landscape',
    description: 'Applications, interfaces and technology that support billing.',
    viewpoint: 'application_cooperation',
    refs: ['ai_orders', 'ai_billing', 'app_orders', 'app_billing', 'app_payhub', 'app_portal', 'sw_oracle', 'sw_pg', 'sw_kafka'],
  },
  {
    name: 'Invoice to technology',
    description: 'From the invoicing service down to the infrastructure.',
    viewpoint: 'service_realization',
    refs: ['bs_invoicing', 'bp_issue', 'as_invoice', 'app_billing', 'ts_db', 'node_db', 'bo_invoice'],
  },
];

const EA_STAFF_USERS = new Set(EA_STAFF.map((x) => x.user));

const DEMO_CHANGE_SETS = ['Add fraud engine to the billing landscape', 'Retire the legacy document registry interface', 'Update Beneficiary portal ownership and cost'];
const DEMO_TASKS = ['Confirm the owner of the Fraud engine', 'Review hosting of web-billing-01'];
const DEMO_QUESTIONNAIRE = 'Application ownership check';

@Injectable()
export class SeedService {
  private readonly log = new Logger('Seed');

  constructor(
    private readonly db: DbService,
    private readonly mm: MetamodelService,
    private readonly gov: GovernanceService,
    private readonly ops: RepositoryOps,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly decisions: DecisionsService,
    private readonly crypto: CryptoService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  /** Make sure the organization and the users of the users file exist. Safe to run on every start. */
  async run(): Promise<void> {
    let users: SeedUser[] = [];
    if (process.env.BUNYAN_USERS_B64) {
      // hosting without file mounts: the users file arrives base64-encoded in a secret variable
      const tmp = path.join(os.tmpdir(), `bunyan-users-${process.pid}.xlsx`);
      fs.writeFileSync(tmp, Buffer.from(process.env.BUNYAN_USERS_B64, 'base64'), { mode: 0o600 });
      try {
        users = await readUsersFile(tmp);
      } finally {
        fs.rmSync(tmp, { force: true });
      }
    } else if (fs.existsSync(this.cfg.usersFile)) users = await readUsersFile(this.cfg.usersFile);
    else this.log.warn(`Users file not found: ${this.cfg.usersFile}. No users were added.`);

    if (process.env.BUNYAN_ORG_STRUCTURE !== 'off') {
      // the people of the structure come with the code; the users file wins for anyone it already names
      const have = new Set(users.map((x) => x.username.toLowerCase()));
      const managed = new Set(users.filter((x) => x.manages).map((x) => x.manages as string));
      users = users.filter((x) => !LEGACY_POSITION_ACCOUNTS.includes(x.username.toLowerCase()));
      for (const p of ORG_PEOPLE) {
        if (have.has(p.username.toLowerCase()) || (p.manages && managed.has(p.manages))) continue;
        users.push({ username: p.username, name: p.name, role: p.role, password: DEMO_PASSWORD, ...(p.manages ? { manages: p.manages } : {}) });
      }
    }
    if (process.env.BUNYAN_ORG_STRUCTURE !== 'off') await this.retireOrgAccounts(new Set(users.filter((x) => x.manages).map((x) => x.manages as string)));
    let orgId: string | null = null;
    let created = false;
    await this.db.owner(async (q) => {
      const org = (await q.query('select id from orgs where slug = $1', [this.cfg.defaultOrgSlug])).rows[0];
      if (org) {
        orgId = org.id;
        // standard types added to the metamodel after this organization was created reach it here (safe to repeat)
        await this.mm.installStandard(q, orgId!);
      } else {
        orgId = (await q.query("insert into orgs(slug, name_en, name_ar) values ($1, 'TARIQ', 'TARIQ') returning id", [this.cfg.defaultOrgSlug])).rows[0].id;
        created = true;
        await this.mm.installStandard(q, orgId!);
        await this.gov.installWorkflows(q, orgId!);
        await q.query(
          `insert into governance_policy(org_id, governed_types, approver_roles, allow_self_approval, workflow_key) values ($1,$2::jsonb,'["administrator","architect"]'::jsonb,false,'standard_change')`,
          [orgId, json(DEFAULT_GOVERNED_TYPES)],
        );
      }
      // add users that are in the file but not in the database; existing accounts keep their current password
      for (const u of users) {
        const fp = this.crypto.sha256(this.crypto.sign(`seed-password:${u.username.toLowerCase()}:${u.password}`));
        const existing = (await q.query('select id, last_login_at, seed_fp, name, role from users where lower(username) = lower($1)', [u.username])).rows[0];
        if (existing) {
          // an account nobody has signed in to follows the users file when the file changed (password, name, role); one in use keeps its own
          // the display name always follows the file; the password and the role only for an account nobody has signed in to
          if (existing.last_login_at && existing.name !== u.name) await q.query('update users set name = $2 where id = $1', [existing.id, u.name]);
          if (!existing.last_login_at && (existing.seed_fp !== fp || existing.name !== u.name || existing.role !== u.role)) {
            await q.query('update users set password_hash = $2, name = $3, role = $4, seed_fp = $5 where id = $1', [existing.id, await bcrypt.hash(u.password, BCRYPT_COST), u.name, u.role, fp]);
            this.log.log(`user updated from the file: ${u.username}`);
          }
          continue;
        }
        const hash = await bcrypt.hash(u.password, BCRYPT_COST);
        await q.query('insert into users(org_id, username, name, role, password_hash, seed_fp) values ($1,$2,$3,$4,$5,$6)', [orgId, u.username, u.name, u.role, hash, fp]);
        this.log.log(`user added: ${u.username} (${u.role})`);
      }
    });
    const orgMode = process.env.BUNYAN_ORG_STRUCTURE !== 'off';
    // with the organization structure loaded, the invented billing scenario is not created; databases that have it are cleaned
    if (created && this.cfg.seedDemoData && users.length && !orgMode) await this.demoData(orgId!);
    if (this.cfg.seedDemoData && orgId && users.length) await this.demoDepartments(orgId);
    if (orgId && orgMode) {
      await this.loadOrgStructure(orgId);
      await this.applyRenames(orgId);
      await this.assignManagers(orgId, users);
      await this.assignAdvisors(orgId);
      await this.assignOfficeMembers(orgId);
      await this.loadItProjects(orgId);
      await this.cleanDemoRepository(orgId);
      await this.unifyBanner(orgId);
      await this.loadSample(orgId, 'Banner', RAYAT_OBJECTS, RAYAT_RELS, RAYAT_DIAGRAMS, 'Rayat (Banner) example', []);
      await this.loadSample(orgId, 'Identity and access management', GOV_OBJECTS, GOV_RELS, GOV_DIAGRAMS, 'Cybersecurity and data management example', RAYAT_OBJECTS);
      await this.addRayatLinks(orgId);
      await this.addFinanceSystem(orgId);
      await this.addStrategyContent(orgId);
      await this.recordHiddenPages(orgId);
      await this.loadDecisionsSample(orgId);
    }
  }

  /** Example department hierarchy for the departments module. Only added when the organization has no departments yet. */
  private async demoDepartments(orgId: string): Promise<void> {
    await this.db.owner(async (q) => {
      if (Number((await q.query('select count(*)::int as n from departments where org_id = $1', [orgId])).rows[0].n) > 0) return;
      const manager = (await q.query("select id from users where org_id = $1 and role = 'contributor' and status = 'active' order by created_at limit 1", [orgId])).rows[0];
      const advisor = (await q.query("select id from users where org_id = $1 and role = 'architect' and status = 'active' order by created_at limit 1", [orgId])).rows[0];
      const root = (await q.query(`insert into departments(org_id, name_ar, name_en, budget) values ($1, 'الإدارة العامة لتقنية المعلومات', 'General Department of Information Technology', 2000000) returning id`, [orgId])).rows[0];
      const add = (nameAr: string, nameEn: string, budget: number, scope: string, directions: string, characteristics: string) =>
        q.query(
          `insert into departments(org_id, parent_id, name_ar, name_en, manager_id, advisor_id, budget, scope_text, directions_text, characteristics_text, profile_source, profile_updated_at)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'manual',now())`,
          [orgId, root.id, nameAr, nameEn, manager?.id ?? null, advisor?.id ?? null, budget, scope, directions, characteristics],
        );
      await add(
        'إدارة التطبيقات',
        'Applications Department',
        500000,
        'تطوير وتشغيل التطبيقات والخدمات الرقمية للجهة، وتحسين تجربة المستفيدين.',
        'التحول إلى الخدمات الرقمية، وتوحيد التطبيقات المتشابهة، وتحسين تجربة المستخدم.',
        'مشاريع البرمجيات والتطبيقات فقط. لا تشمل مشاريع الأجهزة والشبكات أو الأعمال الإنشائية.',
      );
      await add(
        'إدارة البنية التحتية',
        'Infrastructure Department',
        300000,
        'إدارة الخوادم والشبكات ومراكز البيانات والحوسبة السحابية.',
        'رفع الاعتمادية والأمان، والتوسع في الحوسبة السحابية.',
        'مشاريع الأجهزة والشبكات والاستضافة فقط. لا تشمل تطوير التطبيقات.',
      );
      this.log.log('demo departments added');
    });
  }

  /**
   * Position accounts ("مدير ...", or named after the unit) that nobody ever signed in to are retired once their unit has a named person
   * or has left the structure: the user name gets a ".retired." tail (so the name is free again) and the account is switched off.
   * An account whose unit still has no named person stays. Safe to repeat: it also switches off retired accounts left active before.
   */
  private async retireOrgAccounts(covered: Set<string> = new Set()): Promise<void> {
    // the positional account of a unit stays until a person is named for it in the users file (column manages)
    const keep = new Set(ORG_STRUCTURE.filter((u) => !covered.has(u.key)).map((u) => u.user?.toLowerCase()).filter(Boolean) as string[]);
    await this.db.owner(async (q) => {
      const rows = (
        await q.query(
          `select u.id, u.username from users u
           where u.last_login_at is null and u.status = 'active' and u.role in ('contributor','department_manager')
             and u.username not like '%.retired.%'
             and (u.name like 'مدير %' or u.name in (select name_ar from departments where org_key like 'tvtc-%'))`,
        )
      ).rows;
      for (const r of rows) {
        if (keep.has(String(r.username).toLowerCase())) continue;
        await q.query(`update users set status = 'disabled', username = username || '.retired.' || left(id::text, 6) where id = $1`, [r.id]);
        await q.query('update sessions set revoked_at = now() where user_id = $1 and revoked_at is null', [r.id]);
        this.log.log(`account retired: ${r.username}`);
      }
      // accounts retired by an earlier version were left switched on: they can no longer be used to sign in
      const left = await q.query(`update users set status = 'disabled' where username like '%.retired.%' and status = 'active' and last_login_at is null returning id`);
      for (const r of left.rows) await q.query('update sessions set revoked_at = now() where user_id = $1 and revoked_at is null', [r.id]);
      if (left.rows.length) this.log.log(`retired accounts switched off: ${left.rows.length}`);
    });
  }

  /**
   * Loads the organization structure (deputies, general departments, offices and centers) as the department hierarchy
   * and as organization units in the repository. Safe to run on every start: units are matched by their key, a demo
   * department with the same name is adopted instead of duplicated, and units that left the structure are removed.
   */
  private async loadOrgStructure(orgId: string): Promise<void> {
    const legacy: Record<string, string[]> = { 'tvtc-415': ['إدارة التطبيقات'] };
    await this.db.tx({ orgId }, async (q) => {
      const rows = (await q.query('select id, name_ar, org_key, org_object_id, scope_text from departments where org_id = $1', [orgId])).rows;
      const byKey = new Map<string, any>(rows.filter((r) => r.org_key).map((r) => [r.org_key, r]));
      const byName = new Map<string, any>(rows.filter((r) => !r.org_key).map((r) => [r.name_ar, r]));
      const id = new Map<string, string>();
      const adopted = new Set<string>();
      let order = 0;
      for (const u of ORG_STRUCTURE) {
        order += 1;
        const row = byKey.get(u.key) ?? byName.get(u.ar) ?? (legacy[u.key] ?? []).map((n) => byName.get(n)).find(Boolean);
        if (row) {
          await q.query('update departments set org_key = $2, unit_kind = $3, name_ar = $4, name_en = $5, sort_order = $6 where id = $1', [row.id, u.key, u.kind, u.ar, u.en, order]);
          id.set(u.key, row.id);
          if (!row.org_key) adopted.add(u.key);
        } else {
          const ins = await q.query('insert into departments(org_id, name_ar, name_en, org_key, unit_kind, sort_order) values ($1,$2,$3,$4,$5,$6) returning id', [orgId, u.ar, u.en, u.key, u.kind, order]);
          id.set(u.key, ins.rows[0].id);
          adopted.add(u.key);
        }
      }
      for (const u of ORG_STRUCTURE) await q.query('update departments set parent_id = $2 where id = $1', [id.get(u.key), u.parent ? id.get(u.parent) : null]);

      // the account of each unit is its manager (the general manager); a manager chosen later in the interface is kept
      const profiles = { ...ORG_PROFILES, ...NEW_UNIT_PROFILES };
      for (const u of ORG_STRUCTURE) {
        if (u.user && u.mgr) {
        await q.query(
          `update users set name = $2, role = 'department_manager' where org_id = $3 and lower(username) = lower($1) and last_login_at is null and role in ('contributor','department_manager') and (name <> $2 or role <> 'department_manager')`,
          [u.user, u.mgr, orgId],
        );
        await q.query(
          `update departments d set manager_id = (select id from users where org_id = $3 and lower(username) = lower($2))
           where d.id = $1 and (d.manager_id is null or $4::boolean or exists (select 1 from users m where m.id = d.manager_id and (m.status = 'disabled' or ($5::boolean and m.role = 'contributor'))))
             and exists (select 1 from users where org_id = $3 and lower(username) = lower($2))`,
          [id.get(u.key), u.user, orgId, adopted.has(u.key), u.key === 'tvtc-58'],
        );
        }
        const p = profiles[u.key];
        const old = byKey.get(u.key) ?? byName.get(u.ar);
        if (p && !old?.scope_text) {
          await q.query(`update departments set scope_text = $2, directions_text = $3, characteristics_text = $4, profile_source = 'manual', profile_updated_at = now() where id = $1 and scope_text = ''`, [id.get(u.key), p.scope, p.directions, p.characteristics]);
        }
      }
      const rootProfile = profiles['tvtc-root'];
      if (rootProfile) await q.query(`update departments set scope_text = $2, directions_text = $3, characteristics_text = $4, profile_source = 'manual', profile_updated_at = now() where id = $1 and scope_text = ''`, [id.get('tvtc-root'), rootProfile.scope, rootProfile.directions, rootProfile.characteristics]);

      // the narrative description of each unit (filled only where empty, so what a unit wrote itself stays)
      const descriptions: Record<string, string> = { ...NEW_UNIT_DESCRIPTIONS };
      for (const [key, text] of Object.entries(ORG_DESCRIPTIONS)) descriptions[key] = [text, ORG_DESCRIPTION_EXTRA[key]].filter(Boolean).join(' ');
      for (const [key, full] of Object.entries(descriptions)) {
        await q.query("update departments set description = $2 where org_key = $1 and description = ''", [key, full]);
      }

      const admin = (await q.query("select id, username from users where org_id = $1 and role = 'administrator' and status = 'active' order by created_at limit 1", [orgId])).rows[0];
      if (!admin) return;
      const catalog = await this.mm.loadCatalog(q);
      const make = async (op: Operation) => this.ops.apply(q, { actor: { orgId, userId: admin.id, name: admin.username } }, await this.ops.validate(q, op, catalog));

      // units that are not in the structure any more (sections removed from the first version) go, with their repository element
      const known = ORG_STRUCTURE.map((u) => u.key);
      const demoSections = ['إدارة التطبيقات', 'إدارة البنية التحتية', 'إدارة الخدمات الرقمية'];
      // a demonstration section whose name is now a unit of the structure was adopted above and stays
      const adoptedIds = new Set(id.values());
      const gone = rows.filter((r) => !adoptedIds.has(r.id) && ((r.org_key && String(r.org_key).startsWith('tvtc-') && !known.includes(r.org_key)) || (!r.org_key && demoSections.includes(r.name_ar))));
      let removed = 0;
      for (const g of gone) {
        const used = Number((await q.query('select count(*)::int as n from project_requests where department_id = $1', [g.id])).rows[0].n);
        // a unit of the structure that is gone keeps its requests; a demonstration section keeps them only when one was approved (money was allotted)
        const demo = !g.org_key || g.org_key === 'tvtc-415'; // tvtc-415: the first version's alias for a demonstration section
        if (used && !demo) continue;
        if (used && Number((await q.query("select count(*)::int as n from project_requests where department_id = $1 and status = 'approved'", [g.id])).rows[0].n)) continue;
        try {
          await q.query('savepoint sect');
          if (used) await q.query('delete from project_requests where department_id = $1', [g.id]);
          await q.query('update departments set parent_id = null where id = $1', [g.id]);
          await q.query('update licenses set department_id = null where department_id = $1', [g.id]);
          await q.query('delete from department_delegates where department_id = $1', [g.id]);
          await q.query('update departments set parent_id = null where parent_id = $1', [g.id]);
          await q.query('delete from departments where id = $1', [g.id]);
          await q.query('release savepoint sect');
        } catch {
          await q.query('rollback to savepoint sect');
          continue;
        }
        if (g.org_object_id) await make({ op: 'delete_object', targetId: g.org_object_id } as Operation);
        removed += 1;
      }

      // repository: one organization unit per department, composed under its parent unit
      const objectOf = new Map<string, string>(rows.filter((r) => r.org_key && r.org_object_id).map((r) => [r.org_key, r.org_object_id]));
      const nameOf = new Map(ORG_STRUCTURE.map((u) => [u.key, u.ar]));
      for (const u of ORG_STRUCTURE) {
        if (objectOf.has(u.key)) continue;
        const parentName = u.parent ? nameOf.get(u.parent) : null;
        const o = await make({ op: 'create_object', payload: { typeKey: 'organization_unit', name: u.en, nameAr: u.ar, description: parentName ? `وحدة تنظيمية تتبع: ${parentName}.` : 'الوحدة التنظيمية الأعلى في الهيكل.', attributes: { owner: parentName ?? u.ar } } });
        objectOf.set(u.key, o.id);
        await q.query('update departments set org_object_id = $2 where id = $1', [id.get(u.key), o.id]);
        if (u.parent && objectOf.get(u.parent)) await make({ op: 'create_relationship', payload: { relation: 'composition', sourceId: objectOf.get(u.parent)!, targetId: o.id } });
      }
      // each unit is composed under its parent unit only (a unit that moved loses its link to the old parent)
      const unitObjects = new Set(objectOf.values());
      for (const u of ORG_STRUCTURE) {
        const target = objectOf.get(u.key);
        const source = u.parent ? objectOf.get(u.parent) : undefined;
        if (!target || !source) continue;
        const stale = (await q.query("select id, source_id from relationships where relation = 'composition' and target_id = $1", [target])).rows.filter((r: any) => r.source_id !== source && unitObjects.has(r.source_id));
        for (const r of stale) await q.query('delete from relationships where id = $1', [r.id]);
        if (!(await q.query("select 1 from relationships where relation = 'composition' and source_id = $1 and target_id = $2", [source, target])).rows.length) {
          await make({ op: 'create_relationship', payload: { relation: 'composition', sourceId: source, targetId: target } });
        }
      }
      this.log.log(`organization structure loaded: ${ORG_STRUCTURE.length} units${removed ? `, ${removed} removed` : ''}`);
    });
  }

  /**
   * A unit that was renamed keeps one name everywhere: the department row is renamed by the structure; here the repository
   * element of every unit takes the name of its department, and the text that names the unit (profiles, descriptions, owners
   * of elements) is brought along. Safe to repeat.
   */
  private async applyRenames(orgId: string): Promise<void> {
    const RENAMES = [{ from: 'مركز التدرب الإلكتروني', to: 'الإدارة العامة للتدرب الإلكتروني', key: 'tvtc-23', oldDefinition: 'المركز المسؤول عن التدريب الإلكتروني', newDefinition: 'الإدارة العامة المسؤولة عن التدريب الإلكتروني' }];
    await this.db.tx({ orgId }, async (q) => {
      await q.query('update objects o set name = d.name_en, name_ar = d.name_ar, updated_at = now() from departments d where d.org_object_id = o.id and (o.name <> d.name_en or o.name_ar is distinct from d.name_ar)');
      // the owner of a unit element is its parent unit, and its description says so: follow a unit that moved
      await q.query(`update objects o set attributes = jsonb_set(o.attributes, '{owner}', to_jsonb(p.name_ar::text)), updated_at = now()
                     from departments d join departments p on p.id = d.parent_id
                     where d.org_object_id = o.id and (o.attributes->>'owner') is distinct from p.name_ar`);
      await q.query(`update objects o set description = 'وحدة تنظيمية تتبع: ' || p.name_ar || '.'
                     from departments d join departments p on p.id = d.parent_id
                     where d.org_object_id = o.id and o.description like 'وحدة تنظيمية تتبع:%' and o.description <> 'وحدة تنظيمية تتبع: ' || p.name_ar || '.'`);
      for (const r of RENAMES) {
        const like = `%${r.from}%`;
        for (const col of ['scope_text', 'directions_text', 'characteristics_text', 'description']) {
          await q.query(`update departments set ${col} = replace(${col}, $1, $2) where ${col} like $3`, [r.from, r.to, like]);
        }
        // the unit's own texts were written for a "centre": give it the new wording
        const full = [ORG_DESCRIPTIONS[r.key], ORG_DESCRIPTION_EXTRA[r.key]].filter(Boolean).join(' ');
        if (full) await q.query("update departments set description = $2 where org_key = $1 and description like 'الإدارة العامة للتدرب الإلكتروني يقدم%'", [r.key, full]);
        await q.query('update departments set scope_text = replace(scope_text, $2, $3) where org_key = $1', [r.key, r.oldDefinition, r.newDefinition]);
        await q.query("update objects set attributes = jsonb_set(attributes, '{owner}', to_jsonb($2::text)) where attributes->>'owner' = $1", [r.from, r.to]);
        await q.query('update objects set description = replace(description, $1, $2) where description like $3', [r.from, r.to, like]);
      }
    });
  }

  /** The users file names the manager of a unit (column manages): that person manages the unit, whoever did before. */
  private async assignManagers(orgId: string, users: SeedUser[]): Promise<void> {
    const named = users.filter((u) => u.manages);
    if (!named.length) return;
    await this.db.tx({ orgId }, async (q) => {
      let n = 0;
      for (const u of named) {
        const r = await q.query(
          `update departments d set manager_id = (select id from users where org_id = $3 and lower(username) = lower($1))
           where d.org_id = $3 and d.org_key = $2 and exists (select 1 from users where org_id = $3 and lower(username) = lower($1))
             and d.manager_id is distinct from (select id from users where org_id = $3 and lower(username) = lower($1))`,
          [u.username, u.manages, orgId],
        );
        n += r.rowCount ?? 0;
      }
      if (n) this.log.log(`managers set from the users file: ${n}`);
    });
  }

  /**
   * Put the named people in the Enterprise Architecture Office: their role becomes Enterprise Architect and they become delegates of the
   * office, so it is in their list and they can act for it. Done once for each person (the audit log holds the mark), so a later
   * change by an administrator stays.
   */
  private async assignOfficeMembers(orgId: string): Promise<void> {
    await this.db.owner(async (q) => {
      const office = (await q.query('select id from departments where org_id = $1 and org_key = $2', [orgId, EA_OFFICE_KEY])).rows[0];
      if (!office) return;
      for (const m of EA_OFFICE_MEMBERS) {
        const u = (await q.query("select id, role, name from users where org_id = $1 and lower(username) = lower($2) and status = 'active'", [orgId, m.user])).rows[0];
        if (!u) continue;
        const done = (await q.query("select 1 from audit_log where org_id = $1 and action = 'seed.ea_office_member' and entity_id = $2 limit 1", [orgId, m.user])).rows.length;
        if (done) continue;
        if (u.role !== 'architect') await q.query("update users set role = 'architect' where id = $1", [u.id]);
        await q.query('insert into department_delegates(org_id, department_id, user_id) values ($1,$2,$3) on conflict (department_id, user_id) do nothing', [orgId, office.id, u.id]);
        await this.audit.log(q, { orgId, name: 'system' } as any, { action: 'seed.ea_office_member', entityType: 'user', entityId: m.user, details: { from: u.role, to: 'architect', office: EA_OFFICE_KEY } });
        this.log.log(`office member set: ${m.user} (${u.role} -> architect)`);
      }
    });
  }

  /** Give every unit without advisors a primary and a backup advisor from the Enterprise Architecture Office staff. */
  private async assignAdvisors(orgId: string): Promise<void> {
    await this.db.tx({ orgId }, async (q) => {
      const staff = new Map<string, string>((await q.query("select id, lower(username) as u from users where org_id = $1 and status = 'active' and role = 'architect'", [orgId])).rows.map((r: any) => [r.u, r.id]));
      const units = ORG_STRUCTURE.filter((u) => u.parent).map((u) => u.key);
      const plan = distributeAdvisors(units, [...staff.keys()].filter((k) => EA_STAFF_USERS.has(k)).sort());
      if (!plan.size || ![...plan.values()].length) return;
      let n = 0;
      for (const [key, who] of plan) {
        const p = staff.get(who.primary);
        const b = staff.get(who.backup);
        if (!p || !b || p === b) continue;
        const r = await q.query('update departments set advisor_id = coalesce(advisor_id, $2), secondary_advisor_id = coalesce(secondary_advisor_id, $3) where org_key = $1 and (advisor_id is null or secondary_advisor_id is null)', [key, p, b]);
        n += r.rowCount ?? 0;
      }
      if (n) this.log.log(`advisors assigned to ${n} units`);
    });
  }

  /** The projects of the General Department of Information Technology, approved in its plan, over this and the next two years. */
  private async loadItProjects(orgId: string): Promise<void> {
    await this.db.tx({ orgId }, async (q) => {
      const d = (await q.query("select id, manager_id, budget from departments where org_id = $1 and org_key = 'tvtc-58'", [orgId])).rows[0];
      if (!d) return;
      if (Number((await q.query('select count(*)::int as n from project_requests where department_id = $1 and title = $2', [d.id, IT_PROJECTS[0].title])).rows[0].n)) return;
      const requester = d.manager_id ?? (await q.query("select id from users where org_id = $1 and role = 'administrator' and status = 'active' order by created_at limit 1", [orgId])).rows[0]?.id;
      if (!requester) return;
      if (Number(d.budget) < IT_ANNUAL_BUDGET) await q.query('update departments set budget = $2 where id = $1', [d.id, IT_ANNUAL_BUDGET]);
      const fy = currentFiscalYear();
      for (const p of IT_PROJECTS) {
        const start = fy + (p.priority - 1);
        const description = `${p.why}\nبند الميزانية: ${p.item ?? 'غير محدد'}.\nالأولوية: ${p.priority === 1 ? 'الأولى' : 'الثانية'}، وتبدأ في السنة المالية ${start}.`;
        const r = (
          await q.query(
            `insert into project_requests(org_id, department_id, requester_id, title, description, amount, status, decided_by, reason_code, reason_text, years, start_year)
             values ($1,$2,$3,$4,$5,$6,'approved',null,'imported','مشروع في خطة الإدارة المعتمدة.',$7,$8) returning id`,
            [orgId, d.id, requester, p.title, description, p.amount, p.years, start],
          )
        ).rows[0];
        for (const [i, amount] of splitAmount(p.amount, p.years).entries()) {
          await q.query('insert into request_allocations(org_id, request_id, fiscal_year, amount) values ($1,$2,$3,$4)', [orgId, r.id, start + i, amount]);
        }
        await q.query("insert into request_events(org_id, request_id, kind, actor_id, actor_name) values ($1,$2,'submitted',$3,null)", [orgId, r.id, requester]);
      }
      this.log.log(`IT department projects loaded: ${IT_PROJECTS.length}`);
    });
  }

  /**
   * Remove the invented billing scenario of the first demonstration (objects, links, diagrams, change sets, tasks and the
   * questionnaire). Elements are matched by type and both names, so anything a user created is left alone.
   */
  private async cleanDemoRepository(orgId: string): Promise<void> {
    await this.db.tx({ orgId }, async (q) => {
      const admin = (await q.query("select id, username from users where org_id = $1 and role = 'administrator' and status = 'active' order by created_at limit 1", [orgId])).rows[0];
      if (!admin) return;
      const catalog = await this.mm.loadCatalog(q);
      const make = async (op: Operation) => this.ops.apply(q, { actor: { orgId, userId: admin.id, name: admin.username } }, await this.ops.validate(q, op, catalog));
      let objects = 0;
      for (const d of OBJECTS) {
        const rows = (await q.query('select id from objects where type_key = $1 and name = $2 and name_ar = $3', [d.type, d.en, d.ar])).rows;
        for (const r of rows) {
          await make({ op: 'delete_object', targetId: r.id } as Operation);
          objects += 1;
        }
      }
      // sample elements dropped from the examples because the metamodel has no link for them
      for (const [type, en] of [['capability', 'Cybersecurity operations'], ['capability', 'Data governance']]) {
        const rows = (await q.query("select id from objects where type_key = $1 and name = $2 and description like '%استنتاج%'", [type, en])).rows;
        for (const r of rows) await make({ op: 'delete_object', targetId: r.id } as Operation);
      }
      const diagrams = (await q.query('delete from diagrams where org_id = $1 and name = any($2::text[]) returning id', [orgId, DIAGRAMS.map((d) => d.name)])).rowCount ?? 0;
      const sets = (await q.query('delete from change_sets where org_id = $1 and title = any($2::text[]) returning id', [orgId, DEMO_CHANGE_SETS])).rowCount ?? 0;
      await q.query('delete from questionnaires where org_id = $1 and title = $2', [orgId, DEMO_QUESTIONNAIRE]);
      await q.query('delete from tasks where org_id = $1 and (title = any($2::text[]) or title = $3)', [orgId, DEMO_TASKS, DEMO_QUESTIONNAIRE]);
      if (objects || diagrams || sets) this.log.log(`demo repository content removed: ${objects} elements, ${diagrams} diagrams, ${sets} change sets`);
    });
  }

  /**
   * Rayat and Banner are one system (Banner is its technical name, Rayat its name in the corporation). The first version of the
   * example held them as two elements: keep the Rayat element under the name Banner / رايات, move the links of the second
   * element to it (dropping the ones that would become duplicates or loops), and delete the second element.
   */
  private async unifyBanner(orgId: string): Promise<void> {
    await this.db.tx({ orgId }, async (q) => {
      const rayat = (await q.query("select id, name from objects where type_key = 'application_component' and name in ('Rayat', 'Banner') order by name desc limit 1")).rows[0];
      if (!rayat) return;
      const banner = (await q.query("select id, attributes from objects where type_key = 'application_component' and name = 'Ellucian Banner' limit 1")).rows[0];
      const admin = (await q.query("select id, username from users where org_id = $1 and role = 'administrator' and status = 'active' order by created_at limit 1", [orgId])).rows[0];
      if (!admin) return;
      const catalog = await this.mm.loadCatalog(q);
      const make = async (op: Operation) => this.ops.apply(q, { actor: { orgId, userId: admin.id, name: admin.username } }, await this.ops.validate(q, op, catalog));
      let moved = 0;
      let dropped = 0;
      const needsMerge = rayat.name === 'Rayat' || Boolean(banner);
      if (banner) {
        const rels = (await q.query('select id, source_id, target_id from relationships where source_id = $1 or target_id = $1', [banner.id])).rows;
        for (const r of rels) {
          const s = r.source_id === banner.id ? rayat.id : r.source_id;
          const t = r.target_id === banner.id ? rayat.id : r.target_id;
          if (s === t) {
            await q.query('delete from relationships where id = $1', [r.id]);
            dropped += 1;
            continue;
          }
          try {
            await q.query('savepoint mv');
            await q.query('update relationships set source_id = $2, target_id = $3 where id = $1', [r.id, s, t]);
            await q.query('release savepoint mv');
            moved += 1;
          } catch {
            await q.query('rollback to savepoint mv');
            await q.query('delete from relationships where id = $1', [r.id]);
            dropped += 1;
          }
        }
        await make({ op: 'delete_object', targetId: banner.id } as Operation);
      }
      const merged = RAYAT_OBJECTS.find((x) => x.ref === 'rayat')!;
      if (needsMerge) await make({ op: 'update_object', targetId: rayat.id, payload: { name: merged.en, nameAr: merged.ar, description: merged.description, attributes: { vendor: 'Ellucian', version: 'Banner 9' } } });
      await q.query("update objects set name = 'Central Rayat database', name_ar = 'قاعدة بيانات رايات المركزية' where name = 'Central Banner database'");
      await q.query("update objects set description = 'يقدمها رايات (بانر).' where description = 'يقدمها بانر.'");
      await q.query("update objects set description = 'تخدم رايات.' where description = 'تخدم بانر ورايات.'");
      await q.query("update objects set description = 'خدمة ذاتية أو عبر شاشات النظام.' where description = 'خدمة ذاتية أو عبر شاشات بانر.'");
      // diagrams: point the old element's node and links at the unified one, and drop nodes and links of elements that no longer exist
      const alive = new Set<string>((await q.query('select id from objects')).rows.map((r: any) => r.id));
      const diagrams = (await q.query('select id, content from diagrams where org_id = $1', [orgId])).rows;
      for (const d of diagrams) {
        const c = typeof d.content === 'string' ? JSON.parse(d.content) : d.content;
        const swap = (id: string) => (banner && id === banner.id ? rayat.id : id);
        const seen = new Set<string>();
        const nodes = (c.nodes ?? []).map((n: any) => ({ ...n, objectId: swap(n.objectId) })).filter((n: any) => alive.has(n.objectId) && !seen.has(n.objectId) && seen.add(n.objectId));
        const keys = new Set<string>();
        const edges = (c.edges ?? [])
          .map((e: any) => ({ ...e, sourceId: swap(e.sourceId), targetId: swap(e.targetId) }))
          .filter((e: any) => e.sourceId !== e.targetId && seen.has(e.sourceId) && seen.has(e.targetId) && !keys.has(`${e.relation}|${e.sourceId}|${e.targetId}`) && keys.add(`${e.relation}|${e.sourceId}|${e.targetId}`));
        if (nodes.length !== (c.nodes ?? []).length || edges.length !== (c.edges ?? []).length || JSON.stringify(c).includes(banner?.id ?? '\u0000')) {
          await q.query('update diagrams set content = $2::jsonb where id = $1', [d.id, json({ ...c, nodes, edges })]);
        }
      }
      if (needsMerge) this.log.log(`Rayat and Banner unified into one element: ${moved} links moved${dropped ? `, ${dropped} duplicates dropped` : ''}`);
    });
  }

  /** Sample architecture decisions about the Rayat example, taken through the real lifecycle so that each stage can be shown. */
  private async loadDecisionsSample(orgId: string): Promise<void> {
    const have = await this.db.tx({ orgId }, async (q) => Number((await q.query('select count(*)::int as n from decisions')).rows[0].n));
    if (have) return;
    const people: { id: string; username: string; name: string; role: string }[] = await this.db.owner(async (q) => (await q.query("select id, username, name, role from users where org_id = $1 and status = 'active' order by created_at", [orgId])).rows);
    const admin = people.find((p) => p.role === 'administrator');
    const architects = people.filter((p) => p.role === 'architect');
    const author = people.find((p) => p.role === 'contributor') ?? architects[0] ?? admin;
    if (!admin || !author) return;
    const ctxOf = (u: { id: string; username: string; name: string; role: string }) => ({ orgId, userId: u.id, username: u.username, name: u.name, role: u.role, scope: 'write' }) as AuthCtx;
    const reviewers = [admin, ...architects].filter((p) => p.id !== author.id);
    let made = 0;
    for (const d of SAMPLE_DECISIONS) {
      const elementIds: string[] = await this.db.tx({ orgId }, async (q) => {
        const out: string[] = [];
        for (const n of d.elements) {
          const row = (await q.query('select id from objects where name = $1 limit 1', [n])).rows[0];
          if (row) out.push(row.id);
        }
        return out;
      });
      if (elementIds.length !== d.elements.length) continue; // the example it refers to is not loaded
      try {
        const created = await this.decisions.create(ctxOf(author), { ...d, elementIds });
        if (!d.submit) {
          made += 1;
          continue;
        }
        await this.decisions.act(ctxOf(author), created.id, 'submit', {});
        let status = 'in_review';
        for (let i = 0; i < d.approvals && reviewers[i]; i++) status = (await this.decisions.act(ctxOf(reviewers[i]), created.id, 'approve', { note: 'يتسق مع البنية المستهدفة.' })).status;
        if (status === 'approved' && d.implement) status = (await this.decisions.act(ctxOf(author), created.id, 'implement', { note: d.implement })).status;
        if (status === 'implemented' && d.verify && reviewers[0]) await this.decisions.act(ctxOf(reviewers[0]), created.id, 'verify', { note: d.verify });
        made += 1;
      } catch (e: any) {
        this.log.warn(`sample decision skipped: ${d.title}: ${e?.code ?? e?.message ?? e}`);
      }
    }
    if (made) this.log.log(`sample architecture decisions loaded: ${made}`);
  }

  /** Create a sample diagram (once, by name) from element references; `unit:*` stands for every organization unit. */
  private async createDiagram(q: Q, orgId: string, userId: string, d: { name: string; viewpoint: string; description: string; refs: string[] }, resolve: (ref: string) => string | undefined, units: Map<string, string>): Promise<void> {
    if ((await q.query('select 1 from diagrams where org_id = $1 and name = $2', [orgId, d.name])).rows.length) return;
    const { autoLayout } = await import('@bunyan/metamodel');
    const objectIds = d.refs.flatMap((r) => (r === 'unit:*' ? [...units.values()] : [resolve(r)])).filter(Boolean) as string[];
    const found = (await q.query('select relation, source_id as "sourceId", target_id as "targetId" from relationships where source_id = any($1::uuid[]) and target_id = any($1::uuid[])', [objectIds])).rows;
    const pos = autoLayout(objectIds.map((x) => ({ id: x, width: 190, height: 58 })), found.map((r: any) => ({ source: r.sourceId, target: r.targetId })));
    const content = { nodes: objectIds.map((x) => ({ objectId: x, x: Math.round(pos[x].x), y: Math.round(pos[x].y) })), edges: found };
    const row = (await q.query('insert into diagrams(org_id, name, viewpoint_key, description, content, created_by, updated_by) values ($1,$2,$3,$4,$5::jsonb,$6,$6) returning id', [orgId, d.name, d.viewpoint, d.description, json(content), userId])).rows[0];
    await q.query("insert into diagram_versions(org_id, diagram_id, version, name, content, note, saved_by) values ($1,$2,1,$3,$4::jsonb,'created',$5)", [orgId, row.id, d.name, json(content), userId]);
  }

  /**
   * Second look at the Rayat example: adds the elements and links of RAYAT_EXTRA_* that are missing (business objects, the
   * database chain, services that serve the functions), draws every link that exists between the elements of the sample
   * diagrams, and gives the three roles an owner. Safe to run on every start: nothing that exists is created twice.
   */
  private async addRayatLinks(orgId: string): Promise<void> {
    await this.db.tx({ orgId }, async (q) => {
      if (!(await q.query("select 1 from objects where type_key = 'application_component' and name = 'Banner'")).rows.length) return;
      const units = new Map<string, string>((await q.query('select org_key, org_object_id from departments where org_key is not null and org_object_id is not null')).rows.map((r: any) => [r.org_key, r.org_object_id]));
      const admin = (await q.query("select id, username from users where org_id = $1 and role = 'administrator' and status = 'active' order by created_at limit 1", [orgId])).rows[0];
      if (!admin) return;
      const catalog = await this.mm.loadCatalog(q);
      const make = async (op: Operation) => this.ops.apply(q, { actor: { orgId, userId: admin.id, name: admin.username } }, await this.ops.validate(q, op, catalog));
      const ar = new Map(ORG_STRUCTURE.map((u) => [u.key, u.ar]));
      // the buildings system is a real system (the first version of the example marked it as planned and inferred)
      const fm = RAYAT_OBJECTS.find((x) => x.ref === 'fm')!;
      const rooms = RAYAT_OBJECTS.find((x) => x.ref === 'as_rooms')!;
      await q.query(`update objects set name = $1, name_ar = $2, description = $3, attributes = attributes || '{"lifecycle":"active"}'::jsonb where type_key = 'application_component' and name = 'Facilities and halls system'`, [fm.en, fm.ar, fm.description]);
      await q.query(`update objects set name_ar = $1, description = $2, attributes = attributes || '{"lifecycle":"active"}'::jsonb where type_key = 'application_service' and name = $3 and description like '%استنتاج%'`, [rooms.ar, rooms.description, rooms.en]);
      const ids = new Map<string, string>();
      for (const k of [...RAYAT_OBJECTS, ...RAYAT_EXTRA_OBJECTS, ...GOV_OBJECTS]) {
        const found = (await q.query('select id from objects where type_key = $1 and name = $2 limit 1', [k.type, k.en])).rows[0];
        if (found) ids.set(k.ref, found.id);
      }
      let addedObjects = 0;
      let addedLinks = 0;
      for (const o of RAYAT_EXTRA_OBJECTS) {
        if (ids.has(o.ref)) continue;
        const attributes: Record<string, unknown> = { ...(o.unit ? { owner: ar.get(o.unit) } : {}), ...(o.attrs ?? {}) };
        ids.set(o.ref, (await make({ op: 'create_object', payload: { typeKey: o.type, name: o.en, nameAr: o.ar, description: o.description, attributes } })).id);
        addedObjects += 1;
      }
      const resolve = (ref: string) => (ref.startsWith('unit:') ? units.get(ref.slice(5)) : ids.get(ref));
      for (const [relation, from, to] of RAYAT_EXTRA_RELS) {
        const s = resolve(from);
        const t = resolve(to);
        if (!s || !t || s === t) continue;
        if ((await q.query('select 1 from relationships where relation = $1 and source_id = $2 and target_id = $3', [relation, s, t])).rows.length) continue;
        try {
          await q.query('savepoint rel');
          await make({ op: 'create_relationship', payload: { relation, sourceId: s, targetId: t } });
          await q.query('release savepoint rel');
          addedLinks += 1;
        } catch (e: any) {
          await q.query('rollback to savepoint rel');
          this.log.warn(`relationship skipped: ${relation} ${from} -> ${to}: ${e?.message ?? e}`);
        }
      }
      // roles without an owner
      for (const [en, unit] of [['Trainee', 'tvtc-30'], ['Trainer', 'tvtc-29'], ['Training unit officer', 'tvtc-30']] as const) {
        await q.query("update objects set attributes = attributes || $2::jsonb where type_key = 'business_role' and name = $1 and coalesce(attributes->>'owner','') = ''", [en, json({ owner: ar.get(unit) })]);
      }
      for (const d of RAYAT_EXTRA_DIAGRAMS) await this.createDiagram(q, orgId, admin.id, d, resolve, units);
      // the sample diagrams show every link that exists between their elements
      let redrawn = 0;
      for (const d of [...RAYAT_DIAGRAMS, ...GOV_DIAGRAMS, ...RAYAT_EXTRA_DIAGRAMS]) {
        const row = (await q.query('select id, content from diagrams where org_id = $1 and name = $2', [orgId, d.name])).rows[0];
        if (!row) continue;
        const c = typeof row.content === 'string' ? JSON.parse(row.content) : row.content;
        const nodes: any[] = [...(c.nodes ?? [])];
        const present = new Set(nodes.map((n) => n.objectId));
        const lowest = nodes.reduce((m, n) => Math.max(m, Number(n.y) || 0), 0);
        let extra = 0;
        for (const r of d.refs) {
          // `unit:*` stands for every organization unit, so units added later join the organization diagram
          for (const id of r === 'unit:*' ? [...units.values()] : [resolve(r)]) {
            if (id && !present.has(id)) {
              nodes.push({ objectId: id, x: (extra % 5) * 230, y: lowest + 130 + Math.floor(extra / 5) * 90 });
              present.add(id);
              extra += 1;
            }
          }
        }
        const edges = (await q.query('select relation, source_id as "sourceId", target_id as "targetId" from relationships where source_id = any($1::uuid[]) and target_id = any($1::uuid[])', [[...present]])).rows;
        if (extra || edges.length !== (c.edges ?? []).length) {
          await q.query('update diagrams set content = $2::jsonb where id = $1', [row.id, json({ ...c, nodes, edges })]);
          redrawn += 1;
        }
      }
      if (addedObjects || addedLinks || redrawn) this.log.log(`Rayat example completed: ${addedObjects} elements, ${addedLinks} links added, ${redrawn} diagrams redrawn`);
    });
  }

  /**
   * The financial system of the corporation (design document of the Digital Transformation Office): the systems around it, their
   * links, the entities and the diagrams. It joins the Rayat example instead of repeating it: Rayat, the HR system, SADAD and the
   * financial system itself are the elements the Rayat example created. Safe to run on every start: nothing that exists is
   * created twice, and the diagrams are made once.
   */
  private async addFinanceSystem(orgId: string): Promise<void> {
    await this.db.tx({ orgId }, async (q) => {
      if (!(await q.query("select 1 from objects where type_key = 'application_component' and name = 'Banner'")).rows.length) return;
      const units = new Map<string, string>((await q.query('select org_key, org_object_id from departments where org_key is not null and org_object_id is not null')).rows.map((r: any) => [r.org_key, r.org_object_id]));
      const admin = (await q.query("select id, username from users where org_id = $1 and role = 'administrator' and status = 'active' order by created_at limit 1", [orgId])).rows[0];
      if (!admin) return;
      const catalog = await this.mm.loadCatalog(q);
      const make = async (op: Operation) => this.ops.apply(q, { actor: { orgId, userId: admin.id, name: admin.username } }, await this.ops.validate(q, op, catalog));
      const ar = new Map(ORG_STRUCTURE.map((u) => [u.key, u.ar]));
      const ids = new Map<string, string>();
      for (const k of [...RAYAT_OBJECTS, ...RAYAT_EXTRA_OBJECTS, ...FIN_OBJECTS]) {
        const found = (await q.query('select id from objects where type_key = $1 and name = $2 limit 1', [k.type, k.en])).rows[0];
        if (found) ids.set(k.ref, found.id);
      }
      let addedObjects = 0;
      let addedLinks = 0;
      // the financial system the Rayat example named: it becomes the core system of the document
      const core = ids.get('fin');
      if (core) {
        const row = (await q.query('select description, attributes from objects where id = $1', [core])).rows[0];
        if (row && row.description !== FIN_CORE_DESCRIPTION) await make({ op: 'update_object', targetId: core, payload: { description: FIN_CORE_DESCRIPTION } });
      }
      for (const o of FIN_OBJECTS) {
        if (ids.has(o.ref)) continue;
        const attributes: Record<string, unknown> = { ...(o.unit ? { owner: ar.get(o.unit) } : {}), ...(o.attrs ?? {}) };
        ids.set(o.ref, (await make({ op: 'create_object', payload: { typeKey: o.type, name: o.en, nameAr: o.ar, description: o.description, attributes } })).id);
        addedObjects += 1;
      }
      const resolve = (ref: string) => (ref.startsWith('unit:') ? units.get(ref.slice(5)) : ids.get(ref));
      for (const [relation, from, to] of FIN_RELS) {
        const s = resolve(from);
        const t = resolve(to);
        if (!s || !t || s === t) {
          this.log.warn(`financial link skipped, element missing: ${relation} ${from} -> ${to}`);
          continue;
        }
        if ((await q.query('select 1 from relationships where relation = $1 and source_id = $2 and target_id = $3', [relation, s, t])).rows.length) continue;
        try {
          await q.query('savepoint rel');
          await make({ op: 'create_relationship', payload: { relation, sourceId: s, targetId: t } });
          await q.query('release savepoint rel');
          addedLinks += 1;
        } catch (e: any) {
          await q.query('rollback to savepoint rel');
          this.log.warn(`relationship skipped: ${relation} ${from} -> ${to}: ${e?.message ?? e}`);
        }
      }
      for (const d of FIN_DIAGRAMS) await this.createDiagram(q, orgId, admin.id, d, resolve, units);
      if (addedObjects || addedLinks) this.log.log(`financial system example added: ${addedObjects} elements, ${addedLinks} links`);
    });
  }

  /** Pages hidden from the interface at the owner's request are written to the audit log once, so the decision is on record. */
  private async recordHiddenPages(orgId: string): Promise<void> {
    const hidden = [
      { page: '/admin/isolation', reason: 'Requested by the project owner: data isolation is not needed in the interface for now. The database protection itself is unchanged.' },
      { page: '/admin/identity', reason: 'Requested by the project owner: the project signs in with user names and passwords only.' },
    ];
    await this.db.tx({ orgId }, async (q) => {
      for (const h of hidden) {
        if ((await q.query("select 1 from audit_log where action = 'ui.page_hidden' and entity_id = $1 limit 1", [h.page])).rows.length) continue;
        await this.audit.log(q, { orgId, userId: null, name: 'system' } as any, { action: 'ui.page_hidden', entityType: 'page', entityId: h.page, details: { reason: h.reason, requestedBy: 'project owner' } });
      }
    });
  }

  /**
   * The strategy, motivation, implementation, data and service content (the layers the first samples left empty), joined to the
   * systems the earlier samples created. Safe to run on every start: an element that exists is not created again, a type that the
   * organization does not have (a template not applied) is skipped, and the diagrams are made once.
   */
  private async addStrategyContent(orgId: string): Promise<void> {
    await this.db.tx({ orgId }, async (q) => {
      if (!(await q.query("select 1 from objects where type_key = 'application_component' and name = 'Banner'")).rows.length) return;
      const units = new Map<string, string>((await q.query('select org_key, org_object_id from departments where org_key is not null and org_object_id is not null')).rows.map((r: any) => [r.org_key, r.org_object_id]));
      const admin = (await q.query("select id, username from users where org_id = $1 and role = 'administrator' and status = 'active' order by created_at limit 1", [orgId])).rows[0];
      if (!admin) return;
      const catalog = await this.mm.loadCatalog(q);
      const make = async (op: Operation) => this.ops.apply(q, { actor: { orgId, userId: admin.id, name: admin.username } }, await this.ops.validate(q, op, catalog));
      const ar = new Map(ORG_STRUCTURE.map((u) => [u.key, u.ar]));
      const ids = new Map<string, string>();
      for (const k of [...RAYAT_OBJECTS, ...RAYAT_EXTRA_OBJECTS, ...FIN_OBJECTS, ...STRAT_OBJECTS]) {
        const found = (await q.query('select id from objects where type_key = $1 and name = $2 limit 1', [k.type, k.en])).rows[0];
        if (found) ids.set(k.ref, found.id);
      }
      let addedObjects = 0;
      let addedLinks = 0;
      for (const o of STRAT_OBJECTS) {
        if (ids.has(o.ref)) continue;
        if (!catalog.types.has(o.type)) continue; // the template that holds this type has not been applied
        const attributes: Record<string, unknown> = { ...(o.unit ? { owner: ar.get(o.unit) } : {}), ...(o.attrs ?? {}) };
        try {
          await q.query('savepoint obj');
          ids.set(o.ref, (await make({ op: 'create_object', payload: { typeKey: o.type, name: o.en, nameAr: o.ar, description: o.description, attributes } })).id);
          await q.query('release savepoint obj');
          addedObjects += 1;
        } catch (e: any) {
          await q.query('rollback to savepoint obj');
          this.log.warn(`element skipped: ${o.en}: ${e?.message ?? e}`);
        }
      }
      const resolve = (ref: string) => (ref.startsWith('unit:') ? units.get(ref.slice(5)) : ids.get(ref));
      for (const [relation, from, to] of STRAT_RELS) {
        const s = resolve(from);
        const t = resolve(to);
        if (!s || !t || s === t) continue;
        if ((await q.query('select 1 from relationships where relation = $1 and source_id = $2 and target_id = $3', [relation, s, t])).rows.length) continue;
        try {
          await q.query('savepoint rel');
          await make({ op: 'create_relationship', payload: { relation, sourceId: s, targetId: t } });
          await q.query('release savepoint rel');
          addedLinks += 1;
        } catch (e: any) {
          await q.query('rollback to savepoint rel');
          this.log.warn(`relationship skipped: ${relation} ${from} -> ${to}: ${e?.message ?? e}`);
        }
      }
      for (const d of STRAT_DIAGRAMS) await this.createDiagram(q, orgId, admin.id, d, resolve, units);
      if (addedObjects || addedLinks) this.log.log(`strategy and data content added: ${addedObjects} elements, ${addedLinks} links`);
    });
  }

  /**
   * Load a sample: elements with their owner units, the links between them and diagrams. `known` lists elements of an earlier
   * sample that the links may refer to. Runs once: it is skipped when the guard element already exists.
   */
  private async loadSample(
    orgId: string,
    guard: string,
    objects: RObj[],
    rels: [string, string, string][],
    diagrams: { name: string; viewpoint: string; description: string; refs: string[] }[],
    label: string,
    known: RObj[],
  ): Promise<void> {
    await this.db.tx({ orgId }, async (q) => {
      if ((await q.query('select 1 from objects where name = $1', [guard])).rows.length) return;
      const units = new Map<string, string>((await q.query('select org_key, org_object_id from departments where org_key is not null and org_object_id is not null')).rows.map((r: any) => [r.org_key, r.org_object_id]));
      if (!units.size) return;
      const admin = (await q.query("select id, username from users where org_id = $1 and role = 'administrator' and status = 'active' order by created_at limit 1", [orgId])).rows[0];
      if (!admin) return;
      const catalog = await this.mm.loadCatalog(q);
      const make = async (op: Operation) => this.ops.apply(q, { actor: { orgId, userId: admin.id, name: admin.username } }, await this.ops.validate(q, op, catalog));
      const ar = new Map(ORG_STRUCTURE.map((u) => [u.key, u.ar]));
      const ids = new Map<string, string>();
      for (const k of known) {
        const found = (await q.query('select id from objects where type_key = $1 and name = $2 limit 1', [k.type, k.en])).rows[0];
        if (found) ids.set(k.ref, found.id);
      }
      for (const o of objects) {
        const attributes: Record<string, unknown> = { ...(o.unit ? { owner: ar.get(o.unit) } : {}), ...(o.attrs ?? {}) };
        const r = await make({ op: 'create_object', payload: { typeKey: o.type, name: o.en, nameAr: o.ar, description: o.description, attributes } });
        ids.set(o.ref, r.id);
      }
      const resolve = (ref: string) => (ref.startsWith('unit:') ? units.get(ref.slice(5)) : ids.get(ref));
      let skipped = 0;
      for (const [relation, from, to] of rels) {
        const s = resolve(from);
        const t = resolve(to);
        if (!s || !t || s === t) {
          skipped += 1;
          continue;
        }
        try {
          await q.query('savepoint rel');
          await make({ op: 'create_relationship', payload: { relation, sourceId: s, targetId: t } });
          await q.query('release savepoint rel');
        } catch (e: any) {
          await q.query('rollback to savepoint rel');
          skipped += 1;
          this.log.warn(`relationship skipped: ${relation} ${from} -> ${to}: ${e?.message ?? e}`);
        }
      }
      for (const d of diagrams) await this.createDiagram(q, orgId, admin.id, d, resolve, units);
      this.log.log(`${label} loaded: ${objects.length} elements${skipped ? `, ${skipped} links skipped` : ''}`);
    });
  }

  private async demoData(orgId: string): Promise<void> {
    this.log.log('creating demo repository content');
    const people = await this.db.owner(async (q) => (await q.query('select id, username, name, role from users')).rows);
    // demo actors are chosen by role, so any users file with an administrator works
    const as = (role: string, nth = 0) => {
      const list = people.filter((x) => x.role === role);
      const p = list[nth] ?? list[0] ?? people.find((x) => x.role === 'administrator') ?? people[0];
      return { orgId, userId: p.id, username: p.username, name: p.name, role: p.role as Role, scope: 'write' as const };
    };
    const theeb = as('administrator'); // administrator: applies change sets
    const sara = as('architect'); // architect: reviews
    const noura = sara; // architect: authors the model
    const huda = as('contributor'); // contributor: proposes changes
    const yousef = as('contributor', 1).userId === huda.userId ? sara : as('contributor', 1);

    const ids = new Map<Ref, string>();
    await this.db.tx({ orgId }, async (q) => {
      const catalog = await this.mm.loadCatalog(q);
      const make = async (a: { orgId: string; userId: string; username: string }, op: Operation) => {
        const clean = await this.ops.validate(q, op, catalog);
        return this.ops.apply(q, { actor: { orgId, userId: a.userId, name: a.username } }, clean);
      };
      for (const o of OBJECTS) {
        const attrs = Object.fromEntries(Object.entries(o.attrs ?? {}).filter(([, v]) => v !== undefined));
        const author = ['capability', 'goal', 'principle', 'requirement', 'driver', 'stakeholder', 'plateau', 'gap'].includes(o.type) ? sara : noura;
        const r = await make(author, { op: 'create_object', payload: { typeKey: o.type, name: o.en, nameAr: o.ar, description: o.description, attributes: attrs } });
        ids.set(o.ref, r.id);
      }
      for (const [relation, s, t] of RELS) {
        const sid = ids.get(s);
        const tid = ids.get(t);
        if (!sid || !tid || sid === tid) continue;
        await make(noura, { op: 'create_relationship', payload: { relation, sourceId: sid, targetId: tid } });
      }
      // diagrams
      for (const d of DIAGRAMS) {
        const objectIds = d.refs.map((r) => ids.get(r)!).filter(Boolean);
        const rels = (await q.query('select relation, source_id as "sourceId", target_id as "targetId" from relationships where source_id = any($1::uuid[]) and target_id = any($1::uuid[])', [objectIds])).rows;
        const { autoLayout } = await import('@bunyan/metamodel');
        const pos = autoLayout(objectIds.map((id) => ({ id, width: 190, height: 58 })), rels.map((r) => ({ source: r.sourceId, target: r.targetId })));
        const content = { nodes: objectIds.map((id) => ({ objectId: id, x: Math.round(pos[id].x), y: Math.round(pos[id].y) })), edges: rels };
        const row = (
          await q.query('insert into diagrams(org_id, name, viewpoint_key, description, content, created_by, updated_by) values ($1,$2,$3,$4,$5::jsonb,$6,$6) returning id', [
            orgId,
            d.name,
            d.viewpoint,
            d.description,
            json(content),
            noura.userId,
          ])
        ).rows[0];
        await q.query('insert into diagram_versions(org_id, diagram_id, version, name, content, note, saved_by) values ($1,$2,1,$3,$4::jsonb,$5,$6)', [orgId, row.id, d.name, json(content), 'created', noura.userId]);
        await this.audit.log(q, { orgId, userId: noura.userId, name: noura.username }, { action: 'diagram.created', entityType: 'diagram', entityId: row.id, details: { name: d.name } });
      }
    });

    // Governance examples go through the real workflow engine.
    await this.db.tx({ orgId }, async (q) => {
      const actorOf = (c: any) => ({ orgId, userId: c.userId, name: c.username });
      // 1) a finished change set: submitted by Noura, approved by Sara, applied by Theeb
      const done = await this.gov.createDraft(q, actorOf(huda) as any, { title: 'Add fraud engine to the billing landscape', description: 'Plan the fraud engine as a new application and connect it to the payment hub.' });
      await this.gov.appendItem(q, orgId, done, { op: 'update_object', targetId: ids.get('app_fraud'), payload: { attributes: { owner: 'Finance IT', annual_cost: 60000 } } });
      await this.gov.appendItem(q, orgId, done, { op: 'create_relationship', payload: { relation: 'flow', sourceId: ids.get('app_payhub'), targetId: ids.get('app_fraud') } });
      await this.gov.performTransition(q, huda as any, done, 'submit', 'Ready for review.');
      await this.gov.performTransition(q, sara as any, done, 'approve', 'Looks consistent with the target architecture.');
      await this.gov.performTransition(q, theeb as any, done, 'apply');

      // 2) a change set waiting for review (by Noura)
      const waiting = await this.gov.createDraft(q, actorOf(noura) as any, { title: 'Retire the legacy document registry interface', description: 'Documents move to the new registry next quarter.' });
      await this.gov.appendItem(q, orgId, waiting, { op: 'update_object', targetId: ids.get('app_registry'), payload: { attributes: { lifecycle: 'phasing_out' } } });
      await this.gov.appendItem(q, orgId, waiting, { op: 'create_object', payload: { typeKey: 'application_component', name: 'Records management system', nameAr: 'نظام إدارة السجلات', attributes: { owner: 'Service delivery', lifecycle: 'planned' } } });
      await this.gov.appendItem(q, orgId, waiting, { op: 'create_relationship', payload: { relation: 'flow', sourceId: ids.get('app_registry'), targetRef: 2 } });
      await this.gov.performTransition(q, noura as any, waiting, 'submit');

      // 3) a draft by Huda (contributor)
      const draft = await this.gov.createDraft(q, actorOf(huda) as any, { title: 'Update Beneficiary portal ownership and cost', description: 'Draft: confirm figures with Finance before submitting.' });
      await this.gov.appendItem(q, orgId, draft, { op: 'update_object', targetId: ids.get('app_portal'), payload: { attributes: { owner: 'Service delivery directorate', annual_cost: 135000 } } });

      // tasks
      for (const [assignee, by, title, desc] of [
        [huda, sara, 'Confirm the owner of the Fraud engine', 'The owner attribute is empty. Answer or update it.'],
        [yousef, theeb, 'Review hosting of web-billing-01', 'Check the environment and criticality values.'],
      ] as const) {
        await q.query('insert into tasks(org_id, title, description, assignee_id, created_by, due_date) values ($1,$2,$3,$4,$5,$6)', [orgId, title, desc, assignee.userId, by.userId, new Date(Date.now() + 14 * 86400000)]);
        await this.notifications.notify(q, orgId, [assignee.userId], 'task_assigned', { title, actor: by.username }, '/tasks');
      }

    });

    await this.audit.createCheckpoint({ orgId, userId: theeb.userId, name: theeb.username } as any);
    this.log.log('demo content ready');
  }
}
