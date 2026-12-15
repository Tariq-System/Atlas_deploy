import { Injectable } from '@nestjs/common';
import { AuthCtx } from '../common/auth-context';
import { DbService } from '../db/db.service';

export interface Kpi {
  key: string;
  value: number | null;
  /** Items the figure is computed from; with none, the value is null and the indicator is not judged. */
  sample: number;
  unit: 'percent' | 'days' | 'count';
  target: number;
  /** `min`: the value must reach the target; `max`: it must not exceed it. */
  rule: 'min' | 'max';
  met: boolean | null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Indicators of the Enterprise Architecture Office, computed from the data of the platform (never typed in). They follow the
 * indicators of the office methodology (section 4.3): decision approval cycle, requests handled in a full cycle, freshness of
 * the assets, and ownership. Targets are the acceptable levels the methodology gives.
 */
@Injectable()
export class KpisService {
  constructor(private readonly db: DbService) {}

  async list(ctx: AuthCtx): Promise<{ generatedAt: string; kpis: Kpi[] }> {
    return this.db.tx(ctx, async (q) => {
      const n = async (sql: string) => Number((await q.query(sql)).rows[0].n ?? 0);
      const make = (key: string, value: number | null, sample: number, unit: Kpi['unit'], target: number, rule: Kpi['rule']): Kpi => ({
        key,
        value,
        sample,
        unit,
        target,
        rule,
        met: value === null ? null : rule === 'min' ? value >= target : value <= target,
      });

      // 1) decision cycle: from sending a decision for review to its approval, in working days (calendar days x 5/7)
      const cyc = (
        await q.query(
          `select count(*)::int as n, avg(extract(epoch from (d.decided_at - s.at)) / 86400.0) as days
           from decisions d join lateral (select min(at) as at from decision_events e where e.decision_id = d.id and e.action = 'submit') s on true
           where d.decided_at is not null and s.at is not null and d.status in ('approved','implemented','verified','superseded')`,
        )
      ).rows[0];
      const cycleDays = cyc.n ? round1(Number(cyc.days) * (5 / 7)) : null;

      // 2) requests handled in a full cycle: those with a decision (approved or rejected) among all requests
      const reqTotal = await n('select count(*)::int as n from project_requests');
      const reqClosed = await n("select count(*)::int as n from project_requests where status in ('approved','rejected','final_rejected')");

      // 3) freshness of the assets: elements updated in the last 12 months
      const objTotal = await n("select count(*)::int as n from objects where status = 'active'");
      const objFresh = await n("select count(*)::int as n from objects where status = 'active' and updated_at >= now() - interval '365 days'");

      // 4) ownership: elements with a named owner
      const objOwned = await n("select count(*)::int as n from objects where status = 'active' and coalesce(attributes->>'owner','') <> ''");

      // 5) decisions that reached their review date
      const due = await n("select count(*)::int as n from decisions where revisit_date <= current_date and status in ('approved','implemented','verified')");
      const decTotal = await n("select count(*)::int as n from decisions where status in ('approved','implemented','verified')");

      return {
        generatedAt: new Date().toISOString(),
        kpis: [
          make('decisionCycle', cycleDays, cyc.n, 'days', 15, 'max'),
          make('requestsClosed', reqTotal ? round1((100 * reqClosed) / reqTotal) : null, reqTotal, 'percent', 90, 'min'),
          make('assetFreshness', objTotal ? round1((100 * objFresh) / objTotal) : null, objTotal, 'percent', 80, 'min'),
          make('ownerCoverage', objTotal ? round1((100 * objOwned) / objTotal) : null, objTotal, 'percent', 95, 'min'),
          make('decisionsDue', decTotal ? due : null, decTotal, 'count', 0, 'max'),
        ],
      };
    });
  }
}
