'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface GNode {
  id: string;
  label: string;
  /** Short line under the label (the type). */
  sub: string;
  /** Layer of the element: picks its colour. */
  layer: string;
  /** Column the element is placed in; columns are drawn in ascending order. */
  col: number;
  /** The element the drawing is about. */
  focus?: boolean;
  href?: string;
}
export interface GEdge {
  id: string;
  source: string;
  target: string;
  label: string;
}

const W = 176;
const H = 46;
const GAP_X = 150;
const GAP_Y = 30;
const PAD = 24;
const ROWS = 8;

/**
 * A readable drawing of elements and relationships: elements in columns, relationships as curves with their name.
 * It is generated from data only, so the same component draws impact analysis and every architecture view.
 */
export function GraphDiagram({ nodes, edges, ariaLabel }: { nodes: GNode[]; edges: GEdge[]; ariaLabel: string }) {
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [tall, setTall] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  const layout = useMemo(() => {
    // a column that holds many elements is wrapped into side-by-side columns of at most ROWS, so the drawing grows wider, not taller
    const groups = [...new Set(nodes.map((n) => n.col))].sort((a, b) => a - b);
    const byCol = new Map<number, GNode[]>();
    const cols: number[] = [];
    for (const g of groups) {
      const list = nodes.filter((n) => n.col === g);
      for (let i = 0; i < list.length; i += ROWS) {
        byCol.set(cols.length, list.slice(i, i + ROWS));
        cols.push(cols.length);
      }
    }
    const rows = Math.max(1, ...[...byCol.values()].map((l) => l.length));
    const height = PAD * 2 + rows * H + (rows - 1) * GAP_Y;
    const pos = new Map<string, { x: number; y: number }>();
    cols.forEach((c, ci) => {
      const list = byCol.get(c)!;
      const colH = list.length * H + (list.length - 1) * GAP_Y;
      const top = PAD + (height - PAD * 2 - colH) / 2;
      list.forEach((n, i) => pos.set(n.id, { x: PAD + ci * (W + GAP_X), y: top + i * (H + GAP_Y) }));
    });
    return { pos, width: PAD * 2 + cols.length * W + (cols.length - 1) * GAP_X, height };
  }, [nodes]);

  const link = (e: GEdge) => {
    const a = layout.pos.get(e.source);
    const b = layout.pos.get(e.target);
    if (!a || !b) return null;
    const right = b.x > a.x;
    const same = b.x === a.x;
    const x1 = same ? a.x + W : right ? a.x + W : a.x;
    const x2 = same ? b.x + W : right ? b.x : b.x + W;
    const y1 = a.y + H / 2;
    const y2 = b.y + H / 2;
    const bend = same ? 70 : Math.max(40, Math.abs(x2 - x1) / 2);
    const dir = same ? 1 : right ? 1 : -1;
    const d = `M${x1},${y1} C${x1 + dir * bend},${y1} ${x2 - (same ? -bend : dir * bend)},${y2} ${x2},${y2}`;
    return { d, mx: (x1 + x2) / 2 + (same ? bend * 0.75 : 0), my: (y1 + y2) / 2 };
  };

  // the drawing opens fitted to the width of its frame; the buttons, Ctrl + wheel and dragging move around it
  const fit = useCallback(() => {
    const w = box.current?.clientWidth ?? layout.width;
    setZoom(Math.max(0.35, Math.min(1, (w - 16) / layout.width)));
    if (box.current) box.current.scrollTo({ left: 0, top: 0 });
  }, [layout.width]);
  useEffect(() => {
    fit();
  }, [fit]);
  const zoomBy = (f: number) => setZoom((z) => Math.max(0.25, Math.min(2.5, Math.round(z * f * 100) / 100)));
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);
  const down = (e: React.PointerEvent) => {
    if ((e.target as Element).closest('.graph-node') || !box.current) return;
    drag.current = { x: e.clientX, y: e.clientY, left: box.current.scrollLeft, top: box.current.scrollTop };
    box.current.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    if (!drag.current || !box.current) return;
    box.current.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
    box.current.scrollTop = drag.current.top - (e.clientY - drag.current.y);
  };
  const up = () => {
    drag.current = null;
  };

  if (!nodes.length) return null;
  return (
    <div className="graph-frame">
      <div className="graph-tools" role="toolbar" aria-label={ariaLabel}>
        <button type="button" onClick={() => zoomBy(1.2)} aria-label="+" title="+">+</button>
        <button type="button" onClick={() => zoomBy(1 / 1.2)} aria-label="−" title="−">−</button>
        <button type="button" onClick={fit} title="Fit">⤢</button>
        <button type="button" onClick={() => setZoom(1)} title="100%">1:1</button>
        <button type="button" onClick={() => setTall((v) => !v)} aria-pressed={tall} title="Expand">{tall ? '▭' : '▢'}</button>
        <span className="graph-zoom" aria-live="polite">{Math.round(zoom * 100)}%</span>
      </div>
    <div className="graph-wrap" ref={box} data-tall={tall ? 'true' : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <svg role="img" aria-label={ariaLabel} width={layout.width * zoom} height={layout.height * zoom} viewBox={`0 0 ${layout.width} ${layout.height}`} className="graph-svg">
        <defs>
          <marker id="graph-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="currentColor" />
          </marker>
        </defs>
        <g className="graph-edges">
          {edges.map((e) => {
            const l = link(e);
            if (!l) return null;
            const on = hover === e.source || hover === e.target;
            return (
              <g key={e.id} data-on={on ? 'true' : undefined} data-dim={hover && !on ? 'true' : undefined}>
                <path d={l.d} fill="none" markerEnd="url(#graph-arrow)" />
                <text x={l.mx} y={l.my - 4} textAnchor="middle">
                  {e.label}
                </text>
              </g>
            );
          })}
        </g>
        <g>
          {nodes.map((n) => {
            const p = layout.pos.get(n.id)!;
            return (
              <g
                key={n.id}
                className="graph-node"
                data-layer={n.layer}
                data-focus={n.focus ? 'true' : undefined}
                transform={`translate(${p.x},${p.y})`}
                tabIndex={n.href ? 0 : undefined}
                role={n.href ? 'link' : undefined}
                onMouseEnter={() => setHover(n.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(n.id)}
                onBlur={() => setHover(null)}
                onClick={() => n.href && router.push(n.href)}
                onKeyDown={(ev) => ev.key === 'Enter' && n.href && router.push(n.href)}
              >
                <title>{`${n.label} — ${n.sub}`}</title>
                <rect width={W} height={H} rx="8" />
                <text x={W / 2} y={19} textAnchor="middle" className="graph-title">
                  {n.label.length > 24 ? `${n.label.slice(0, 23)}…` : n.label}
                </text>
                <text x={W / 2} y={35} textAnchor="middle" className="graph-sub">
                  {n.sub.length > 28 ? `${n.sub.slice(0, 27)}…` : n.sub}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
    </div>
  );
}
