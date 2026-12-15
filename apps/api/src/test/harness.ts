import { INestApplication } from '@nestjs/common';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createApp } from '../bootstrap';
import { AppConfig } from '../config';
import { RateLimiter } from '../common/rate-limiter';
import { readUsersFile, SeedUser } from '../seed/seed.service';
import { DbService } from '../db/db.service';
import { Pool } from 'pg';

// the corporation's organization structure is loaded on every start; tests that do not need it keep their small fixtures
process.env.BUNYAN_ORG_STRUCTURE ??= 'off';

export const PASSWORD_FILE = path.resolve(__dirname, './fixtures/users.xlsx');

export interface Harness {
  app: INestApplication;
  url: string;
  users: SeedUser[];
  db: DbService;
  dataDir: string;
  limiter: RateLimiter;
  /** Sign in and return a client bound to the session token. */
  login(username: string, password?: string): Promise<Client>;
  close(): Promise<void>;
}

export interface Client {
  token: string;
  user: any;
  req(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<{ status: number; body: any; headers: Headers }>;
  get(path: string): Promise<{ status: number; body: any; headers: Headers }>;
  post(path: string, body?: unknown, headers?: Record<string, string>): Promise<{ status: number; body: any; headers: Headers }>;
  put(path: string, body?: unknown): Promise<{ status: number; body: any; headers: Headers }>;
  patch(path: string, body?: unknown): Promise<{ status: number; body: any; headers: Headers }>;
  del(path: string): Promise<{ status: number; body: any; headers: Headers }>;
}

export function makeClient(url: string, token: string | null, user: any = null): Client {
  const req: Client['req'] = async (method, p, body, headers = {}) => {
    const res = await fetch(url + p, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let parsed: any = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      /* not JSON */
    }
    return { status: res.status, body: parsed, headers: res.headers };
  };
  return {
    token: token ?? '',
    user,
    req,
    get: (p) => req('GET', p),
    post: (p, b, h) => req('POST', p, b ?? {}, h),
    put: (p, b) => req('PUT', p, b ?? {}),
    patch: (p, b) => req('PATCH', p, b ?? {}),
    del: (p) => req('DELETE', p),
  };
}

/**
 * With BUNYAN_TEST_DATABASE_URL set, the tests run against a real PostgreSQL server instead of the embedded
 * database: each harness gets its own temporary database, which is dropped again on close.
 */
async function prepareDatabase(): Promise<{ url?: string; drop: () => Promise<void> }> {
  const admin = process.env.BUNYAN_TEST_DATABASE_URL;
  if (!admin) return { drop: async () => undefined };
  const name = `bunyan_test_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  const pool = new Pool({ connectionString: admin });
  await pool.query(`create database ${name}`);
  await pool.end();
  const u = new URL(admin);
  u.pathname = `/${name}`;
  return {
    url: u.toString(),
    drop: async () => {
      const p = new Pool({ connectionString: admin });
      await p.query(`drop database if exists ${name} with (force)`);
      await p.end();
    },
  };
}

export async function startHarness(config: Partial<AppConfig> = {}): Promise<Harness> {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bunyan-test-'));
  const users = await readUsersFile(PASSWORD_FILE);
  const database = await prepareDatabase();
  const app = await createApp({
    memory: !database.url,
    logger: false,
    config: { dataDir, usersFile: PASSWORD_FILE, rateLimitPerMinute: 100000, loginRateLimitPerMinute: 100000, sensitiveRateLimitPerMinute: 100000, schedulerEnabled: false, mfaEnabled: true, databaseUrl: database.url, ...config },
  });
  await app.listen(0, '127.0.0.1');
  const url = (await app.getUrl()).replace('[::1]', '127.0.0.1');
  const base = url.replace(/\/$/, '');
  const h: Harness = {
    app,
    url: base,
    users,
    db: app.get(DbService),
    dataDir,
    limiter: app.get(RateLimiter),
    async login(username, password) {
      const u = users.find((x) => x.username === username);
      const res = await makeClient(base, null).post('/auth/login', { username, password: password ?? u?.password });
      if (res.status !== 200) throw new Error(`login failed for ${username}: ${res.status} ${JSON.stringify(res.body)}`);
      return makeClient(base, res.body.token, res.body.user);
    },
    async close() {
      await app.close();
      await database.drop();
      fs.rmSync(dataDir, { recursive: true, force: true });
    },
  };
  return h;
}
