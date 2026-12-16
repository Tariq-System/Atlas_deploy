/**
 * Name matching used to stop duplicates (objects, diagrams, user names): two names are the same when they are the same after
 * case, spaces, punctuation, Arabic diacritics and the common spellings of the same Arabic letters are ignored.
 */
export function normName(v: unknown): string {
  return String(v ?? '')
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '') // diacritics and tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const tokens = (v: unknown): string[] =>
  normName(v)
    .split(' ')
    .map((w) => w.replace(/^(وال|بال|لل|ال)/, ''))
    .filter((w) => w.length >= 2);

export type NameMatch = 'exact' | 'similar' | null;

/** `exact`: same name. `similar`: one contains the other, or most of the words are shared. */
export function compareNames(a: unknown, b: unknown): NameMatch {
  const na = normName(a);
  const nb = normName(b);
  if (!na || !nb) return null;
  if (na === nb) return 'exact';
  const [short, long] = na.length <= nb.length ? [na, nb] : [nb, na];
  if (short.length >= 4 && long.includes(short)) return 'similar';
  const ta = new Set(tokens(a));
  const tb = new Set(tokens(b));
  if (ta.size < 2 || tb.size < 2) return null;
  let shared = 0;
  for (const w of ta) if (tb.has(w)) shared++;
  return shared / Math.min(ta.size, tb.size) >= 0.75 && shared >= 2 ? 'similar' : null;
}

/** How many words of `b` appear in `a`: used to pick the existing elements worth showing to the language model. */
export function sharedWords(a: unknown, b: unknown): number {
  const ta = new Set(tokens(a));
  let n = 0;
  for (const w of new Set(tokens(b))) if (ta.has(w)) n++;
  return n;
}
