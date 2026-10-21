/**
 * Display names in the users file look like "Theeb Al-Qahtani (ذيب القحطاني), Chief Enterprise Architect".
 * This splits them for display; the stored value is never changed.
 */
export function parseName(full: string): { en: string; ar: string | null; title: string | null } {
  const comma = full.indexOf(',');
  const person = (comma >= 0 ? full.slice(0, comma) : full).trim();
  const title = comma >= 0 ? full.slice(comma + 1).trim() : null;
  const m = person.match(/^(.*?)\s*\(([^)]*[؀-ۿ][^)]*)\)\s*$/);
  if (m) return { en: m[1].trim(), ar: m[2].trim(), title };
  return { en: person, ar: null, title };
}

export function displayName(full: string, locale: 'en' | 'ar'): string {
  const p = parseName(full);
  return locale === 'ar' && p.ar ? p.ar : p.en;
}

export function initials(full: string): string {
  const p = parseName(full).en;
  return (p.trim()[0] ?? '?').toUpperCase();
}
