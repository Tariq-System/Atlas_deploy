import { Injectable } from '@nestjs/common';
import {
  ROLES,
  Role,
  WORKFLOW_TEMPLATES,
  WorkflowDefinition,
  WorkflowTransition,
  can,
  checkTransition,
  availableTransitions,
} from '@bunyan/metamodel';
import { AuditService } from '../audit/audit.service';
import { normName } from '../common/names';
import { AuthService } from '../auth/auth.service';
import { Actor, AuthCtx } from '../common/auth-context';
import { clampInt, isUuid, str } from '../common/util';
import { DbService, Q, json } from '../db/db.service';
import { AppError, badRequest, conflict, forbidden, notFound } from '../errors';
import { MetamodelService } from '../metamodel/metamodel.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OP_KINDS, Operation, OpKind, RefMap, RepositoryOps } from '../repository/repository-ops';

/** Runs inside the transaction that applies a change set, after its items; `refs` maps the sequence number of a created item to its new id. */
export type AfterApplyHook = (q: Q, actor: Actor, cs: any, refs: RefMap) => Promise<void>;

export const DEFAULT_GOVERNED_TYPES = [
  'application_component',
  'application_service',
  'application_interface',
  'business_service',
  'business_process',
  'capability',
  'data_object',
  'node',
  'principle',
  'requirement',
];

/** The kinds of change a policy can send to review. */
export const GOVERNED_OPS = ['create_object', 'update_object', 'delete_object', 'create_relationship', 'delete_relationship'] as const;

export interface Policy {
  governedTypes: string[];
  /** Which kinds of change to a governed type need review (creating an element is one of them). */
  governedOps: string[];
  approverRoles: Role[];
  allowSelfApproval: boolean;
  workflowKey: string;
  updatedAt?: Date;
}

const CS_COLS = `cs.id, cs.number, cs.title, cs.description, cs.source, cs.status, cs.workflow_key as "workflowKey", cs.created_by as "createdBy",
  u.name as "authorName", u.username as "authorUsername", cs.created_at as "createdAt", cs.submitted_at as "submittedAt",
  cs.decided_at as "decidedAt", cs.applied_at as "appliedAt", (select count(*)::int from change_set_items i where i.change_set_id = cs.id) as "itemCount"`;

