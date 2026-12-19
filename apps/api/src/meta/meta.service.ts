import { Inject, Injectable } from '@nestjs/common';
import { formatVersion } from '@bunyan/metamodel';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { AuthCtx } from '../common/auth-context';
import { AppConfig, CONFIG } from '../config';
import { DbService } from '../db/db.service';

/** The tables whose content the fingerprint covers: what people build in the platform. Sign-ins, sessions and audit entries are left out. */
export const FINGERPRINT_TABLES = ['objects', 'object_versions', 'relationships', 'diagrams', 'diagram_versions', 'decisions', 'change_sets', 'project_requests', 'request_events', 'departments', 'licenses'] as const;

/** Reads the upload counter of the platform: version.json at the root of the project, changed by `npm run version:bump` before each upload. */
export function readSystemCounter(root: string): number {
  try {
    return Math.max(0, Math.floor(Number(JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).system) || 0));
  } catch {
    return 0;
  }
}

@Injectable()
export class MetaService {
  private cache = new Map<string, { at: number; value: any }>();

  constructor(
    private readonly db: DbService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  /**
   * The versions shown in the footer and a short fingerprint of the content. Two copies of the platform (this computer and the site)
   * that show the same versions and the same fingerprint hold the same data.
   */
  async version(ctx: AuthCtx) {
    const hit = this.cache.get(ctx.orgId);
    if (hit && Date.now() - hit.at < 20_000) return hit.value;
    const { counter, fingerprint } = await this.db.tx(ctx, async (q) => {
      await q.exec("set local time zone 'UTC'");
      const dbRow = (await q.query("select value from app_meta where key = 'db_version'")).rows[0];
      const parts: string[] = [];
      for (const t of FINGERPRINT_TABLES) {
        const r = (await q.query(`select count(*)::int as n, coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '') as h from ${t} x`)).rows[0];
        parts.push(`${t}:${r.n}:${r.h}`);
      }
      const fp = (await q.query('select md5($1) as h', [parts.join('|')])).rows[0].h as string;
      return { counter: Math.max(0, Math.floor(Number(dbRow?.value) || 0)), fingerprint: fp.slice(0, 7) };
    });
    const sys = readSystemCounter(this.cfg.root);
    const value = {
      system: { n: sys, label: formatVersion(sys, 'p') },
      database: { n: counter, label: formatVersion(counter, 'd') },
      fingerprint,
    };
    this.cache.set(ctx.orgId, { at: Date.now(), value });
    return value;
  }
}
