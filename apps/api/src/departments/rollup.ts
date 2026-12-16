/**
 * The organization is a tree: the corporation at the top, the departments under it, and sub-departments under them.
 * A parent unit has no budget of its own in practice: its budget is what all the units under it have. For every unit that has
 * units below it, these helpers add the sums of the whole branch (itself and everything below), so that the top of the tree shows
 * the total of all departments.
 */
export interface Money {
  id: string;
  parentId: string | null;
  budget: number;
  committed: number;
  spent: number;
  remaining: number;
}

export interface Rollup {
  hasChildren: boolean;
  /** Units in the branch, itself excluded. */
  branchUnits: number;
  rollupBudget: number;
  rollupCommitted: number;
  rollupSpent: number;
  rollupRemaining: number;
}

const cents = (n: number): number => Math.round(n * 100) / 100;

/** Branch sums for every row. `all` must hold the whole tree (not only what the reader may see): rows are looked up by id. */
export function rollups(all: Money[]): Map<string, Rollup> {
  const children = new Map<string, Money[]>();
  for (const r of all) if (r.parentId) (children.get(r.parentId) ?? children.set(r.parentId, []).get(r.parentId)!).push(r);
  const out = new Map<string, Rollup>();
  const walk = (r: Money, seen: Set<string>): Rollup => {
    const done = out.get(r.id);
    if (done) return done;
    const kids = (children.get(r.id) ?? []).filter((k) => !seen.has(k.id));
    const sum = { hasChildren: kids.length > 0, branchUnits: 0, rollupBudget: r.budget, rollupCommitted: r.committed, rollupSpent: r.spent, rollupRemaining: r.remaining };
    for (const k of kids) {
      const x = walk(k, new Set([...seen, r.id]));
      sum.branchUnits += 1 + x.branchUnits;
      sum.rollupBudget += x.rollupBudget;
      sum.rollupCommitted += x.rollupCommitted;
      sum.rollupSpent += x.rollupSpent;
      sum.rollupRemaining += x.rollupRemaining;
    }
    const res = { ...sum, rollupBudget: cents(sum.rollupBudget), rollupCommitted: cents(sum.rollupCommitted), rollupSpent: cents(sum.rollupSpent), rollupRemaining: cents(sum.rollupRemaining) };
    out.set(r.id, res);
    return res;
  };
  for (const r of all) walk(r, new Set());
  return out;
}
