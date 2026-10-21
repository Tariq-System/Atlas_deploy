export interface LayoutNode {
  id: string;
  width?: number;
  height?: number;
}
export interface LayoutEdge {
  source: string;
  target: string;
}
export interface LayoutResult {
  [id: string]: { x: number; y: number };
}

/**
 * Deterministic layered auto-layout for diagrams. Cycles are broken by DFS, nodes get a rank by longest
 * path, order inside a rank is improved with barycenter sweeps, and the result is top-to-bottom coordinates.
 */
export function autoLayout(
  nodes: LayoutNode[],
  edges: LayoutEdge[],
  opts: { gapX?: number; gapY?: number; direction?: 'TB' | 'LR' } = {},
): LayoutResult {
  const gapX = opts.gapX ?? 60;
  const gapY = opts.gapY ?? 90;
  const ids = nodes.map((n) => n.id);
  const known = new Set(ids);
  const size = new Map(nodes.map((n) => [n.id, { w: n.width ?? 180, h: n.height ?? 56 }]));

  const out = new Map<string, string[]>(ids.map((i) => [i, []]));
  for (const e of edges) {
    if (known.has(e.source) && known.has(e.target) && e.source !== e.target) out.get(e.source)!.push(e.target);
  }

  // Break cycles: drop back edges found by DFS.
  const state = new Map<string, 0 | 1 | 2>();
  const dag = new Map<string, string[]>(ids.map((i) => [i, []]));
  const visit = (u: string) => {
    state.set(u, 1);
    for (const v of out.get(u)!) {
      const s = state.get(v) ?? 0;
      if (s === 1) continue; // back edge
      dag.get(u)!.push(v);
      if (s === 0) visit(v);
    }
    state.set(u, 2);
  };
  for (const i of ids) if (!state.get(i)) visit(i);

  // Longest-path ranking.
  const indeg = new Map<string, number>(ids.map((i) => [i, 0]));
  for (const [, vs] of dag) for (const v of vs) indeg.set(v, indeg.get(v)! + 1);
  const rank = new Map<string, number>(ids.map((i) => [i, 0]));
  const queue = ids.filter((i) => indeg.get(i) === 0);
  const work = new Map(indeg);
  while (queue.length) {
    const u = queue.shift()!;
    for (const v of dag.get(u)!) {
      rank.set(v, Math.max(rank.get(v)!, rank.get(u)! + 1));
      work.set(v, work.get(v)! - 1);
      if (work.get(v) === 0) queue.push(v);
    }
  }

  const maxRank = Math.max(0, ...ids.map((i) => rank.get(i)!));
  const layers: string[][] = Array.from({ length: maxRank + 1 }, () => []);
  for (const i of ids) layers[rank.get(i)!].push(i);

  const preds = new Map<string, string[]>(ids.map((i) => [i, []]));
  for (const [u, vs] of dag) for (const v of vs) preds.get(v)!.push(u);

  const pos = new Map<string, number>();
  const refresh = () => layers.forEach((l) => l.forEach((id, idx) => pos.set(id, idx)));
  refresh();
  for (let pass = 0; pass < 4; pass++) {
    for (let r = 1; r <= maxRank; r++) {
      layers[r].sort((a, b) => bary(a, preds, pos) - bary(b, preds, pos) || a.localeCompare(b));
      refresh();
    }
    for (let r = maxRank - 1; r >= 0; r--) {
      layers[r].sort((a, b) => bary(a, dag, pos) - bary(b, dag, pos) || a.localeCompare(b));
      refresh();
    }
  }

  const result: LayoutResult = {};
  const lr = opts.direction === 'LR';
  const layerWidths = layers.map((l) => l.reduce((s, id) => s + size.get(id)!.w + gapX, -gapX));
  const widest = Math.max(0, ...layerWidths);
  let y = 0;
  let x = 0;
  layers.forEach((layer, r) => {
    const rowH = Math.max(0, ...layer.map((id) => size.get(id)!.h));
    const colW = Math.max(0, ...layer.map((id) => size.get(id)!.w));
    let cursor = lr ? 0 : (widest - layerWidths[r]) / 2;
    let cursorY = 0;
    layer.forEach((id) => {
      const s = size.get(id)!;
      if (lr) {
        result[id] = { x, y: cursorY };
        cursorY += s.h + gapX / 2;
      } else {
        result[id] = { x: Math.round(cursor), y };
        cursor += s.w + gapX;
      }
    });
    if (lr) x += colW + gapY;
    else y += rowH + gapY;
  });
  return result;
}

function bary(id: string, rel: Map<string, string[]>, pos: Map<string, number>): number {
  const ns = rel.get(id) ?? [];
  if (!ns.length) return pos.get(id) ?? 0;
  return ns.reduce((s, n) => s + (pos.get(n) ?? 0), 0) / ns.length;
}
