import * as fs from 'node:fs';
import * as path from 'node:path';

/** Repository root (works from src/ with tsx and from dist/ after tsc). */
function findRoot(): string {
  let dir = __dirname;
  for (let i = 0; i < 8; i++) {
    const pkg = path.join(dir, 'package.json');
    if (fs.existsSync(pkg)) {
      try {
        if (JSON.parse(fs.readFileSync(pkg, 'utf8')).name === 'atlas') return dir;
      } catch {
        /* ignore */
      }
    }
    dir = path.dirname(dir);
  }
  return process.cwd();
}

export interface AppConfig {
  root: string;
  dataDir: string;
  databaseUrl?: string;
  port: number;
  webOrigin: string;
  defaultOrgSlug: string;
  usersFile: string;
  /** Maximum JSON body size in bytes. */
  bodyLimit: number;
  sessionHours: number;
  /** Failed password attempts before the account is locked. */
  lockoutThreshold: number;
  lockoutMinutes: number;
  /** Requests per minute allowed from one client address. */
  rateLimitPerMinute: number;
  loginRateLimitPerMinute: number;
  seedDemoData: boolean;
  /** Scheduled maintenance (checkpoints, backups, clean-up). */
  schedulerEnabled: boolean;
  schedulerMinutes: number;
  checkpointHours: number;
  /** 0 turns scheduled backups off. */
  backupHours: number;
  backupKeep: number;
  /** Language model used to review project requests (Ollama-compatible chat API). */
  aiEnabled: boolean;
  aiUrl: string;
  aiModel: string;
  aiKey?: string;
  aiTimeoutMs: number;
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const root = findRoot();
  const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);
  return {
    root,
    dataDir: process.env.ATLAS_DATA_DIR ?? path.join(root, 'data'),
    databaseUrl: process.env.DATABASE_URL || undefined,
    port: num(process.env.API_PORT, 4000),
    webOrigin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
    defaultOrgSlug: process.env.ATLAS_DEFAULT_ORG ?? 'DTE661',
    usersFile: process.env.ATLAS_USERS_FILE ?? path.join(root, 'private', 'users.xlsx'),
    bodyLimit: num(process.env.ATLAS_BODY_LIMIT, 1024 * 1024),
    sessionHours: num(process.env.ATLAS_SESSION_HOURS, 12),
    lockoutThreshold: num(process.env.ATLAS_LOCKOUT_THRESHOLD, 5),
    lockoutMinutes: num(process.env.ATLAS_LOCKOUT_MINUTES, 15),
    rateLimitPerMinute: num(process.env.ATLAS_RATE_LIMIT, 600),
    loginRateLimitPerMinute: num(process.env.ATLAS_LOGIN_RATE_LIMIT, 10),
    seedDemoData: process.env.ATLAS_SEED_DEMO !== 'false',
    schedulerEnabled: process.env.ATLAS_SCHEDULER !== 'off',
    schedulerMinutes: num(process.env.ATLAS_SCHEDULER_MINUTES, 15),
    checkpointHours: num(process.env.ATLAS_CHECKPOINT_HOURS, 24),
    backupHours: num(process.env.ATLAS_BACKUP_HOURS, 24),
    backupKeep: num(process.env.ATLAS_BACKUP_KEEP, 7),
    aiEnabled: Boolean(process.env.ATLAS_AI_KEY || process.env.ATLAS_AI_URL),
    aiUrl: (process.env.ATLAS_AI_URL ?? 'https://ollama.com').replace(/\/+$/, ''),
    aiModel: process.env.ATLAS_AI_MODEL ?? 'gemma4:31b',
    aiKey: process.env.ATLAS_AI_KEY || undefined,
    aiTimeoutMs: num(process.env.ATLAS_AI_TIMEOUT_MS, 45000),
    ...overrides,
  };
}

export const CONFIG = Symbol('CONFIG');
