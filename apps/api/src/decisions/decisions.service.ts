import { Injectable, Logger } from '@nestjs/common';
import {
  ADM_PHASES,
  APPROVALS_REQUIRED,
  DECISION_CHARACTERISTICS,
  DECISION_SUPERSEDABLE,
  DECISION_TRANSITIONS,
  DecisionAction,
  DecisionCriterion,
  DecisionInput,
  DecisionOption,
  ROLES,
  can,
  checkDecision,
  sensitivity,
} from '@bunyan/metamodel';
import { AuditService } from '../audit/audit.service';
import { AuthCtx } from '../common/auth-context';
import { clampInt, isUuid, str } from '../common/util';
import { DbService, Q, json } from '../db/db.service';
import { badRequest, conflict, forbidden, notFound } from '../errors';
import { NotificationKind, NotificationsService } from '../notifications/notifications.service';

const COLS = `d.id, d.number, d.title, d.context, d.options, d.decision, d.rationale, d.consequences, d.tradeoffs, d.characteristics, d.structural, d.criteria,
  d.adm_phase as "admPhase", to_char(d.revisit_date, 'YYYY-MM-DD') as "revisitDate", d.status, d.superseded_by as "supersededBy", d.decision_reason as "decisionReason",
  d.created_by as "createdBy", u.name as "createdByName", d.created_at as "createdAt", d.updated_at as "updatedAt", d.decided_at as "decidedAt",
  (d.revisit_date is not null and d.revisit_date <= current_date and d.status in ('approved','implemented','verified')) as "revisitDue"`;
const FROM = 'from decisions d join users u on u.id = d.created_by';

