import 'reflect-metadata';
import * as fs from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { buildModule } from './app.module';
import { loadConfig } from './config';
import { DbService } from './db/db.service';
import { LicensesService } from './licenses/licenses.service';
import type { AuthCtx } from './common/auth-context';

/**
 * `npm run import:licenses -w @bunyan/api -- <file.csv> [--apply]`
 * Loads licences from a CSV file into the licence table, through the licence service (so keys are encrypted).
 * Without --apply it only checks the file and prints what it would do. Rows already in the table (same name and vendor) are skipped.
 * Columns (first row is the header): #, name, vendor, type, secret key, seats, cost per payment, next payment, start, expiry.
 * The key is never printed. Stop the server before applying: the local database is used by one process at a time.
 */

const TYPES: Record<string, 'application' | 'database' | 'server' | 'other'> = { 'تطبيق': 'application', 'قاعدة بيانات': 'database', 'خادم': 'server', 'سيرفر': 'server', 'أخرى': 'other', application: 'application', database: 'database', server: 'server' };

/** CSV text to rows: quoted fields, doubled quotes and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') (row.push(cell), (cell = ''));
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}

const realDate = (s: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export interface Parsed {
  line: number;
  input: Record<string, unknown>;
  problems: string[];
  notes: string[];
}

export function parseLicenses(text: string, today = new Date().toISOString().slice(0, 10)): Parsed[] {
  const [, ...data] = parseCsv(text);
  const out: Parsed[] = [];
  const seenKeys = new Map<string, number>();
  data.forEach((r, i) => {
    const line = i + 2;
    const [, name, vendor, type, key, seatsRaw, costRaw, nextPay, start, expiry] = r.map((x) => (x ?? '').trim());
    const problems: string[] = [];
    const notes: string[] = [];
    if (!name) problems.push('اسم النظام فارغ');
    const assetType = TYPES[type];
    if (!assetType) problems.push(`نوع غير معروف: "${type}"`);
    const seats = Number(seatsRaw.replace(/[,٬\s]/g, ''));
    if (!Number.isInteger(seats) || seats < 0) problems.push(`عدد المقاعد غير صحيح: "${seatsRaw}"`);
    const cost = Number(costRaw.replace(/[$,٬\s]/g, ''));
    if (!Number.isFinite(cost) || cost < 0) problems.push(`التكلفة غير صحيحة: "${costRaw}"`);
    for (const [label, v] of [['الدفعة القادمة', nextPay], ['تاريخ البدء', start], ['تاريخ الانتهاء', expiry]] as const) if (!realDate(v)) problems.push(`${label} ليس تاريخاً صحيحاً (YYYY-MM-DD): "${v}"`);
    if (realDate(start) && realDate(expiry) && expiry < start) problems.push('تاريخ الانتهاء قبل تاريخ البدء');
    // not errors of the file format, but things the owner of the data should look at
    if (realDate(nextPay) && realDate(expiry) && nextPay > expiry) notes.push(`الدفعة القادمة (${nextPay}) بعد تاريخ الانتهاء (${expiry})`);
    if (realDate(nextPay) && realDate(start) && nextPay < start) notes.push(`الدفعة القادمة (${nextPay}) قبل تاريخ البدء (${start})`);
    if (realDate(nextPay) && nextPay < today) notes.push(`الدفعة القادمة (${nextPay}) في الماضي`);
    if (realDate(expiry) && expiry < today) notes.push(`الرخصة منتهية (${expiry})`);
    if (key) {
      if (seenKeys.has(key)) problems.push(`المفتاح السري مكرر مع السطر ${seenKeys.get(key)}`);
      else seenKeys.set(key, line);
    } else notes.push('لا يوجد مفتاح سري');
    const currency = /\$/.test(costRaw) ? 'USD' : '';
    out.push({
      line,
      problems,
      notes,
      input: {
        name,
        vendor: vendor || null,
        kind: 'license',
        assetType,
        licenseKey: key || undefined,
        seats,
        cost,
        billingCycle: 'yearly', // the column is "cost per payment (yearly)"
        startDate: start,
        expiryDate: expiry,
        nextPaymentDate: nextPay,
        autoRenew: false,
        notes: currency === 'USD' ? 'التكلفة بالدولار الأمريكي (USD) لكل دفعة سنوية.' : null,
      },
    });
  });
  return out;
}

async function main() {
  const file = process.argv[2];
  const apply = process.argv.includes('--apply');
  if (!file || !fs.existsSync(file)) throw new Error('usage: import:licenses <file.csv> [--apply]');
  const rows = parseLicenses(fs.readFileSync(file, 'utf8'));
  const bad = rows.filter((r) => r.problems.length);
  // eslint-disable-next-line no-console
  console.log(`rows in the file: ${rows.length}; with errors: ${bad.length}`);
  for (const r of rows) {
    for (const p of r.problems) console.log(`  ERROR line ${r.line} (${r.input.name}): ${p}`); // eslint-disable-line no-console
    for (const n of r.notes) console.log(`  NOTE  line ${r.line} (${r.input.name}): ${n}`); // eslint-disable-line no-console
  }
  if (bad.length) {
    console.log('Nothing was loaded: fix the rows with errors first.'); // eslint-disable-line no-console
    process.exitCode = 1;
    return;
  }
  if (!apply) {
    console.log('Dry run: nothing was loaded. Add --apply to load.'); // eslint-disable-line no-console
    return;
  }
  const app = await NestFactory.createApplicationContext(buildModule(loadConfig()), { logger: ['warn', 'error'] });
  try {
    const db = app.get(DbService);
    await db.init();
    const licenses = app.get(LicensesService);
    const who = await db.owner(async (q) => (await q.query("select u.id, u.org_id, u.username, u.name from users u where u.role = 'administrator' order by (u.username = 'tariq') desc, u.created_at limit 1")).rows[0]);
    if (!who) throw new Error('no administrator account found');
    const ctx: AuthCtx = { orgId: who.org_id, userId: who.id, username: who.username, name: who.name, role: 'administrator', scope: 'write' };
    let added = 0;
    let skipped = 0;
    for (const r of rows) {
      const exists = await db.owner(async (q) => (await q.query('select 1 from licenses where lower(name) = lower($1) and lower(coalesce(vendor, $2)) = lower($2) and org_id = $3', [r.input.name, r.input.vendor ?? '', who.org_id])).rows.length > 0);
      if (exists) {
        skipped++;
        console.log(`  already there: ${r.input.name}`); // eslint-disable-line no-console
        continue;
      }
      await licenses.create(ctx, r.input as any);
      added++;
    }
    console.log(`loaded: ${added}; already there (skipped): ${skipped}`); // eslint-disable-line no-console
  } finally {
    await app.close();
  }
}

if (require.main === module) {
  main().catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  });
}
