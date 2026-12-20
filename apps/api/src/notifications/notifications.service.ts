import { Injectable } from '@nestjs/common';
import { AuthCtx } from '../common/auth-context';
import { clampInt, isUuid } from '../common/util';
import { DbService, Q, json } from '../db/db.service';
import { notFound } from '../errors';

export type NotificationKind =
  | 'approval_requested'
  | 'change_set_approved'
  | 'change_set_rejected'
  | 'change_set_returned'
  | 'change_set_applied'
  | 'change_set_stage_approved'
  | 'task_assigned'
  | 'questionnaire_assigned'
  | 'questionnaire_answered'
  | 'consult_requested'
  | 'consult_approved'
  | 'consult_returned'
  | 'consult_rejected'
  | 'request_auto_rejected'
  | 'request_auto_approved'
  | 'request_delegate_added'
  | 'license_expiring'
  | 'license_expired'
  | 'license_payment_due'
  | 'license_payment_overdue'
  | 'decision_review_requested'
  | 'decision_approved'
  | 'decision_rejected'
  | 'decision_returned'
  | 'decision_revisit_due'
  | 'change_set_overdue'
  | 'change_set_escalated'
  | 'inventory_sent'
  | 'inventory_submitted'
  | 'inventory_returned'
  | 'inventory_applied'
  | 'inventory_extended';

@Injectable()
export class NotificationsService {
  constructor(private readonly db: DbService) {}

  /** Create notifications for several users inside the caller's transaction. */
  async notify(q: Q, orgId: string, userIds: string[], kind: NotificationKind, params: Record<string, unknown>, link: string): Promise<void> {
    for (const userId of new Set(userIds)) {
      await q.query('insert into notifications(org_id, user_id, kind, params, link) values ($1,$2,$3,$4::jsonb,$5)', [orgId, userId, kind, json(params), link]);
    }
  }

  async list(ctx: AuthCtx, f: { unread?: boolean; limit?: number; offset?: number }) {
    const limit = clampInt(f.limit, 30, 1, 100);
    const offset = clampInt(f.offset, 0, 0, 100000);
    return this.db.tx(ctx, async (q) => {
      const where = `user_id = $1${f.unread ? ' and read_at is null' : ''}`;
      const total = Number((await q.query(`select count(*)::int as n from notifications where ${where}`, [ctx.userId])).rows[0].n);
      const unread = Number((await q.query('select count(*)::int as n from notifications where user_id = $1 and read_at is null', [ctx.userId])).rows[0].n);
      const rows = (
        await q.query(
          `select id, kind, params, link, read_at as "readAt", created_at as "createdAt" from notifications where ${where} order by created_at desc limit ${limit} offset ${offset}`,
          [ctx.userId],
        )
      ).rows;
      return { total, unread, rows };
    });
  }

  async unreadCount(ctx: AuthCtx): Promise<number> {
    return this.db.tx(ctx, async (q) => Number((await q.query('select count(*)::int as n from notifications where user_id = $1 and read_at is null', [ctx.userId])).rows[0].n));
  }

  async markRead(ctx: AuthCtx, id: string): Promise<void> {
    if (!isUuid(id)) throw notFound('notification_not_found');
    await this.db.tx(ctx, async (q) => {
      const r = await q.query('update notifications set read_at = coalesce(read_at, now()) where id = $1 and user_id = $2 returning id', [id, ctx.userId]);
      if (!r.rows[0]) throw notFound('notification_not_found');
    });
  }

  async markAllRead(ctx: AuthCtx): Promise<number> {
    return this.db.tx(ctx, async (q) => (await q.query('update notifications set read_at = now() where user_id = $1 and read_at is null returning id', [ctx.userId])).rows.length);
  }
}
