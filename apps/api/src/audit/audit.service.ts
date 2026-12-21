import { Injectable } from '@nestjs/common';
import { badRequest, conflict, notFound } from '../errors';
import { Actor } from '../common/auth-context';
import { DbService, Q, json } from '../db/db.service';
import { CryptoService } from '../security/crypto.service';
import { describeChange } from './change-record';

export interface AuditEntry {
  action: string;
  entityType?: string;
  entityId?: string;
  result?: 'success' | 'failure' | 'denied';
  details?: Record<string, unknown>;
}

export interface AuditFilters {
  from?: string;
  to?: string;
  actor?: string;
  action?: string;
  entityType?: string;
  result?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

export const AUDIT_EXPORT_LIMIT = 100_000;

const AUDIT_COLS =
  'org_id, seq::int as seq, id, ts, actor_id, actor_name, action, entity_type, entity_id, result, details, ip, prev_hash, hash';

@Injectable()
export class AuditService {
  constructor(
    private readonly db: DbService,
    private readonly crypto: CryptoService,
  ) {}

  /**
   * Append an entry inside the caller's transaction. Sequence number, previous hash and hash are
   * computed by a database trigger, so the application cannot influence the chain.
   */
  async log(q: Q, actor: Actor, entry: AuditEntry): Promise<void> {
    await q.query(
      `insert into audit_log(org_id, seq, actor_id, actor_name, action, entity_type, entity_id, result, details, ip, prev_hash, hash)
       values ($1, 0, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, '', '')`,
      [
        actor.orgId,
        actor.userId ?? null,
        actor.name ?? null,
        entry.action,
        entry.entityType ?? null,
        entry.entityId ?? null,
        entry.result ?? 'success',
        json(entry.details ?? {}),
        actor.ip ?? null,
      ],
    );
    // the change log: one record for every action that changes the system, written in the same transaction
    const rec = describeChange(entry, !!actor.userId);
    if (rec) {
      await q.query(
        `insert into change_records(org_id, action, title, title_en, status, source, author_id, author_name, entity_type, entity_id, changes)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)`,
        [actor.orgId, rec.action, rec.title, rec.titleEn, rec.status, rec.source, actor.userId ?? null, actor.name ?? null, entry.entityType ?? null, entry.entityId ?? null, json(entry.details ?? {})],
      );
    }
  }

  /** Append an entry in its own transaction (used for failures that must be recorded even if the request rolls back). */
  async logStandalone(actor: Actor, entry: AuditEntry): Promise<void> {
    await this.db.tx({ orgId: actor.orgId }, (q) => this.log(q, actor, entry));
  }

  private where(orgId: string, f: AuditFilters): { sql: string; params: any[] } {
    const params: any[] = [orgId];
    const parts = ['org_id = $1'];
    const add = (sql: string, v: any) => {
      params.push(v);
      parts.push(sql.split('?').join(`$${params.length}`));
    };
    if (f.from) add('ts >= ?::timestamptz', f.from);
    if (f.to) add("ts < (?::date + interval '1 day')", f.to);
    if (f.actor) add('actor_name ilike ?', `%${f.actor}%`);
    if (f.action) add('action = ?', f.action);
    if (f.entityType) add('entity_type = ?', f.entityType);
    if (f.result) add('result = ?', f.result);
    if (f.q) add("(action ilike ? or coalesce(entity_type,'') ilike ? or coalesce(entity_id,'') ilike ? or details::text ilike ?)", `%${f.q}%`);
    return { sql: parts.join(' and '), params };
  }

  async list(orgId: string, f: AuditFilters) {
    const limit = Math.min(Math.max(f.limit ?? 50, 1), 200);
    const offset = Math.max(f.offset ?? 0, 0);
    return this.db.tx({ orgId }, async (q) => {
      const w = this.where(orgId, f);
      const sql = w.sql;
      const total = await q.query<{ n: number }>(`select count(*)::int as n from audit_log where ${sql}`, w.params);
      const rows = await q.query(
        `select ${AUDIT_COLS} from audit_log where ${sql} order by seq desc limit ${limit} offset ${offset}`,
        w.params,
      );
      return { total: total.rows[0].n, rows: rows.rows };
    });
  }

