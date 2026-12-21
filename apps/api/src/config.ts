import * as fs from 'node:fs';
import * as path from 'node:path';

/** Repository root (works from src/ with tsx and from dist/ after tsc). */
function findRoot(): string {
  let dir = __dirname;
  for (let i = 0; i < 8; i++) {
    const pkg = path.join(dir, 'package.json');
    if (fs.existsSync(pkg)) {
      try {
        if (JSON.parse(fs.readFileSync(pkg, 'utf8')).name === 'bunyan') return dir;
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
  /** Requests per minute and address for the sensitive routes (project submission and similar). */
  sensitiveRateLimitPerMinute: number;
  seedDemoData: boolean;
  /** Two-factor sign-in (TOTP). Off by default: the feature is kept, switched on with BUNYAN_MFA=on. */
  mfaEnabled: boolean;
  /** Scheduled maintenance (checkpoints, backups, clean-up). */
  schedulerEnabled: boolean;
  schedulerMinutes: number;
  checkpointHours: number;
  /** 0 turns scheduled backups off. */
  backupHours: number;
  backupKeep: number;
  /** Language model used to review project requests (Ollama-compatible chat API). */
  /** Usernames that may add objects, relationships and departments. `null` = every role keeps what its role allows. */
  structureEditors: string[] | null;
  aiEnabled: boolean;
  aiUrl: string;
  aiModel: string;
  aiKey?: string;
  aiTimeoutMs: number;
  /** Speech to text (Deepgram-compatible API) for the voice button of Smart create. */
  sttEnabled: boolean;
  sttUrl: string;
  sttModel: string;
  sttKey?: string;
  sttTimeoutMs: number;
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const root = findRoot();
  const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);
  return {
    root,
    dataDir: process.env.BUNYAN_DATA_DIR ?? path.join(root, 'data'),
    databaseUrl: process.env.DATABASE_URL || undefined,
    port: num(process.env.API_PORT, 4000),
    webOrigin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
    defaultOrgSlug: process.env.BUNYAN_DEFAULT_ORG ?? 'DTE661',
    usersFile: process.env.BUNYAN_USERS_FILE ?? path.join(root, 'private', 'users.xlsx'),
    bodyLimit: num(process.env.BUNYAN_BODY_LIMIT, 1024 * 1024),
    sessionHours: num(process.env.BUNYAN_SESSION_HOURS, 12),
    lockoutThreshold: num(process.env.BUNYAN_LOCKOUT_THRESHOLD, 5),
    lockoutMinutes: num(process.env.BUNYAN_LOCKOUT_MINUTES, 15),
    rateLimitPerMinute: num(process.env.BUNYAN_RATE_LIMIT, 600),
    loginRateLimitPerMinute: num(process.env.BUNYAN_LOGIN_RATE_LIMIT, 10),
    sensitiveRateLimitPerMinute: num(process.env.BUNYAN_SENSITIVE_RATE_LIMIT, 30),
    seedDemoData: process.env.BUNYAN_SEED_DEMO !== 'false',
    mfaEnabled: process.env.BUNYAN_MFA === 'on',
    schedulerEnabled: process.env.BUNYAN_SCHEDULER !== 'off',
    schedulerMinutes: num(process.env.BUNYAN_SCHEDULER_MINUTES, 15),
    checkpointHours: num(process.env.BUNYAN_CHECKPOINT_HOURS, 24),
    backupHours: num(process.env.BUNYAN_BACKUP_HOURS, 12),
    backupKeep: num(process.env.BUNYAN_BACKUP_KEEP, 14),
    structureEditors: process.env.BUNYAN_STRUCTURE_EDITORS
      ? process.env.BUNYAN_STRUCTURE_EDITORS.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)
      : process.env.BUNYAN_ORG_STRUCTURE === 'off'
        ? null
        : ['tariq', 'dawood', 'ghazi', 'theeb'],
    aiEnabled: Boolean(process.env.BUNYAN_AI_KEY || process.env.BUNYAN_AI_URL),
    aiUrl: (process.env.BUNYAN_AI_URL ?? 'https://ollama.com').replace(/\/+$/, ''),
    aiModel: process.env.BUNYAN_AI_MODEL ?? 'gemma4:31b',
    aiKey: process.env.BUNYAN_AI_KEY || undefined,
    aiTimeoutMs: num(process.env.BUNYAN_AI_TIMEOUT_MS, 45000),
    sttEnabled: Boolean(process.env.BUNYAN_STT_KEY),
    sttUrl: (process.env.BUNYAN_STT_URL ?? 'https://api.deepgram.com').replace(/\/+$/, ''),
    sttModel: process.env.BUNYAN_STT_MODEL ?? 'nova-3',
    sttKey: process.env.BUNYAN_STT_KEY || undefined,
    sttTimeoutMs: num(process.env.BUNYAN_STT_TIMEOUT_MS, 60000),
    ...overrides,
  };
}

export const CONFIG = Symbol('CONFIG');
