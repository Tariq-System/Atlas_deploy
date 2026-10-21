import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import * as crypto from 'node:crypto';
import { Observable, from } from 'rxjs';
import { DbService, json } from '../db/db.service';
import { AppError } from '../errors';

const KEY_RE = /^[A-Za-z0-9_\-:.]{8,128}$/;

/**
 * Safe request retries: a client may repeat a mutating request with the same `Idempotency-Key`.
 * The first response is stored and replayed, so a retry after a network failure cannot create duplicates.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly db: DbService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const key = req.headers['idempotency-key'];
    const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
    if (!key || !mutating || !req.auth) return next.handle();
    if (typeof key !== 'string' || !KEY_RE.test(key)) throw new AppError(400, 'invalid_idempotency_key');

    const { orgId, userId } = req.auth;
    const hash = crypto
      .createHash('sha256')
      .update(`${req.method}|${req.originalUrl}|${JSON.stringify(req.body ?? null)}`)
      .digest('hex');

    return from(
      (async () => {
        // claim the key (or find the earlier claim)
        const claimed = await this.db.tx({ orgId }, async (q) => {
          const ins = await q.query(
            `insert into idempotency_keys(org_id, user_id, key, method, path, request_hash) values ($1,$2,$3,$4,$5,$6)
             on conflict do nothing returning key`,
            [orgId, userId, key, req.method, req.path, hash],
          );
          if (ins.rows.length) return null;
          return (await q.query('select * from idempotency_keys where org_id = $1 and user_id = $2 and key = $3', [orgId, userId, key])).rows[0];
        });
        if (claimed) {
          if (claimed.request_hash !== hash) throw new AppError(422, 'idempotency_key_reused');
          if (claimed.status === null) throw new AppError(409, 'request_in_progress');
          res.setHeader('Idempotent-Replay', 'true');
          res.status(claimed.status);
          return claimed.response;
        }
        try {
          const body = await new Promise<unknown>((resolve, reject) => {
            next.handle().subscribe({ next: (v) => resolve(v), error: reject, complete: () => resolve(undefined) });
          });
          const status = res.statusCode;
          await this.db.tx({ orgId }, (q) =>
            q.query('update idempotency_keys set status = $4, response = $5::jsonb where org_id = $1 and user_id = $2 and key = $3', [orgId, userId, key, status, json(body ?? null)]),
          );
          return body;
        } catch (e) {
          // failed requests do not keep the key, so the client may retry after fixing the problem
          await this.db.tx({ orgId }, (q) => q.query('delete from idempotency_keys where org_id = $1 and user_id = $2 and key = $3 and status is null', [orgId, userId, key]));
          throw e;
        }
      })(),
    );
  }
}
