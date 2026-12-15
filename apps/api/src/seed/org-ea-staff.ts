// The staff of the Enterprise Architecture Office. They are the advisors of the departments: a primary and a backup advisor
// for each, spread by a fixed shuffle so that the load is even and the result is the same on every start.
// Username = the first name (the rule agreed for accounts); the role is Enterprise architect.
export interface EaStaff {
  user: string;
  ar: string;
  en: string;
}

export const EA_STAFF: EaStaff[] = [
  { user: 'noura', ar: 'نورة عبد الله', en: 'Noura Abdullah' },
  { user: 'salem', ar: 'سالم محمد', en: 'Salem Mohammed' },
  { user: 'saleh', ar: 'صالح علي', en: 'Saleh Ali' },
  { user: 'mansour', ar: 'منصور سعد', en: 'Mansour Saad' },
  { user: 'abdulsalam', ar: 'عبد السلام خالد', en: 'Abdulsalam Khalid' },
  { user: 'abdullah', ar: 'عبد الله السالم', en: 'Abdullah Al-Salem' },
  { user: 'hassan', ar: 'حسن مبارك', en: 'Hassan Mubarak' },
  { user: 'jaber', ar: 'جابر أحمد', en: 'Jaber Ahmed' },
  { user: 'humoud', ar: 'حمود العلي', en: 'Humoud Al-Ali' },
  { user: 'abdulaziz', ar: 'عبد العزيز فايز', en: 'Abdulaziz Fayez' },
  { user: 'jassim', ar: 'جاسم عمر', en: 'Jassim Omar' },
  { user: 'saqr', ar: 'صقر محمد', en: 'Saqr Mohammed' },
  { user: 'abeer', ar: 'عبير علي', en: 'Abeer Ali' },
];

/** A small seeded generator, so the "random" distribution of advisors is the same on every start. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Give each unit a primary and a backup advisor. The staff are shuffled once; the primaries then run through the shuffled
 * list in turn, and the backup is the next person, so that nobody is both for the same unit and everybody carries a similar load.
 */
export function distributeAdvisors(unitKeys: string[], staff: string[] = EA_STAFF.map((s) => s.user), seed = 20261215): Map<string, { primary: string; backup: string }> {
  const rnd = mulberry32(seed);
  const order = [...staff];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const out = new Map<string, { primary: string; backup: string }>();
  unitKeys.forEach((k, i) => out.set(k, { primary: order[i % order.length], backup: order[(i + 1 + Math.floor(i / order.length)) % order.length] }));
  // a backup must differ from the primary of the same unit
  for (const [k, v] of out) if (v.primary === v.backup) out.set(k, { ...v, backup: order[(order.indexOf(v.primary) + 1) % order.length] });
  return out;
}
