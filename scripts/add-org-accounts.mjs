// Adds one account for every organization unit (departments and deputies) to the users file.
// Usage: node scripts/add-org-accounts.mjs [path/to/users.xlsx]
// - reads usernames and names from apps/api/src/seed/org-structure.ts
// - skips usernames that already exist
// - writes a random password per new account into the file only (nothing is printed)
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import ExcelJS from 'exceljs';

const file = process.argv[2] || 'private/users.xlsx';
const src = readFileSync('apps/api/src/seed/org-structure.ts', 'utf8');
const units = [...src.matchAll(/ar: "([^"]*)", en: "[^"]*", kind: "[^"]*", user: (?:"([^"]*)"|null)/g)]
  .map((m) => ({ name: m[1], username: m[2] }))
  .filter((u) => u.username);

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);
const ws = wb.worksheets[0];
const header = new Map();
ws.getRow(1).eachCell((c, i) => header.set(String(c.value ?? '').trim().toLowerCase(), i));
for (const need of ['username', 'name', 'role', 'password']) if (!header.has(need)) throw new Error(`missing column ${need}`);
const existing = new Set();
ws.eachRow((r, n) => {
  if (n > 1) existing.add(String(r.getCell(header.get('username')).value ?? '').trim().toLowerCase());
});
const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const password = () => Array.from(randomBytes(14), (b) => alphabet[b % alphabet.length]).join('');
let added = 0;
for (const u of units) {
  if (existing.has(u.username.toLowerCase())) continue;
  const row = ws.addRow([]);
  row.getCell(header.get('username')).value = u.username;
  row.getCell(header.get('name')).value = u.name;
  row.getCell(header.get('role')).value = 'Contributor';
  row.getCell(header.get('password')).value = password();
  added++;
}
await wb.xlsx.writeFile(file);
console.log(`accounts added: ${added}, already present: ${units.length - added}`);