const dateOrNull = (v: unknown): string | null => {
  if (v === undefined || v === null || v === '') return null;
  const s = String(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw badRequest('invalid_date');
  return s;
};

/** Normalise the free-form input of a decision: trim, cap lengths and keep only known values. */
function clean(b: any): DecisionInput {
  const out: DecisionInput = {};
  if (b.title !== undefined) out.title = str(b.title, 200);
  if (b.context !== undefined) out.context = str(b.context, 4000);
  if (b.decision !== undefined) out.decision = str(b.decision, 1000);
  if (b.rationale !== undefined) out.rationale = str(b.rationale, 6000);
  if (b.consequences !== undefined) out.consequences = str(b.consequences, 4000);
  if (b.tradeoffs !== undefined) out.tradeoffs = str(b.tradeoffs, 4000);
  if (b.structural !== undefined) out.structural = Boolean(b.structural);
  if (b.admPhase !== undefined) {
    const p = b.admPhase === null || b.admPhase === '' ? null : String(b.admPhase);
    if (p !== null && !(ADM_PHASES as readonly string[]).includes(p)) throw badRequest('invalid_phase');
    out.admPhase = p;
  }
  if (b.revisitDate !== undefined) out.revisitDate = dateOrNull(b.revisitDate);
  if (b.characteristics !== undefined) {
    const list = Array.isArray(b.characteristics) ? b.characteristics.map(String) : [];
    if (list.some((c: string) => !(DECISION_CHARACTERISTICS as readonly string[]).includes(c))) throw badRequest('invalid_characteristic');
    out.characteristics = [...new Set(list)] as string[];
  }
  if (b.criteria !== undefined) {
    const list = Array.isArray(b.criteria) ? b.criteria : [];
    if (list.length > 8) throw badRequest('too_many_criteria');
    out.criteria = list.map((c: any): DecisionCriterion => ({ name: str(c?.name, 120), weight: Math.round(Number(c?.weight) * 1000) / 1000 || 0 }));
  }
  if (b.options !== undefined) {
    const list = Array.isArray(b.options) ? b.options : [];
    if (list.length > 8) throw badRequest('too_many_options');
    out.options = list.map(
      (o: any): DecisionOption => ({
        name: str(o?.name, 120),
        description: str(o?.description, 2000),
        consequences: str(o?.consequences, 2000),
        ...(Array.isArray(o?.scores) ? { scores: o.scores.slice(0, 8).map((x: unknown) => Number(x)) } : {}),
      }),
    );
  }
  if (b.elementIds !== undefined) {
    const ids = Array.isArray(b.elementIds) ? b.elementIds.map(String) : [];
    if (ids.length > 50 || ids.some((x: string) => !isUuid(x))) throw badRequest('invalid_elements');
    out.elementIds = [...new Set(ids)] as string[];
  }
  return out;
}

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Architecture decision register: every decision with its options, reasons, trade-offs and the elements it affects, moving
 * through a reviewed lifecycle. The rules that matter (two or more options, a trade-off line, a weighted comparison for a
 * structural decision, separation of duties, a review date) are enforced here, not only in the web page.
 */
@Injectable()
export class DecisionsService {
  private readonly log = new Logger('Decisions');

  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  // ------------------------------------------------------------------ reads

  async list(ctx: AuthCtx, f: { status?: string; q?: string; filter?: string; element?: string; limit?: number; offset?: number }) {
    const limit = clampInt(f.limit, 50, 1, 200);
    const offset = clampInt(f.offset, 0, 0, 100000);
    return this.db.tx(ctx, async (q) => {
      const where: string[] = [];
      const params: unknown[] = [];
      if (f.status) {
        params.push(f.status);
        where.push(`d.status = $${params.length}`);
      }
      if (f.q) {
        params.push(`%${str(f.q, 100).toLowerCase()}%`);
        where.push(`(lower(d.title) like $${params.length} or lower(d.decision) like $${params.length} or ('ADR-' || lpad(d.number::text, 4, '0')) ilike $${params.length})`);
      }
      if (f.filter === 'due') where.push("d.revisit_date <= current_date and d.status in ('approved','implemented','verified')");
      if (f.filter === 'mine') {
        params.push(ctx.userId);
        where.push(`d.created_by = $${params.length}`);
      }
      if (f.filter === 'structural') where.push('d.structural');
      if (f.filter === 'review') where.push("d.status = 'in_review'");
      if (f.element && isUuid(f.element)) {
        params.push(f.element);
        where.push(`exists (select 1 from decision_elements e where e.decision_id = d.id and e.object_id = $${params.length})`);
      }
      const w = where.length ? `where ${where.join(' and ')}` : '';
      const total = Number((await q.query(`select count(*)::int as n ${FROM} ${w}`, params)).rows[0].n);
      const rows = (await q.query(`select ${COLS}, (select count(*)::int from decision_elements e where e.decision_id = d.id) as "elementCount" ${FROM} ${w} order by d.number desc limit ${limit} offset ${offset}`, params)).rows;
      return { total, rows: rows.map((r: any) => ({ ...r, code: this.code(r.number) })) };
    });
  }

  private code(n: number): string {
    return `ADR-${String(n).padStart(4, '0')}`;
  }

  async get(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('decision_not_found');
    return this.db.tx(ctx, (q) => this.detail(q, ctx, id));
  }

  private async detail(q: Q, ctx: AuthCtx, id: string) {
    const d = (await q.query(`select ${COLS} ${FROM} where d.id = $1`, [id])).rows[0];
    if (!d) throw notFound('decision_not_found');
    const elements = (await q.query('select o.id, o.name, o.name_ar as "nameAr", o.type_key as "typeKey" from decision_elements e join objects o on o.id = e.object_id where e.decision_id = $1 order by o.name', [id])).rows;
    const approvals = (await q.query('select a.user_id as "userId", u.name, a.approved_at as "approvedAt", a.comment from decision_approvals a join users u on u.id = a.user_id where a.decision_id = $1 order by a.approved_at', [id])).rows;
    const events = (await q.query('select id, action, from_state as "fromState", to_state as "toState", actor_name as "actorName", note, at from decision_events where decision_id = $1 order by at', [id])).rows;
    const supersedes = (await q.query('select id, number, title from decisions where superseded_by = $1 order by number', [id])).rows.map((r: any) => ({ ...r, code: this.code(r.number) }));
    const replacedBy = d.supersededBy ? (await q.query('select id, number, title from decisions where id = $1', [d.supersededBy])).rows[0] : null;
    const input: DecisionInput = { ...d, elementIds: elements.map((e: any) => e.id) };
    return {
      ...d,
      code: this.code(d.number),
      elements,
      approvals,
      events,
      supersedes,
      replacedBy: replacedBy ? { ...replacedBy, code: this.code(replacedBy.number) } : null,
      required: d.structural ? APPROVALS_REQUIRED.structural : APPROVALS_REQUIRED.other,
      checks: checkDecision(input, today()),
      sensitivity: sensitivity(d.criteria ?? [], d.options ?? []),
      can: this.abilities(ctx, d, approvals),
    };
  }

  /** What the caller may do with this decision now (the web page shows only these buttons; the API checks again). */
  private abilities(ctx: AuthCtx, d: any, approvals: any[]) {
    const own = d.createdBy === ctx.userId;
    const writer = can(ctx.role, 'decision.write');
    const reviewer = can(ctx.role, 'changeset.review');
    const admin = ctx.role === 'administrator';
    return {
      edit: d.status === 'draft' && writer && (own || admin),
      submit: d.status === 'draft' && writer && (own || admin),
      return: d.status === 'in_review' && reviewer && !own,
      approve: d.status === 'in_review' && reviewer && !own && !approvals.some((a) => a.userId === ctx.userId),
      reject: d.status === 'in_review' && reviewer && !own,
      implement: d.status === 'approved' && writer,
      verify: d.status === 'implemented' && reviewer,
      supersede: DECISION_SUPERSEDABLE.includes(d.status) && writer,
    };
  }

  async stats(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const byStatus = Object.fromEntries((await q.query('select status, count(*)::int as n from decisions group by status')).rows.map((r: any) => [r.status, r.n]));
      const due = Number((await q.query("select count(*)::int as n from decisions where revisit_date <= current_date and status in ('approved','implemented','verified')")).rows[0].n);
      const structural = Number((await q.query('select count(*)::int as n from decisions where structural')).rows[0].n);
      return { byStatus, due, structural, total: Object.values(byStatus).reduce((a: number, b) => a + Number(b), 0) };
    });
  }

  /** The decision as a Markdown file in the usual ADR layout (REQ-AD-009). */
  async exportMarkdown(ctx: AuthCtx, id: string): Promise<{ filename: string; text: string }> {
    const d = await this.get(ctx, id);
    const opts = (d.options as DecisionOption[]).map((o, i) => `${i + 1}. **${o.name}**: ${o.description}${o.consequences ? ` Consequences: ${o.consequences}` : ''}`).join('\n');
    const crit = d.criteria as DecisionCriterion[];
    const table = crit.length
      ? `\n## Comparison\n\n| Option | ${crit.map((c) => `${c.name} (${c.weight})`).join(' | ')} | Total |\n|---|${crit.map(() => '---|').join('')}---|\n${(d.options as DecisionOption[])
          .map((o, i) => `| ${o.name} | ${(o.scores ?? []).join(' | ')} | ${d.sensitivity?.totals[i]?.total ?? ''} |`)
          .join('\n')}\n\n${d.sensitivity ? (d.sensitivity.stable ? 'The ranking survives a 20 per cent change of any weight.' : `The ranking changes when a weight shifts by 20 per cent (${d.sensitivity.flips.length} cases).`) : ''}\n`
      : '';
    const slug = String(d.title).toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'decision';
    const text = `# ${d.code}: ${d.title}

**Status:** ${d.status}  |  **Structural:** ${d.structural ? 'yes' : 'no'}  |  **ADM phase:** ${d.admPhase ?? '-'}  |  **Review by:** ${d.revisitDate ?? '-'}

## Context
${d.context}

## Options
${opts}
${table}
## Decision
${d.decision}

## Rationale
${d.rationale}

## Trade-offs
${d.tradeoffs}

## Consequences
${d.consequences}

## Characteristics affected
${(d.characteristics as string[]).join(', ')}

## Elements affected
${(d.elements as any[]).map((e) => `- ${e.name} (${e.typeKey})`).join('\n')}
`;
    return { filename: `${String(d.number).padStart(4, '0')}-${slug}.md`, text };
  }

  // ----------------------------------------------------------------- writes

  private async nextNumber(q: Q, orgId: string): Promise<number> {
    await q.query('select pg_advisory_xact_lock(hashtext($1))', [`decisions:${orgId}`]);
    return Number((await q.query('select coalesce(max(number), 0)::int + 1 as n from decisions')).rows[0].n);
  }

  private async setElements(q: Q, orgId: string, id: string, ids: string[]) {
    if (ids.length) {
      const found = Number((await q.query('select count(*)::int as n from objects where id = any($1::uuid[])', [ids])).rows[0].n);
      if (found !== ids.length) throw badRequest('element_not_found');
    }
    await q.query('delete from decision_elements where decision_id = $1', [id]);
    for (const oid of ids) await q.query('insert into decision_elements(org_id, decision_id, object_id) values ($1,$2,$3)', [orgId, id, oid]);
  }

  async create(ctx: AuthCtx, body: any) {
    const b = clean(body ?? {});
    if (!b.title || b.title.length < 3) throw badRequest('decision_title_short');
    return this.db.tx(ctx, async (q) => {
      const number = await this.nextNumber(q, ctx.orgId);
      const row = (
        await q.query(
          `insert into decisions(org_id, number, title, context, options, decision, rationale, consequences, tradeoffs, characteristics, structural, criteria, adm_phase, revisit_date, created_by)
           values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10::jsonb,$11,$12::jsonb,$13,$14,$15) returning id`,
          [ctx.orgId, number, b.title, b.context ?? '', json(b.options ?? []), b.decision ?? '', b.rationale ?? '', b.consequences ?? '', b.tradeoffs ?? '', json(b.characteristics ?? []), b.structural ?? false, json(b.criteria ?? []), b.admPhase ?? null, b.revisitDate ?? null, ctx.userId],
        )
      ).rows[0];
      await this.setElements(q, ctx.orgId, row.id, b.elementIds ?? []);
      await this.event(q, ctx, row.id, 'create', null, 'draft', null);
      await this.audit.log(q, ctx, { action: 'decision.created', entityType: 'decision', entityId: row.id, details: { number, title: b.title } });
      return this.detail(q, ctx, row.id);
    });
  }

  async update(ctx: AuthCtx, id: string, body: any) {
    if (!isUuid(id)) throw notFound('decision_not_found');
    const b = clean(body ?? {});
    return this.db.tx(ctx, async (q) => {
      const cur = (await q.query('select id, status, created_by from decisions where id = $1 for update', [id])).rows[0];
      if (!cur) throw notFound('decision_not_found');
      if (cur.status !== 'draft') throw conflict('decision_not_editable');
      if (cur.created_by !== ctx.userId && ctx.role !== 'administrator') throw forbidden('decision_not_author');
      const sets: string[] = [];
      const params: unknown[] = [id];
      const set = (col: string, v: unknown, cast = '') => {
        params.push(v);
        sets.push(`${col} = $${params.length}${cast}`);
      };
      if (b.title !== undefined) {
        if (b.title.length < 3) throw badRequest('decision_title_short');
        set('title', b.title);
      }
      if (b.context !== undefined) set('context', b.context);
      if (b.options !== undefined) set('options', json(b.options), '::jsonb');
      if (b.decision !== undefined) set('decision', b.decision);
      if (b.rationale !== undefined) set('rationale', b.rationale);
      if (b.consequences !== undefined) set('consequences', b.consequences);
      if (b.tradeoffs !== undefined) set('tradeoffs', b.tradeoffs);
      if (b.characteristics !== undefined) set('characteristics', json(b.characteristics), '::jsonb');
      if (b.structural !== undefined) set('structural', b.structural);
      if (b.criteria !== undefined) set('criteria', json(b.criteria), '::jsonb');
      if (b.admPhase !== undefined) set('adm_phase', b.admPhase);
      if (b.revisitDate !== undefined) set('revisit_date', b.revisitDate);
      if (sets.length) await q.query(`update decisions set ${sets.join(', ')}, updated_at = now() where id = $1`, params);
      if (b.elementIds !== undefined) await this.setElements(q, ctx.orgId, id, b.elementIds);
      await this.audit.log(q, ctx, { action: 'decision.updated', entityType: 'decision', entityId: id });
      return this.detail(q, ctx, id);
    });
  }

  private async event(q: Q, ctx: AuthCtx, id: string, action: string, from: string | null, to: string | null, note: string | null) {
    await q.query('insert into decision_events(org_id, decision_id, action, from_state, to_state, actor_id, actor_name, note) values ($1,$2,$3,$4,$5,$6,$7,$8)', [ctx.orgId, id, action, from, to, ctx.userId, ctx.name, note]);
  }

  private async reviewers(q: Q, orgId: string, except: string): Promise<string[]> {
    const roles = ROLES.filter((r) => can(r, 'changeset.review'));
    return (await q.query("select id from users where org_id = $1 and status = 'active' and role = any($2::text[]) and id <> $3", [orgId, roles, except])).rows.map((r: any) => r.id);
  }

  private async tell(q: Q, ctx: AuthCtx, users: string[], kind: NotificationKind, d: any, extra: Record<string, unknown> = {}) {
    await this.notifications.notify(q, ctx.orgId, users, kind, { title: d.title, code: this.code(d.number), actor: ctx.name, ...extra }, `/decisions/${d.id}`);
  }

  /** Move a decision through its lifecycle. The checks of each step are enforced here. */
  async act(ctx: AuthCtx, id: string, action: string, body: any) {
    if (!isUuid(id)) throw notFound('decision_not_found');
    if (!(action in DECISION_TRANSITIONS)) throw badRequest('invalid_action');
    const step = DECISION_TRANSITIONS[action as DecisionAction];
    const note = str(body?.note, 2000);
    return this.db.tx(ctx, async (q) => {
      const raw = (await q.query(`select ${COLS} ${FROM} where d.id = $1 for update of d`, [id])).rows[0];
      if (!raw) throw notFound('decision_not_found');
      if (raw.status !== step.from) throw conflict('decision_invalid_transition', { status: raw.status, action });
      const own = raw.createdBy === ctx.userId;
      const reviewer = can(ctx.role, 'changeset.review');
      let to = step.to;
      let pending = false;
      let warnings: string[] = [];

      if (action === 'submit') {
        if (!(own || ctx.role === 'administrator')) throw forbidden('decision_not_author');
        const elementIds = (await q.query('select object_id from decision_elements where decision_id = $1', [id])).rows.map((r: any) => r.object_id);
        const violations = checkDecision({ ...raw, elementIds }, today());
        const blocking = violations.filter((v) => v.severity === 'block');
        if (blocking.length) throw badRequest('decision_incomplete', { violations: blocking });
        warnings = violations.filter((v) => v.severity === 'warn').map((v) => v.code);
      } else if (action === 'implement') {
        if (!can(ctx.role, 'decision.write')) throw forbidden();
        if (note.length < 10) throw badRequest('decision_evidence_required');
      } else {
        // return, approve, reject and verify are review actions
        if (!reviewer) throw forbidden('decision_reviewer_required');
        if (action !== 'verify' && own) throw forbidden('decision_self_approval'); // separation of duties (VR-015)
        if ((action === 'reject' || action === 'return' || action === 'verify') && note.length < 10) throw badRequest(action === 'verify' ? 'decision_evidence_required' : 'decision_reason_required');
        if (action === 'approve') {
          if ((await q.query('select 1 from decision_approvals where decision_id = $1 and user_id = $2', [id, ctx.userId])).rows.length) throw conflict('decision_already_approved_by_you');
          await q.query('insert into decision_approvals(org_id, decision_id, user_id, comment) values ($1,$2,$3,$4)', [ctx.orgId, id, ctx.userId, note || null]);
          const have = Number((await q.query('select count(*)::int as n from decision_approvals where decision_id = $1', [id])).rows[0].n);
          const need = raw.structural ? APPROVALS_REQUIRED.structural : APPROVALS_REQUIRED.other;
          if (have < need) {
            to = 'in_review';
            pending = true;
          }
        }
      }

      if (to !== raw.status) {
        await q.query(
          `update decisions set status = $2, updated_at = now(),
             decided_at = case when $2 in ('approved','rejected') then now() else decided_at end,
             decision_reason = case when $2 in ('rejected') or $3 <> '' then $3 else decision_reason end
           where id = $1`,
          [id, to, note],
        );
      }
      if (action === 'return') await q.query('delete from decision_approvals where decision_id = $1', [id]);
      await this.event(q, ctx, id, pending ? 'approve_partial' : action, raw.status, to, note || null);
      await this.audit.log(q, ctx, { action: `decision.${action}`, entityType: 'decision', entityId: id, details: { code: this.code(raw.number), from: raw.status, to, pending } });

      // notifications
      if (action === 'submit') await this.tell(q, ctx, await this.reviewers(q, ctx.orgId, raw.createdBy), 'decision_review_requested', raw);
      if (action === 'approve' && !pending) await this.tell(q, ctx, [raw.createdBy], 'decision_approved', raw);
      if (action === 'approve' && pending) await this.tell(q, ctx, await this.reviewers(q, ctx.orgId, raw.createdBy), 'decision_review_requested', raw, { second: true });
      if (action === 'reject') await this.tell(q, ctx, [raw.createdBy], 'decision_rejected', raw, { reason: note });
      if (action === 'return') await this.tell(q, ctx, [raw.createdBy], 'decision_returned', raw, { reason: note });

      const out = await this.detail(q, ctx, id);
      return { ...out, pending, warnings };
    });
  }

  /** Replace an approved decision by a newer one. Nothing is deleted: the chain can be walked in both directions. */
  async supersede(ctx: AuthCtx, id: string, byId: string) {
    if (!isUuid(id) || !isUuid(byId)) throw notFound('decision_not_found');
    if (id === byId) throw badRequest('decision_supersede_self');
    return this.db.tx(ctx, async (q) => {
      const old = (await q.query('select id, status, number from decisions where id = $1 for update', [id])).rows[0];
      const by = (await q.query('select id, status, number from decisions where id = $1', [byId])).rows[0];
      if (!old || !by) throw notFound('decision_not_found');
      if (!DECISION_SUPERSEDABLE.includes(old.status)) throw conflict('decision_invalid_transition', { status: old.status, action: 'supersede' });
      if (!DECISION_SUPERSEDABLE.includes(by.status)) throw conflict('decision_replacement_not_approved');
      // a chain must not loop back
      let cursor = (await q.query('select superseded_by from decisions where id = $1', [byId])).rows[0]?.superseded_by;
      for (let i = 0; cursor && i < 100; i++) {
        if (cursor === id) throw conflict('decision_supersede_loop');
        cursor = (await q.query('select superseded_by from decisions where id = $1', [cursor])).rows[0]?.superseded_by;
      }
      await q.query("update decisions set status = 'superseded', superseded_by = $2, updated_at = now() where id = $1", [id, byId]);
      await this.event(q, ctx, id, 'supersede', old.status, 'superseded', `${this.code(by.number)}`);
      await this.audit.log(q, ctx, { action: 'decision.superseded', entityType: 'decision', entityId: id, details: { by: byId } });
      return this.detail(q, ctx, id);
    });
  }

  /** Tell the author and the reviewers once when the review date of an approved decision has passed (REQ-AD-008). */
  async runAlerts(orgId: string): Promise<number> {
    return this.db.tx({ orgId }, async (q) => {
      const due = (await q.query("select d.id, d.number, d.title, d.created_by from decisions d where d.revisit_date <= current_date and d.status in ('approved','implemented','verified') and d.revisit_alerted_at is null")).rows;
      for (const d of due) {
        const users = [d.created_by, ...(await this.reviewers(q, orgId, d.created_by))];
        await this.notifications.notify(q, orgId, users, 'decision_revisit_due', { title: d.title, code: this.code(d.number) }, `/decisions/${d.id}`);
        await q.query('update decisions set revisit_alerted_at = now() where id = $1', [d.id]);
        await this.audit.log(q, { orgId, userId: null, name: 'system' }, { action: 'decision.revisit_due', entityType: 'decision', entityId: d.id, details: { code: this.code(d.number) } });
      }
      if (due.length) this.log.log(`${due.length} decision(s) reached their review date`);
      return due.length;
    });
  }
}