  /** The change log: the records of every action that changed the system, newest first. */
  async changeLog(orgId: string, f: { status?: string; source?: string; q?: string; limit?: number; offset?: number }) {
    const limit = Math.min(Math.max(f.limit || 25, 1), 100);
    const offset = Math.max(f.offset || 0, 0);
    return this.db.tx({ orgId }, async (q) => {
      const params: any[] = [];
      const parts = ['true'];
      const add = (sql: string, v: any) => {
        params.push(v);
        parts.push(sql.split('?').join(`$${params.length}`));
      };
      if (f.status) add('status = ?', f.status);
      if (f.source) add('source = ?', f.source);
      if (f.q) add("(title ilike ? or title_en ilike ? or coalesce(author_name,'') ilike ? or ('CR-' || lpad(number::text, 6, '0')) ilike ?)", `%${f.q}%`);
      const where = parts.join(' and ');
      const total = (await q.query(`select count(*)::int as n from change_records where ${where}`, params)).rows[0].n;
      const rows = (
        await q.query(
          `select id, number, action, title, title_en as "titleEn", status, source, author_id as "authorId", author_name as "authorName", entity_type as "entityType", entity_id as "entityId", changes, created_at as "createdAt"
           from change_records where ${where} order by number desc limit ${limit} offset ${offset}`,
          params,
        )
      ).rows.map((r) => ({ ...r, number: Number(r.number), code: `CR-${String(r.number).padStart(6, '0')}` }));
      return { total, rows };
    });
  }

  async distinctActions(orgId: string): Promise<string[]> {
    return this.db.tx({ orgId }, async (q) => (await q.query('select distinct action from audit_log order by action')).rows.map((r) => r.action));
  }

  /** CSV export of the filtered log, capped at AUDIT_EXPORT_LIMIT entries. */
  async exportCsv(orgId: string, f: AuditFilters): Promise<{ csv: string; count: number; truncated: boolean }> {
    return this.db.tx({ orgId }, async (q) => {
      const w = this.where(orgId, f);
      const rows = await q.query(
        `select ${AUDIT_COLS} from audit_log where ${w.sql} order by seq asc limit ${AUDIT_EXPORT_LIMIT + 1}`,
        w.params,
      );
      const truncated = rows.rows.length > AUDIT_EXPORT_LIMIT;
      const data = truncated ? rows.rows.slice(0, AUDIT_EXPORT_LIMIT) : rows.rows;
      const esc = (v: unknown) => {
        let s = v === null || v === undefined ? '' : typeof v === 'object' && !(v instanceof Date) ? JSON.stringify(v) : String(v instanceof Date ? v.toISOString() : v);
        if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // neutralise spreadsheet formulas
        return `"${s.replace(/"/g, '""')}"`;
      };
      const header = ['seq', 'time', 'actor', 'action', 'entity_type', 'entity_id', 'result', 'details', 'ip', 'prev_hash', 'hash'];
      const lines = [header.join(',')];
      for (const r of data) {
        lines.push([r.seq, r.ts, r.actor_name, r.action, r.entity_type, r.entity_id, r.result, r.details, r.ip, r.prev_hash, r.hash].map(esc).join(','));
      }
      return { csv: '﻿' + lines.join('\r\n') + '\r\n', count: data.length, truncated };
    });
  }

  /**
   * Verify the whole hash chain: every row must hash to its stored value, point to the hash of the
   * previous row and have the next sequence number. Signed checkpoints are verified as well, which
   * also detects deletion of the newest entries.
   */
  async verify(orgId: string) {
    return this.db.tx({ orgId }, async (q) => {
      const head = await q.query<{ seq: number; hash: string; n: number }>(
        'select seq::int as seq, hash, (select count(*)::int from audit_log) as n from audit_log order by seq desc limit 1',
      );
      const bad = await q.query<{ seq: number; reason: string }>(
        `with ordered as (
           select *, lag(hash) over (order by seq) as prior_hash, lag(seq) over (order by seq) as prior_seq from audit_log
         )
         select seq::int as seq,
           case
             when hash <> audit_row_hash(org_id, seq, ts, actor_id, actor_name, action, entity_type, entity_id, result, details, prev_hash) then 'content_modified'
             when prev_hash <> coalesce(prior_hash, repeat('0', 64)) then 'chain_broken'
             else 'sequence_gap'
           end as reason
         from ordered
         where hash <> audit_row_hash(org_id, seq, ts, actor_id, actor_name, action, entity_type, entity_id, result, details, prev_hash)
            or prev_hash <> coalesce(prior_hash, repeat('0', 64))
            or seq <> coalesce(prior_seq, 0) + 1
         order by seq limit 1`,
      );
      const cps = await q.query<any>(
        `select c.id, c.seq::int as seq, c.hash, c.signed_at, c.signature, c.key_id, r.reason as retired_reason
         from audit_checkpoints c left join audit_checkpoint_retirements r on r.checkpoint_id = c.id order by c.seq`,
      );
      const checkpoints: any[] = [];
      for (const c of cps.rows) {
        const row = await q.query<{ hash: string }>('select hash from audit_log where seq = $1', [c.seq]);
        const message = this.checkpointMessage(orgId, c.seq, c.hash);
        const signatureOk = this.crypto.verify(message, c.signature);
        const matchesChain = row.rows[0]?.hash === c.hash;
        // a checkpoint that matches the chain but whose signature no longer verifies can be retired by an auditor;
        // one that disagrees with the chain is evidence of tampering and never can
        const status = c.retired_reason ? 'retired' : !matchesChain ? 'chain_mismatch' : !signatureOk ? 'bad_signature' : 'ok';
        checkpoints.push({ id: c.id, seq: c.seq, signedAt: c.signed_at, keyId: c.key_id, signatureOk, matchesChain, status, retiredReason: c.retired_reason ?? null });
      }
      const chainOk = bad.rows.length === 0;
      const failing = checkpoints.filter((c) => c.status === 'chain_mismatch' || c.status === 'bad_signature');
      const checkpointsOk = failing.length === 0;
      const live = checkpoints.filter((c) => c.status !== 'retired');
      const last = live.length ? live[live.length - 1] : null;
      const firstBadCheckpoint = failing[0] ?? null;
      return {
        ok: chainOk && checkpointsOk,
        chainOk,
        checkpointsOk,
        entries: head.rows[0]?.n ?? 0,
        headSeq: head.rows[0]?.seq ?? 0,
        headHash: head.rows[0]?.hash ?? null,
        firstBadSeq: bad.rows[0]?.seq ?? firstBadCheckpoint?.seq ?? null,
        firstBadCheckpointId: bad.rows[0] ? null : firstBadCheckpoint?.id ?? null,
        reason: bad.rows[0]?.reason ?? (checkpointsOk ? null : firstBadCheckpoint?.status === 'chain_mismatch' ? 'checkpoint_mismatch' : 'checkpoint_signature'),
        checkpoints,
        lastCheckpoint: last,
        verifiedAt: new Date().toISOString(),
      };
    });
  }

