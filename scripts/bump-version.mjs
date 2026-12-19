// Adds one to the upload counter of the platform (version.json). Run it once before each upload to GitHub:  npm run version:bump
// The footer shows the counter as v01.0.0p: the last number counts uploads (0 to 99), then the middle number goes up, and so on.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const file = join(process.cwd(), 'version.json');
const v = JSON.parse(readFileSync(file, 'utf8'));
v.system = Math.max(0, Math.floor(Number(v.system) || 0)) + 1;
writeFileSync(file, `${JSON.stringify(v, null, 2)}\n`);
const label = (n) => `v${String(Math.floor(n / 10000) + 1).padStart(2, '0')}.${Math.floor(n / 100) % 100}.${n % 100}p`;
console.log(`Platform version is now ${label(v.system)} (upload number ${v.system}).`);
