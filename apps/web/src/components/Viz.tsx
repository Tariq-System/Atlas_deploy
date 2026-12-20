// @ts-nocheck
'use client';
import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';

/** Small drawing parts shared by the departments chart and the budget dashboard. */

export function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** False on the first paint, true one frame later: CSS transitions then play from the empty state. */
export function useReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  return ready;
}

/** Money as a short figure for cards (12.5M, 340K), and in full for the tooltip. */
export function useMoney() {
  const { locale, fmtNumber } = useI18n();
  const ar = locale === 'ar';
  const short = (n: number): string => {
    const v = Number(n) || 0;
    const a = Math.abs(v);
    const f = (x: number) => (Math.round(x * 10) / 10).toLocaleString(ar ? 'ar-u-nu-latn' : 'en-GB', { maximumFractionDigits: 1 });
    if (a >= 1e9) return `${f(v / 1e9)} ${ar ? 'مليار' : 'B'}`;
    if (a >= 1e6) return `${f(v / 1e6)} ${ar ? 'مليون' : 'M'}`;
    if (a >= 1e4) return `${f(v / 1e3)} ${ar ? 'ألف' : 'K'}`;
    return fmtNumber(Math.round(v));
  };
  return { short, full: (n: number) => fmtNumber(Math.round(Number(n) || 0)) };
}

export function CountUp({ value, ms = 900, format }: { value: number; ms?: number; format?: (n: number) => string }) {
  const { fmtNumber } = useI18n();
  const [v, setV] = useState(0);
  useEffect(() => {
    if (reducedMotion() || !value) {
      setV(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      setV(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{format ? format(v) : fmtNumber(Math.round(v))}</>;
}

export const useTone = (pct: number) => (pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : 'ok');
export const TONE_COLOR = { ok: '#19a39a', warning: '#d4aa54', danger: '#d6372b' } as const;

/** A ring gauge that fills to a percentage. */
export function Ring({ pct, size = 96, stroke = 10, color, label, sub }: { pct: number; size?: number; stroke?: number; color?: string; label?: string; sub?: string }) {
  const ready = useReady();
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct));
  const c = color || TONE_COLOR[useTone(pct)];
  return (
    <div className="viz-ring" style={{ width: size, height: size }} role="img" aria-label={`${label ?? ''} ${Math.round(pct)}%`}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} className="viz-ring-track" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} className="viz-ring-fill" strokeWidth={stroke} stroke={c} strokeDasharray={`${ready ? (p / 100) * C : 0} ${C}`} />
      </svg>
      <div className="viz-ring-mid">
        <b>{Math.round(pct)}%</b>
        {sub ? <span>{sub}</span> : null}
      </div>
    </div>
  );
}

const PALETTE = ['#1e4a9a', '#19a39a', '#8a6ee8', '#d4aa54', '#e08a3c', '#2da36a', '#3b82f6', '#a05fb5'];
/** Initials in a coloured circle (the colour follows the name, so a person keeps the same one everywhere). */
export function Avatar({ name, size = 28 }: { name?: string | null; size?: number }) {
  if (!name) return <span className="viz-avatar" data-empty="1" style={{ width: size, height: size }} aria-hidden="true">–</span>;
  const person = name.split(',')[0].replace(/\(.*?\)/g, '').trim();
  const parts = person.split(/\s+/).filter(Boolean);
  const ini = ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  let h = 0;
  for (const ch of person) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span className="viz-avatar" style={{ width: size, height: size, background: PALETTE[h % PALETTE.length], fontSize: size * 0.4 }} aria-hidden="true">
      {ini}
    </span>
  );
}