@Injectable()
export class GovernanceService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly mm: MetamodelService,
    private readonly ops: RepositoryOps,
    private readonly notifications: NotificationsService,
  ) {}

  // ------------------------------------------------------------ policy

  async loadPolicy(q: Q): Promise<Policy> {
    const r = (await q.query('select * from governance_policy')).rows[0];
    if (!r) return { governedTypes: [], governedOps: [...GOVERNED_OPS], approverRoles: ['administrator', 'architect'], allowSelfApproval: false, workflowKey: 'standard_change' };
    return {
      governedTypes: r.governed_types,
      governedOps: Array.isArray(r.governed_ops) ? r.governed_ops : [...GOVERNED_OPS],
      approverRoles: r.approver_roles,
      allowSelfApproval: !!r.allow_self_approval,
      workflowKey: r.workflow_key,
      updatedAt: r.updated_at,
    };
  }

  /** An edit goes to review when it touches a governed type and its kind of change is one the policy reviews. */
  isGoverned(policy: Policy, typeKeys: string[], op?: string): boolean {
    if (op && !policy.governedOps.includes(op)) return false;
    if (policy.governedTypes.includes('*')) return true;
    return typeKeys.some((t) => policy.governedTypes.includes(t));
  }

  async getPolicy(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const policy = await this.loadPolicy(q);
      const defs = await this.loadDefinitions(q);
      const types = (await q.query('select key, name_en as "nameEn", name_ar as "nameAr", layer from object_types order by layer, name_en')).rows;
      return {
        ...policy,
        workflows: defs.map((d) => ({ key: d.definition.key, nameEn: d.definition.en, nameAr: d.definition.ar, enabled: d.enabled })),
        objectTypes: types,
        reviewerRoles: ROLES.filter((r) => can(r, 'changeset.review')),
      };
    });
  }

  async savePolicy(ctx: AuthCtx, input: Partial<Policy>) {
    return this.db.tx(ctx, async (q) => {
      const cur = await this.loadPolicy(q);
      const types = new Set((await q.query('select key from object_types')).rows.map((r) => r.key));
      const governed = input.governedTypes ?? cur.governedTypes;
      if (!Array.isArray(governed) || governed.some((t) => t !== '*' && !types.has(t))) throw badRequest('invalid_governed_types');
      const ops = input.governedOps ?? cur.governedOps;
      if (!Array.isArray(ops) || !ops.length || ops.some((o) => !(GOVERNED_OPS as readonly string[]).includes(o))) throw badRequest('invalid_governed_ops');
      const roles = input.approverRoles ?? cur.approverRoles;
      if (!Array.isArray(roles) || !roles.length || roles.some((r) => !ROLES.includes(r) || !can(r, 'changeset.review'))) throw badRequest('invalid_approver_roles');
      const key = input.workflowKey ?? cur.workflowKey;
      const def = (await q.query('select enabled from workflow_definitions where key = $1', [key])).rows[0];
      if (!def || !def.enabled) throw badRequest('invalid_workflow');
      const self = input.allowSelfApproval ?? cur.allowSelfApproval;
      await q.query(
        `insert into governance_policy(org_id, governed_types, governed_ops, approver_roles, allow_self_approval, workflow_key, updated_by, updated_at)
         values ($1,$2::jsonb,$7::jsonb,$3::jsonb,$4,$5,$6, now())
         on conflict (org_id) do update set governed_types = excluded.governed_types, governed_ops = excluded.governed_ops, approver_roles = excluded.approver_roles,
           allow_self_approval = excluded.allow_self_approval, workflow_key = excluded.workflow_key, updated_by = excluded.updated_by, updated_at = now()`,
        [ctx.orgId, json(governed), json(roles), !!self, key, ctx.userId, json(ops)],
      );
      await this.audit.log(q, this.auth.actor(ctx), {
        action: 'governance.policy_changed',
        entityType: 'policy',
        details: { governed: governed.length, governedOps: ops, approverRoles: roles, allowSelfApproval: !!self, workflow: key },
      });
      return { ok: true };
    });
  }

  // --------------------------------------------------------- workflows

  async installWorkflows(q: Q, orgId: string): Promise<void> {
    for (const w of WORKFLOW_TEMPLATES) {
      await q.query('insert into workflow_definitions(org_id, key, definition, enabled) values ($1,$2,$3::jsonb,true) on conflict do nothing', [orgId, w.key, json(w)]);
    }
  }

  private async loadDefinitions(q: Q): Promise<{ definition: WorkflowDefinition; enabled: boolean }[]> {
    return (await q.query('select definition, enabled from workflow_definitions order by key')).rows;
  }

  private async loadDefinition(q: Q, key: string): Promise<WorkflowDefinition> {
    const r = (await q.query('select definition from workflow_definitions where key = $1', [key])).rows[0];
    if (!r) throw notFound('workflow_not_found');
    return r.definition;
  }

  async workflows(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const policy = await this.loadPolicy(q);
      const defs = await this.loadDefinitions(q);
      const counts = (await q.query('select workflow_key, status, count(*)::int as n from change_sets group by workflow_key, status')).rows;
      return defs.map((d) => ({
        ...d.definition,
        enabled: d.enabled,
        isDefault: d.definition.key === policy.workflowKey,
        usage: counts.filter((c) => c.workflow_key === d.definition.key).map((c) => ({ state: c.status, count: Number(c.n) })),
      }));
    });
  }

  async setWorkflowEnabled(ctx: AuthCtx, key: string, enabled: boolean) {
    return this.db.tx(ctx, async (q) => {
      const policy = await this.loadPolicy(q);
      if (!enabled && policy.workflowKey === key) throw conflict('workflow_is_default');
      const r = await q.query('update workflow_definitions set enabled = $2 where key = $1 returning key', [key, !!enabled]);
      if (!r.rows[0]) throw notFound('workflow_not_found');
      await this.audit.log(q, this.auth.actor(ctx), { action: 'workflow.enabled_changed', entityType: 'workflow', entityId: key, details: { enabled: !!enabled } });
      return { ok: true };
    });
  }

  // ------------------------------------------------------- change sets

  private rowToItem(r: any) {
    return { id: r.id, seq: r.seq, op: r.op as OpKind, targetId: r.target_id, baseVersion: r.base_version, payload: r.payload, summary: r.summary };
  }

  async list(ctx: AuthCtx, f: { status?: string; mine?: boolean; source?: string; limit?: number; offset?: number }) {
    const limit = clampInt(f.limit, 50, 1, 200);
    const offset = clampInt(f.offset, 0, 0, 100000);
    return this.db.tx(ctx, async (q) => {
      const params: any[] = [];
      const where: string[] = [];
      if (f.status) {
        params.push(f.status);
        where.push(`cs.status = $${params.length}`);
      }
      if (f.source) {
        params.push(f.source);
        where.push(`cs.source = $${params.length}`);
      }
      if (f.mine) {
        params.push(ctx.userId);
        where.push(`cs.created_by = $${params.length}`);
      }
      const w = where.length ? `where ${where.join(' and ')}` : '';
      const total = Number((await q.query(`select count(*)::int as n from change_sets cs ${w}`, params)).rows[0].n);
      const rows = (
        await q.query(`select ${CS_COLS} from change_sets cs join users u on u.id = cs.created_by ${w} order by cs.number desc limit ${limit} offset ${offset}`, params)
      ).rows;
      return { total, rows };
    });
  }

  async get(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('change_set_not_found');
    return this.db.tx(ctx, async (q) => {
      const cs = (await q.query(`select ${CS_COLS} from change_sets cs join users u on u.id = cs.created_by where cs.id = $1`, [id])).rows[0];
      if (!cs) throw notFound('change_set_not_found');
      const rawItems = (await q.query('select * from change_set_items where change_set_id = $1 order by seq', [id])).rows;
      const ids = new Set<string>();
      for (const i of rawItems) {
        for (const v of [i.target_id, i.payload?.sourceId, i.payload?.targetId]) if (isUuid(v)) ids.add(v);
      }
      const objs = ids.size ? (await q.query('select id, name, name_ar as "nameAr", type_key as "typeKey" from objects where id = any($1::uuid[])', [[...ids]])).rows : [];
      const byId = new Map(objs.map((o) => [o.id, o]));
      const relIds = rawItems.filter((i) => i.op === 'delete_relationship' && isUuid(i.target_id)).map((i) => i.target_id);
      const relRows = relIds.length
        ? (await q.query('select r.id, r.relation, r.source_id as "sourceId", r.target_id as "targetId", s.name as "sourceName", s.name_ar as "sourceNameAr", t.name as "targetName", t.name_ar as "targetNameAr" from relationships r join objects s on s.id = r.source_id join objects t on t.id = r.target_id where r.id = any($1::uuid[])', [relIds])).rows
        : [];
      const items = rawItems.map((r) => ({
        ...this.rowToItem(r),
        target: byId.get(r.target_id) ?? null,
        source: byId.get(r.payload?.sourceId) ?? null,
        other: byId.get(r.payload?.targetId) ?? null,
        relationship: relRows.find((x) => x.id === r.target_id) ?? null,
      }));
      const events = (
        await q.query(
          `select e.id, e.from_state as "fromState", e.to_state as "toState", e.transition, e.actor_id as "actorId", coalesce(u.name, e.actor_name) as "actorName",
                  e.comment, e.created_at as "createdAt" from workflow_events e left join users u on u.id = e.actor_id
           where e.subject_id = $1 order by e.created_at, e.id`,
          [id],
        )
      ).rows;
      const def = await this.loadDefinition(q, cs.workflowKey);
      const policy = await this.loadPolicy(q);
      const approverIds = this.previousApprovers(def, events);
      const transitions = availableTransitions(def, cs.status).map((t) => {
        const check = checkTransition(def, cs.status, t.key, { id: ctx.userId, role: ctx.role }, { authorId: cs.createdBy, approverIds, allowSelfApproval: policy.allowSelfApproval, approverRoles: policy.approverRoles }, t.needsComment ? 'x' : undefined);
        return { key: t.key, action: t.action, en: t.en, ar: t.ar, to: t.to, needsComment: !!t.needsComment, allowed: check.ok, reason: check.code ?? null };
      });
      const state = def.states.find((s) => s.key === cs.status);
      return { ...cs, items, events, transitions, workflow: { key: def.key, en: def.en, ar: def.ar, states: def.states, transitions: def.transitions, initial: def.initial }, stateName: state ? { en: state.en, ar: state.ar, final: !!state.final } : null };
    });
  }

  private previousApprovers(def: WorkflowDefinition, events: { transition: string; actorId: string | null }[]): string[] {
    const approving = new Set(def.transitions.filter((t) => t.action === 'approve').map((t) => t.key));
    return events.filter((e) => approving.has(e.transition) && e.actorId).map((e) => e.actorId!) as string[];
  }

  private async nextNumber(q: Q, orgId: string): Promise<number> {
    await q.query("select pg_advisory_xact_lock(hashtext('cs:' || $1::text))", [orgId]);
    return Number((await q.query('select coalesce(max(number), 0)::int + 1 as n from change_sets')).rows[0].n);
  }

  /** Create an empty draft change set (in the caller's transaction). */
  async createDraft(q: Q, actor: Actor & { userId: string }, input: { title: string; description?: string; source?: string }): Promise<string> {
    const title = str(input.title, 200);
    if (!title) throw badRequest('title_required');
    const source = input.source ?? 'user';
    if (!['user', 'import', 'ai', 'questionnaire'].includes(source)) throw badRequest('invalid_source');
    const policy = await this.loadPolicy(q);
    const number = await this.nextNumber(q, actor.orgId);
    // every change set carries a purpose: when none is given, one is written from the title and where it came from
    const purpose = str(input.description, 2000);
    const description = purpose.length >= 10 ? purpose : `مجموعة تغييرات (${source}) — Change set (${source}): ${title}`.slice(0, 2000);
    const r = await q.query(
      `insert into change_sets(org_id, number, title, description, source, status, workflow_key, created_by) values ($1,$2,$3,$4,$5,'draft',$6,$7) returning id`,
      [actor.orgId, number, title, description, source, policy.workflowKey, actor.userId],
    );
    await this.audit.log(q, actor, { action: 'change_set.created', entityType: 'change_set', entityId: r.rows[0].id, details: { number, source } });
    return r.rows[0].id;
  }

  async create(ctx: AuthCtx, input: { title?: string; description?: string; source?: string }) {
    // a change set says what it is for, and the same one is not opened twice
    if (str(input.description, 2000).length < 10) throw badRequest('purpose_required');
    return this.db.tx(ctx, async (q) => {
      const key = normName(str(input.title, 200));
      const open = (await q.query("select number, title from change_sets where status in ('draft','in_review','approved')")).rows.find((r: any) => normName(r.title) === key);
      if (open) throw conflict('duplicate_change_set', { number: Number(open.number) });
      const id = await this.createDraft(q, this.auth.actor(ctx) as any, { title: input.title ?? '', description: input.description, source: input.source });
      return { id };
    });
  }

  /**
   * Change sets that wait for review longer than the limit are reminded: the author and the reviewers are told, and from the second
   * reminder the administrators are told too. One reminder per limit period, so nobody is flooded.
   */
  async runEscalation(orgId: string, limitDays = 3): Promise<number> {
    return this.db.tx({ orgId }, async (q) => {
      const late = (
        await q.query(
          `select id, number, title, created_by, escalation_count, floor(extract(epoch from (now() - submitted_at)) / 86400)::int as days from change_sets
           where status = 'in_review' and submitted_at < now() - ($1::int * interval '1 day') and (escalated_at is null or escalated_at < now() - ($1::int * interval '1 day'))`,
          [limitDays],
        )
      ).rows;
      for (const c of late) {
        const roles = c.escalation_count >= 1 ? ['architect', 'administrator'] : ['architect'];
        const people = (await q.query("select id from users where status = 'active' and role = any($1::text[])", [roles])).rows.map((r: any) => r.id);
        const kind = c.escalation_count >= 1 ? 'change_set_escalated' : 'change_set_overdue';
        await this.notifications.notify(q, orgId, [...new Set([c.created_by, ...people])], kind as any, { number: Number(c.number), title: c.title, days: c.days }, `/governance/change-sets/${c.id}`);
        await q.query('update change_sets set escalated_at = now(), escalation_count = escalation_count + 1 where id = $1', [c.id]);
        await this.audit.log(q, { orgId, userId: null, name: 'system' } as any, { action: 'change_set.escalated', entityType: 'change_set', entityId: c.id, details: { number: Number(c.number), days: c.days, reminder: c.escalation_count + 1 } });
      }
      return late.length;
    });
  }

  async updateMeta(ctx: AuthCtx, id: string, input: { title?: string; description?: string }) {
    return this.db.tx(ctx, async (q) => {
      const cs = await this.draftOwned(q, ctx, id);
      const title = input.title !== undefined ? str(input.title, 200) : cs.title;
      if (!title) throw badRequest('title_required');
      await q.query('update change_sets set title = $2, description = $3 where id = $1', [id, title, input.description !== undefined ? str(input.description, 2000) || null : cs.description]);
      return { ok: true };
    });
  }

  private async draftOwned(q: Q, ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('change_set_not_found');
    const cs = (await q.query('select * from change_sets where id = $1 for update', [id])).rows[0];
    if (!cs) throw notFound('change_set_not_found');
    if (cs.created_by !== ctx.userId) throw forbidden('not_change_set_author');
    if (cs.status !== 'draft') throw conflict('change_set_not_draft');
    return cs;
  }

  /** Validate and append an operation to a draft change set (caller's transaction). */
  async appendItem(q: Q, actorOrgId: string, csId: string, o: Operation): Promise<{ id: string; seq: number }> {
    if (!OP_KINDS.includes(o.op)) throw badRequest('unknown_operation');
    const catalog = await this.mm.loadCatalog(q);
    const existing = (await q.query('select seq, op, payload from change_set_items where change_set_id = $1 order by seq', [csId])).rows;
    const itemTypes = new Map<number, string>();
    for (const e of existing) if (e.op === 'create_object') itemTypes.set(e.seq, e.payload.typeKey);
    if (existing.length >= 200) throw badRequest('too_many_items', { max: 200 });
    const clean = await this.ops.validate(q, o, catalog, itemTypes);
    const seq = existing.length ? Math.max(...existing.map((e) => e.seq)) + 1 : 1;
    const summary = await this.ops.describe(q, clean);
    const r = await q.query(
      `insert into change_set_items(org_id, change_set_id, seq, op, target_id, base_version, payload, summary) values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8) returning id`,
      [actorOrgId, csId, seq, clean.op, clean.targetId ?? null, await this.baseVersion(q, clean), json(clean.payload), summary],
    );
    return { id: r.rows[0].id, seq };
  }

  private async baseVersion(q: Q, o: Operation): Promise<number | null> {
    if (o.op !== 'update_object') return null;
    if (o.baseVersion !== undefined && o.baseVersion !== null) return Number(o.baseVersion);
    return Number((await q.query('select version from objects where id = $1', [o.targetId])).rows[0].version);
  }

  async addItem(ctx: AuthCtx, id: string, body: { op?: string; targetId?: string; baseVersion?: number; payload?: Record<string, any> }) {
    return this.db.tx(ctx, async (q) => {
      await this.draftOwned(q, ctx, id);
      const r = await this.appendItem(q, ctx.orgId, id, { op: body?.op as OpKind, targetId: body?.targetId, baseVersion: body?.baseVersion, payload: body?.payload ?? {} });
      await this.audit.log(q, this.auth.actor(ctx), { action: 'change_set.item_added', entityType: 'change_set', entityId: id, details: { seq: r.seq, op: body?.op } });
      return r;
    });
  }

  async removeItem(ctx: AuthCtx, id: string, itemId: string) {
    return this.db.tx(ctx, async (q) => {
      await this.draftOwned(q, ctx, id);
      if (!isUuid(itemId)) throw notFound('item_not_found');
      const items = (await q.query('select id, seq, payload from change_set_items where change_set_id = $1', [id])).rows;
      const target = items.find((i) => i.id === itemId);
      if (!target) throw notFound('item_not_found');
      const dependent = (await q.query('select 1 from change_set_items where change_set_id = $1 and (payload->>$2 = $3 or payload->>$4 = $3)', [id, 'sourceRef', String(target.seq), 'targetRef'])).rows;
      if (dependent.length) throw conflict('item_has_dependents');
      await q.query('delete from change_set_items where id = $1', [itemId]);
      return { ok: true };
    });
  }

  // ------------------------------------------------------ transitions

  async transition(ctx: AuthCtx, id: string, transitionKey: string, comment?: string) {
    if (!isUuid(id)) throw notFound('change_set_not_found');
    try {
      return await this.db.tx(ctx, async (q) => this.performTransition(q, ctx, id, transitionKey, comment));
    } catch (e) {
      if (e instanceof AppError && ['role_not_allowed', 'author_only', 'segregation_of_duties', 'wrong_state'].includes(e.code)) {
        await this.audit.logStandalone(this.auth.actor(ctx), {
          action: `change_set.${transitionKey}`,
          entityType: 'change_set',
          entityId: id,
          result: 'denied',
          details: { reason: e.code },
        });
      }
      throw e;
    }
  }

  /** The state machine step: check permissions and segregation of duties, record the event, apply if required. */
  async performTransition(q: Q, ctx: { orgId: string; userId: string; role: Role; username: string; ip?: string }, id: string, transitionKey: string, comment?: string) {
    const cs = (await q.query('select * from change_sets where id = $1 for update', [id])).rows[0];
    if (!cs) throw notFound('change_set_not_found');
    const def = await this.loadDefinition(q, cs.workflow_key);
    const policy = await this.loadPolicy(q);
    const events = (await q.query('select transition, actor_id as "actorId" from workflow_events where subject_id = $1', [id])).rows;
    const check = checkTransition(
      def,
      cs.status,
      transitionKey,
      { id: ctx.userId, role: ctx.role },
      { authorId: cs.created_by, approverIds: this.previousApprovers(def, events), allowSelfApproval: policy.allowSelfApproval, approverRoles: policy.approverRoles },
      comment,
    );
    const actor: Actor = { orgId: ctx.orgId, userId: ctx.userId, name: ctx.username, ip: ctx.ip };
    if (!check.ok) {
      // the transaction rolls back on this error; `transition()` records the denial in its own transaction
      throw new AppError(check.code === 'unknown_transition' ? 404 : check.code === 'wrong_state' ? 409 : check.code === 'comment_required' ? 400 : 403, check.code!, { transition: transitionKey, state: cs.status });
    }
    const t = check.transition as WorkflowTransition;
    const items = Number((await q.query('select count(*)::int as n from change_set_items where change_set_id = $1', [id])).rows[0].n);
    if (t.action === 'submit' && items === 0) throw badRequest('empty_change_set');

    let toState = t.to;
    if (t.autoApply) {
      await this.applyChangeSet(q, actor, cs);
      toState = this.appliedState(def, t);
    }
    await q.query(
      `update change_sets set status = $2,
         submitted_at = case when $3 = 'submit' then now() else submitted_at end,
         decided_at = case when $3 in ('approve','reject') then now() else decided_at end,
         applied_at = case when $4 then now() else applied_at end
       where id = $1`,
      [id, toState, t.action, !!t.autoApply],
    );
    await q.query(
      'insert into workflow_events(org_id, subject_type, subject_id, from_state, to_state, transition, actor_id, actor_name, comment) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
      [ctx.orgId, 'change_set', id, cs.status, toState, t.key, ctx.userId, ctx.username, str(comment, 2000) || null],
    );
    await this.audit.log(q, actor, { action: `change_set.${t.key}`, entityType: 'change_set', entityId: id, details: { from: cs.status, to: toState, number: cs.number, comment: str(comment, 200) || undefined } });
    await this.notifyTransition(q, ctx, cs, def, policy, t, toState);
    return { id, status: toState, transition: t.key };
  }

  /** Apply transitions may end in "applied"; a template whose approve transition has autoApply already targets it. */
  private appliedState(def: WorkflowDefinition, t: WorkflowTransition): string {
    const applied = def.states.find((s) => s.key === 'applied');
    return applied ? applied.key : t.to;
  }

  private async notifyTransition(q: Q, ctx: { orgId: string; userId: string; username: string }, cs: any, def: WorkflowDefinition, policy: Policy, t: WorkflowTransition, toState: string) {
    const link = `/governance/change-sets/${cs.id}`;
    const params = { number: cs.number, title: cs.title, actor: ctx.username };
    const reviewState = def.states.find((s) => s.key === toState);
    const stillReviewing = !reviewState?.final && !['draft', 'approved', 'applied'].includes(toState);
    if ((t.action === 'submit' || (t.action === 'approve' && stillReviewing) || t.action === 'assess') && stillReviewing) {
      const users = (await q.query('select id, role from users where status = $1', ['active'])).rows;
      const approvers = users.filter((u) => policy.approverRoles.includes(u.role) && (policy.allowSelfApproval || u.id !== cs.created_by) && u.id !== ctx.userId).map((u) => u.id);
      await this.notifications.notify(q, ctx.orgId, approvers, 'approval_requested', params, link);
      if (t.action === 'approve') await this.notifications.notify(q, ctx.orgId, [cs.created_by], 'change_set_stage_approved', params, link);
      return;
    }
    if (ctx.userId === cs.created_by) return; // authors are not notified about their own actions
    const kind =
      t.action === 'reject' ? 'change_set_rejected' : t.action === 'return' ? 'change_set_returned' : toState === 'applied' ? 'change_set_applied' : t.action === 'approve' ? 'change_set_approved' : null;
    if (kind) await this.notifications.notify(q, ctx.orgId, [cs.created_by], kind as any, params, link);
  }

  private readonly afterApply: AfterApplyHook[] = [];

  /** Register work that must happen in the same transaction as the application of a change set (for example the diagram a proposal came with). */
  onApplied(hook: AfterApplyHook): void {
    this.afterApply.push(hook);
  }

  /** Apply all items atomically (inside the caller's transaction). Any failure aborts the whole change set. */
  async applyChangeSet(q: Q, actor: Actor, cs: any): Promise<void> {
    const items = (await q.query('select * from change_set_items where change_set_id = $1 order by seq', [cs.id])).rows;
    const catalog = await this.mm.loadCatalog(q);
    const refs: RefMap = new Map();
    const itemTypes = new Map<number, string>();
    for (const item of items) {
      try {
        const op: Operation = { op: item.op, targetId: item.target_id, baseVersion: item.base_version, payload: item.payload };
        const clean = await this.ops.validate(q, op, catalog, itemTypes);
        const res = await this.ops.apply(q, { actor, changeSetId: cs.id, refs }, clean);
        if (item.op === 'create_object') {
          refs.set(item.seq, res.id);
          itemTypes.set(item.seq, clean.payload.typeKey);
        }
      } catch (e) {
        if (e instanceof AppError) {
          const r = e.getResponse() as any;
          throw new AppError(409, 'apply_failed', { seq: item.seq, reason: r.code, ...(r.params ?? {}) });
        }
        throw e;
      }
    }
    for (const hook of this.afterApply) await hook(q, actor, cs, refs);
  }

  /**
   * Route an edit to the approval path: create a change set with one item and submit it.
   * Used when the policy governs the edited type.
   */
  async routeSingle(ctx: AuthCtx, q: Q, o: Operation, title: string) {
    const actor = this.auth.actor(ctx) as Actor & { userId: string };
    // an edit routed by the policy still says what it is for, so the reviewer is never handed a bare title
    const id = await this.createDraft(q, actor, { title, source: 'user', description: `طلب تغيير من ${ctx.name} عبر المستودع وفق سياسة الحوكمة — Repository change by ${ctx.name} under the governance policy: ${title}` });
    await this.appendItem(q, ctx.orgId, id, o);
    const res = await this.performTransition(q, ctx, id, 'submit');
    const cs = (await q.query('select number from change_sets where id = $1', [id])).rows[0];
    return { routed: true as const, changeSetId: id, number: Number(cs.number), status: res.status };
  }

  // ------------------------------------------------------------- inbox

  async inbox(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const policy = await this.loadPolicy(q);
      const defs = new Map((await this.loadDefinitions(q)).map((d) => [d.definition.key, d.definition]));
      const open = (await q.query(`select ${CS_COLS} from change_sets cs join users u on u.id = cs.created_by where cs.status not in ('applied','rejected','withdrawn') order by cs.created_at desc`)).rows;
      const events = (await q.query('select subject_id, transition, actor_id as "actorId" from workflow_events')).rows;
      const awaitingMe: any[] = [];
      const mine: any[] = [];
      for (const cs of open) {
        const def = defs.get(cs.workflowKey);
        if (!def) continue;
        const evs = events.filter((e) => e.subject_id === cs.id);
        const actions = availableTransitions(def, cs.status)
          .filter((t) => ['approve', 'assess', 'apply'].includes(t.action))
          .filter((t) => checkTransition(def, cs.status, t.key, { id: ctx.userId, role: ctx.role }, { authorId: cs.createdBy, approverIds: this.previousApprovers(def, evs), allowSelfApproval: policy.allowSelfApproval, approverRoles: policy.approverRoles }, 'x').ok);
        const state = def.states.find((s) => s.key === cs.status);
        const view = { ...cs, stateName: state ? { en: state.en, ar: state.ar } : null };
        if (cs.status !== 'draft' && actions.length) awaitingMe.push({ ...view, actions: actions.map((t) => ({ key: t.key, en: t.en, ar: t.ar })) });
        else if (cs.createdBy === ctx.userId) mine.push(view);
      }
      const recent = (
        await q.query(
          `select ${CS_COLS} from change_sets cs join users u on u.id = cs.created_by where cs.status in ('applied','rejected','withdrawn') and (cs.created_by = $1 or exists (select 1 from workflow_events e where e.subject_id = cs.id and e.actor_id = $1)) order by coalesce(cs.applied_at, cs.decided_at, cs.created_at) desc limit 10`,
          [ctx.userId],
        )
      ).rows;
      return { awaitingMe, mine, recent };
    });
  }

  async summary(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const rows = (await q.query('select status, count(*)::int as n from change_sets group by status')).rows;
      const byStatus: Record<string, number> = {};
      for (const r of rows) byStatus[r.status] = Number(r.n);
      return byStatus;
    });
  }
}
