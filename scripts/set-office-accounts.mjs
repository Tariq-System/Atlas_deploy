// Adds the Enterprise Architecture Office staff to the users file (role: architect, name in Arabic) and sets the demonstration
// password "123" for them and for the department managers (role department_manager). The five original accounts are not touched.
// Usage: node scripts/set-office-accounts.mjs [path/to/users.xlsx]
// A copy of the file is kept next to it first. Nothing secret is printed.
// WARNING: "123" is a demonstration password. Do not expose these accounts on the internet with it.
import { copyFileSync, readFileSync } from 'node:fs';
import ExcelJS from 'exceljs';

const file = process.argv[2] || 'private/users.xlsx';
const DEMO_PASSWORD = '123';
const src = readFileSync('apps/api/src/seed/org-ea-staff.ts', 'utf8');
const staff = [...src.matchAll(/\{ user: '([^']+)', ar: '([^']+)', en: '([^']+)' \}/g)].map((m) => ({ user: m[1], ar: m[2] }));
if (staff.length !== 13) throw new Error(`expected 13 staff, found ${staff.length}`);

copyFileSync(file, file.replace(/\.xlsx$/, '.before-passwords.xlsx'));
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);
const ws = wb.worksheets[0];
const col = new Map();
ws.getRow(1).eachCell((c, i) => col.set(String(c.value ?? '').trim().toLowerCase(), i));
for (const need of ['username', 'name', 'role', 'password']) if (!col.has(need)) throw new Error(`missing column ${need}`);
const cell = (r, k) => r.getCell(col.get(k));
const rowOf = new Map();
ws.eachRow((r, n) => {
  if (n > 1) rowOf.set(String(cell(r, 'username').value ?? '').trim().toLowerCase(), r);
});

let added = 0;
let passwords = 0;
for (const s of staff) {
  let r = rowOf.get(s.user);
  if (!r) {
    r = ws.addRow([]);
    cell(r, 'username').value = s.user;
    added++;
  }
  cell(r, 'name').value = s.ar;
  cell(r, 'role').value = 'architect';
  cell(r, 'password').value = DEMO_PASSWORD;
  passwords++;
}
ws.eachRow((r, n) => {
  if (n > 1 && String(cell(r, 'role').value ?? '').trim().toLowerCase().startsWith('department_manager')) {
    cell(r, 'password').value = DEMO_PASSWORD;
    passwords++;
  }
});
await wb.xlsx.writeFile(file);
console.log(`office staff added: ${added}; demonstration password set on ${passwords} accounts`);
