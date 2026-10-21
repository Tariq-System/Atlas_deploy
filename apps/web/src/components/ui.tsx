'use client';

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { ApiError } from '@/lib/api';
import { errorMessage, useI18n } from '@/i18n';

/* ------------------------------------------------------------------ icons */
const ICONS: Record<string, string> = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10',
  layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5',
  diagram: 'M4 4h6v5H4zM14 4h6v5h-6zM9 15h6v5H9zM7 9v3h10V9M12 12v3',
  book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h11',
  shield: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Zm-3 9 2.2 2.2L15.5 10',
  check: 'm5 12 4.5 4.5L19 7',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 4a2 2 0 0 0 4 0',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5a6 6 0 0 1 3 5.5',
  key: 'M14 10a5 5 0 1 1-2.2-4.1M14 10h7v3m-3-3v3M9 10h.01',
  log: 'M6 3h9l4 4v14H6V3Zm9 0v4h4M9 12h7M9 16h7',
  database: 'M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3Zm0 0v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6m-14 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6',
  task: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  clipboard: 'M9 4h6l1 2h3v15H5V6h3l1-2Zm-1 8h8M8 16h5',
  flow: 'M5 5h5v5H5zM14 14h5v5h-5zM10 7.5h4a2 2 0 0 1 2 2V14',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-9 9h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9Z',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-13v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 3-4.5-4.5',
  download: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14',
  trash: 'M5 7h14M10 7V4h4v3m-7 0 1 13h8l1-13M10 11v6m4-6v6',
  edit: 'm4 20 4-1L19 8l-3-3L5 16l-1 4Zm10-13 3 3',
  lock: 'M6 11h12v9H6v-9Zm3 0V8a3 3 0 0 1 6 0v3',
  logout: 'M10 4H5v16h5M15 8l4 4-4 4m4-4H9',
  history: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4M12 8v4l3 2',
  layout: 'M4 4h16v6H4zM4 14h7v6H4zM15 14h5v6h-5z',
  save: 'M5 4h11l3 3v13H5V4Zm3 0v5h7V4M8 20v-6h8v6',
  close: 'm6 6 12 12M18 6 6 18',
  alert: 'M12 4 3 20h18L12 4Zm0 6v5m0 3h.01',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  copy: 'M9 9h10v11H9V9Zm-4 6V4h10',
};

export function Icon({ name }: { name: keyof typeof ICONS | string }) {
  return (
    <svg className="atlas-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ICONS[name] ?? ICONS.list} />
    </svg>
  );
}

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="9" fill="#1d4ed8" />
      <path d="M8 24.5 16 7l8 17.5M11.2 19h9.6" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ------------------------------------------------------------- basic parts */
export function Badge({ tone, layer, children, title }: { tone?: string; layer?: string; children: React.ReactNode; title?: string }) {
  return (
    <span className="atlas-badge" data-tone={tone} data-layer={layer} title={title}>
      {children}
    </span>
  );
}

export function Button({
  variant,
  size,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'danger' | 'ghost'; size?: 'sm' }) {
  return (
    <button type="button" className="atlas-btn" data-variant={variant} data-size={size} {...rest}>
      {children}
    </button>
  );
}

export function Metric({ label, value, hint, tone, href }: { label: string; value: React.ReactNode; hint?: string; tone?: string; href?: string }) {
  const inner = (
    <>
      <p className="atlas-metric-label">{label}</p>
      <p className="atlas-metric-value">{value}</p>
      {hint ? <p className="atlas-metric-hint">{hint}</p> : null}
    </>
  );
  return (
    <div className="atlas-metric" data-tone={tone}>
      {href ? <a href={href}>{inner}</a> : inner}
    </div>
  );
}

export function PageHead({ eyebrow, title, lede, actions }: { eyebrow?: string; title: string; lede?: string; actions?: React.ReactNode }) {
  const { t } = useI18n();
  useEffect(() => {
    // each page has its own title (screen readers announce it on navigation)
    document.title = `${title} · ${t('app.name')}`;
  }, [title, t]);
  return (
    <div className="page-head">
      <div>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 id="page-title" tabIndex={-1}>
          {title}
        </h1>
        {lede ? <p className="lede">{lede}</p> : null}
      </div>
      {actions ? <div className="page-head-actions">{actions}</div> : null}
    </div>
  );
}

export function Loading() {
  const { t } = useI18n();
  return (
    <div className="loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span className="sr-only">{t('common.loading')}</span>
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: ApiError | Error | null; onRetry?: () => void }) {
  const { t } = useI18n();
  if (!error) return null;
  const e = error as ApiError;
  return (
    <div className="banner" data-tone="danger" role="alert">
      <p>{errorMessage(t, e.code, e.params)}</p>
      {onRetry ? (
        <Button size="sm" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      ) : null}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Field({ label, children, hint, error, id }: { label: string; children: (id: string) => React.ReactNode; hint?: string; error?: string; id?: string }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className="form-field">
      <label htmlFor={fid}>{label}</label>
      {children(fid)}
      {hint ? <span className="help">{hint}</span> : null}
      {error ? (
        <span className="field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, label }: { tabs: { key: string; label: string }[]; value: string; onChange: (k: string) => void; label: string }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button key={tab.key} role="tab" type="button" className="tab" aria-selected={value === tab.key} onClick={() => onChange(tab.key)}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function Pager({ total, offset, limit, onChange }: { total: number; offset: number; limit: number; onChange: (offset: number) => void }) {
  const { t, fmtNumber } = useI18n();
  if (total <= limit) return null;
  const from = offset + 1;
  const to = Math.min(offset + limit, total);
  return (
    <div className="pager">
      <span>{t('common.showing', { from: fmtNumber(from), to: fmtNumber(to), total: fmtNumber(total) })}</span>
      <span className="row">
        <Button size="sm" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))}>
          {t('common.previous')}
        </Button>
        <Button size="sm" disabled={offset + limit >= total} onClick={() => onChange(offset + limit)}>
          {t('common.next')}
        </Button>
      </span>
    </div>
  );
}

/* ---------------------------------------------------------------- dialogs */
export function Dialog({ title, onClose, children, wide, actions }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean; actions?: React.ReactNode }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('input,select,textarea,button:not([data-close])') ?? ref.current;
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && ref.current) {
        const f = Array.from(ref.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'));
        if (!f.length) return;
        const a = f[0];
        const z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} data-wide={wide} ref={ref} tabIndex={-1}>
        <h2 id={titleId}>{title}</h2>
        {children}
        <div className="dialog-actions">
          {actions}
          <Button data-close="true" onClick={onClose}>
            {t('common.cancel')}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- toasts */
interface ToastApi {
  toast: (message: string, tone?: 'success' | 'danger') => void;
}
const ToastCtx = createContext<ToastApi>({ toast: () => undefined });
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<{ id: number; message: string; tone: 'success' | 'danger' }[]>([]);
  const counter = useRef(0);
  const toast = useCallback((message: string, tone: 'success' | 'danger' = 'success') => {
    const id = ++counter.current;
    setItems((x) => [...x, { id, message, tone }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={{ toast }}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {items.map((i) => (
          <p key={i.id} className="toast-note" data-tone={i.tone}>
            {i.message}
          </p>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Show an API error as a toast. */
export function useErrorToast() {
  const { toast } = useToast();
  const { t } = useI18n();
  return useCallback(
    (e: unknown) => {
      const err = e as ApiError;
      toast(errorMessage(t, err?.code, err?.params), 'danger');
    },
    [toast, t],
  );
}
