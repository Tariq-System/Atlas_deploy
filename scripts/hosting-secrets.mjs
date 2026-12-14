#!/usr/bin/env node
/**
 * Helper for hosting setup (prints values to paste into the host's Environment settings; writes nothing).
 *   node scripts/hosting-secrets.mjs keys              new BUNYAN_MASTER_KEY and BUNYAN_BACKUP_KEY
 *   node scripts/hosting-secrets.mjs users <file.xlsx>  BUNYAN_USERS_B64 for a users file
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

const [cmd, file] = process.argv.slice(2);
if (cmd === 'keys') {
  console.log(`BUNYAN_MASTER_KEY=${randomBytes(32).toString('hex')}`);
  console.log(`BUNYAN_BACKUP_KEY=${randomBytes(32).toString('hex')}`);
  console.error('\nKeep a copy outside the host (password manager). Without them, backups and two-step seeds cannot be read.');
} else if (cmd === 'users' && file) {
  console.log(`BUNYAN_USERS_B64=${readFileSync(file).toString('base64')}`);
} else {
  console.error('usage: node scripts/hosting-secrets.mjs keys | users <file.xlsx>');
  process.exit(1);
}