  /**
   * Retire a checkpoint whose signature does not verify although it matches the chain. The chain itself must be intact
   * and a later checkpoint must verify, so the log stays anchored. The retirement and its reason are written to the log.
   */
  async retireCheckpoint(actor: Actor & { userId: string }, id: string, reason: string) {
    const why = (reason ?? '').trim();
    if (why.length < 10) throw badRequest('reason_required');
    const v = await this.verify(actor.orgId);
    if (!v.chainOk) throw conflict('chain_not_intact');
    const target = v.checkpoints.find((c: any) => c.id === id);
    if (!target) throw notFound();
    if (target.status !== 'bad_signature') throw conflict('checkpoint_not_retirable');
    if (!v.checkpoints.some((c: any) => c.status === 'ok' && c.seq > target.seq)) throw conflict('no_later_checkpoint');
    return this.db.tx({ orgId: actor.orgId }, async (q) => {
      await q.query('insert into audit_checkpoint_retirements(checkpoint_id, org_id, reason, retired_by) values ($1,$2,$3,$4)', [id, actor.orgId, why, actor.userId]);
      await this.log(q, actor, { action: 'audit.checkpoint_retired', entityType: 'audit_checkpoint', entityId: id, details: { seq: target.seq, reason: why } });
      return { ok: true, seq: target.seq };
    });
  }

  checkpointMessage(orgId: string, seq: number, hash: string): string {
    return `bunyan-audit-checkpoint|${orgId}|${seq}|${hash}`;
  }

  /** Create a signed checkpoint of the current head of the chain. */
  async createCheckpoint(actor: Actor & { userId: string }) {
    return this.db.tx({ orgId: actor.orgId }, async (q) => {
      const head = await q.query<{ seq: number; hash: string }>('select seq::int as seq, hash from audit_log order by seq desc limit 1');
      if (!head.rows[0]) return null;
      const { seq, hash } = head.rows[0];
      const signature = this.crypto.sign(this.checkpointMessage(actor.orgId, seq, hash));
      const ins = await q.query(
        'insert into audit_checkpoints(org_id, seq, hash, signature, key_id, created_by) values ($1,$2,$3,$4,$5,$6) returning id, seq::int as seq, hash, signed_at, signature, key_id',
        [actor.orgId, seq, hash, signature, this.crypto.keyId, actor.userId],
      );
      await this.log(q, actor, { action: 'audit.checkpoint_created', entityType: 'audit_checkpoint', entityId: ins.rows[0].id, details: { seq } });
      return { ...ins.rows[0], orgId: actor.orgId, publicKeyPem: this.crypto.publicKeyPem };
    });
  }

  async listCheckpoints(orgId: string) {
    return this.db.tx({ orgId }, async (q) =>
      (await q.query('select id, seq::int as seq, hash, signed_at, signature, key_id from audit_checkpoints order by seq desc')).rows.map((c) => ({
        ...c,
        orgId,
        message: this.checkpointMessage(orgId, c.seq, c.hash),
      })),
    );
  }
}
