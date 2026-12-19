/**
 * Version labels of the platform ("p") and of its database ("d").
 * A counter n is the number of uploads since the first one: n = 0 is v01.0.0, every upload adds one.
 * The last number runs from 0 to 99; after 99 the middle number goes up by one (v01.0.99 -> v01.1.0); after 99 there the first number does.
 */
export type VersionKind = 'p' | 'd';

export function formatVersion(n: number, kind: VersionKind): string {
  const c = Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
  const patch = c % 100;
  const minor = Math.floor(c / 100) % 100;
  const major = Math.floor(c / 10000) + 1;
  return `v${String(major).padStart(2, '0')}.${minor}.${patch}${kind}`;
}
