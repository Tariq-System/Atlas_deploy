// Writes the settings that make a hosted copy (Render) behave like this computer, into the file private/render-env.txt.
// The file is kept out of Git (the folder private/ is ignored). Values are NEVER printed: only the names and where they came from.
//
//   node scripts/export-render-env.mjs
//
// Then open private/render-env.txt and, on Render, go to the service, "Environment", and add or replace each line (name = value).
// Saving the environment restarts the service. Delete private/render-env.txt when you are done: it holds secrets.
//
// What is exported, and why it must be the same as here for the hosted copy to be identical:
//  - BUNYAN_MASTER_KEY                  encrypts the secrets stored in the database (two-step seeds, license keys). A copy of the database
//                                       can be read only with the key it was written with.
//  - BUNYAN_AUDIT_SIGNING_KEY_B64       signs the audit checkpoints; the copied checkpoints verify only with the same key.
//  - BUNYAN_USERS_B64                   the users file (people who are in it and not yet in the database are added at start).
//  - BUNYAN_AI_KEY / _MODEL / _URL      the language model (decisions, smart create, assistant, element help).
//  - BUNYAN_STT_KEY / _URL / _MODEL     speech to text for Smart create: the microphone button appears only when BUNYAN_STT_KEY is set.
// BUNYAN_BACKUP_KEY is not exported: local backups use a key derived from the master key, and the hosted one keeps its own.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const dataDir = process.env.BUNYAN_DATA_DIR ?? join(root, 'data');
const out = join(root, 'private', 'render-env.txt');

/** KEY=value lines of an env file. */
function parseEnv(file) {
  const vars = {};
  if (!existsSync(file)) return vars;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith('#')) vars[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return vars;
}

const lines = [];
const report = [];
const add = (name, value, source) => {
  if (!value) {
    report.push(`  missing   ${name}  (${source} not found)`);
    return;
  }
  lines.push(`${name}=${value}`);
  report.push(`  exported  ${name}  (from ${source})`);
};

const ai = parseEnv(join(root, 'private', 'ai.env'));
const file = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');

add('BUNYAN_MASTER_KEY', process.env.BUNYAN_MASTER_KEY || file(join(dataDir, 'keys', 'master.key')).trim(), process.env.BUNYAN_MASTER_KEY ? 'the environment' : 'data/keys/master.key');
const pem = file(join(dataDir, 'keys', 'audit-signing.pem'));
add('BUNYAN_AUDIT_SIGNING_KEY_B64', process.env.BUNYAN_AUDIT_SIGNING_KEY_B64 || (pem ? Buffer.from(pem, 'utf8').toString('base64') : ''), 'data/keys/audit-signing.pem');
add('BUNYAN_USERS_B64', existsSync(join(root, 'private', 'users.xlsx')) ? readFileSync(join(root, 'private', 'users.xlsx')).toString('base64') : '', 'private/users.xlsx');
for (const name of ['BUNYAN_AI_URL', 'BUNYAN_AI_MODEL', 'BUNYAN_AI_KEY', 'BUNYAN_STT_URL', 'BUNYAN_STT_MODEL', 'BUNYAN_STT_KEY']) {
  const v = ai[name] || process.env[name];
  if (v) add(name, v, ai[name] ? 'private/ai.env' : 'the environment');
  else if (name.endsWith('_KEY')) report.push(`  missing   ${name}  (not in private/ai.env)`);
}

writeFileSync(out, `# Settings for the Render service, one per line: NAME=value. Secret: delete this file after use.\n${lines.join('\n')}\n`, { mode: 0o600 });
console.log(`Wrote ${lines.length} settings to private/render-env.txt (values are not shown here):`);
console.log(report.join('\n'));
