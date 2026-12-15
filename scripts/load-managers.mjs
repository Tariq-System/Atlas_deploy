// Loads the people who manage the units into the users file.
// Usage: node scripts/load-managers.mjs [private/users.xlsx] [private/managers.json]
// private/managers.json (kept out of Git) is { managers: [{ username, name, role, manages }], drop: [usernames] }:
//  - name is written "English name (الاسم العربي), title": the interface shows the English or the Arabic part by language;
//  - manages is the key of the unit the person manages (column "manages" of the users file);
//  - drop lists the position accounts ("مدير ...") that the named people replace.
// Username rule (agreed): the first name in English; when two people share it, "_" and the first letter of the father's name,
// then the first two letters, then the first letter of the family name too. Password: the demonstration password "123".
// The office staff get the same title format. A copy of the file is kept next to it first. Nothing secret is printed.
// WARNING: "123" is a demonstration password: do not expose these accounts on the internet with it.
import { copyFileSync, readFileSync } from 'node:fs';
import ExcelJS from 'exceljs';

const file = process.argv[2] || 'private/users.xlsx';
const list = JSON.parse(readFileSync(process.argv[3] || 'private/managers.json', 'utf8'));
const DEMO_PASSWORD = '123';

copyFileSync(file, file.replace(/\.xlsx$/, '.before-managers.xlsx'));
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);
const ws = wb.worksheets[0];
const col = new Map();
ws.getRow(1).eachCell((c, i) => col.set(String(c.value ?? '').trim().toLowerCase(), i));
for (const need of ['username', 'name', 'role', 'password']) if (!col.has(need)) throw new Error(`missing column ${need}`);
if (!col.has('manages')) {
  const next = Math.max(...col.values()) + 1;
  ws.getRow(1).getCell(next).value = 'manages';
  col.set('manages', next);
}
const cell = (r, k) => r.getCell(col.get(k));
const user = (r) => String(cell(r, 'username').value ?? '').trim().toLowerCase();

// 1) the position accounts that the named people replace
const drop = new Set(list.drop.map((u) => u.toLowerCase()));
const toDelete = [];
ws.eachRow((r, n) => {
  if (n > 1 && drop.has(user(r))) toDelete.push(n);
});
for (const n of toDelete.reverse()) ws.spliceRows(n, 1);

// 2) the people
const rowOf = new Map();
ws.eachRow((r, n) => {
  if (n > 1) rowOf.set(user(r), r);
});
let added = 0;
for (const m of list.managers) {
  let r = rowOf.get(m.username.toLowerCase());
  if (!r) {
    r = ws.addRow([]);
    cell(r, 'username').value = m.username;
    added++;
  }
  cell(r, 'name').value = m.name;
  cell(r, 'role').value = m.role;
  cell(r, 'password').value = DEMO_PASSWORD;
  cell(r, 'manages').value = m.manages;
}

// 3) the office staff: the same name format
const src = readFileSync('apps/api/src/seed/org-ea-staff.ts', 'utf8');
let renamed = 0;
for (const m of src.matchAll(/\{ user: '([^']+)', ar: '([^']+)', en: '([^']+)' \}/g)) {
  const r = rowOf.get(m[1].toLowerCase());
  if (r) {
    cell(r, 'name').value = `${m[3]} (${m[2]}), Enterprise Architect`;
    renamed++;
  }
}
await wb.xlsx.writeFile(file);
console.log(`position accounts removed: ${toDelete.length}; people added: ${added}, updated: ${list.managers.length - added}; office staff renamed: ${renamed}`);
