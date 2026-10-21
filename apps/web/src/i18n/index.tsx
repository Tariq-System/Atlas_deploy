'use client';

import { createContext, useContext, useMemo } from 'react';
import { Locale, Params, dicts, translate } from './core';

export type { Locale, Params };
export { translate };
export { LOCALE_COOKIE, MODE_COOKIE } from './core';

interface I18nValue {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  t: (key: string, params?: Params) => string;
  /** Pick the Arabic or English text of a bilingual value. */
  loc: (enText: string | null | undefined, arText: string | null | undefined) => string;
  fmtDate: (v: string | Date | null | undefined) => string;
  fmtDateTime: (v: string | Date | null | undefined) => string;
  fmtNumber: (n: number) => string;
}

const Ctx = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const value = useMemo<I18nValue>(() => {
    const tag = locale === 'ar' ? 'ar-u-nu-latn' : 'en-GB';
    const date = new Intl.DateTimeFormat(tag, { year: 'numeric', month: '2-digit', day: '2-digit' });
    const dateTime = new Intl.DateTimeFormat(tag, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    const num = new Intl.NumberFormat(tag);
    const parse = (v: string | Date | null | undefined) => (v ? new Date(v) : null);
    return {
      locale,
      dir: locale === 'ar' ? 'rtl' : 'ltr',
      t: (key, params) => translate(locale, key, params),
      loc: (e, a) => (locale === 'ar' ? a || e || '' : e || a || ''),
      fmtDate: (v) => {
        const d = parse(v);
        return d && !Number.isNaN(d.getTime()) ? date.format(d) : '';
      },
      fmtDateTime: (v) => {
        const d = parse(v);
        return d && !Number.isNaN(d.getTime()) ? dateTime.format(d) : '';
      },
      fmtNumber: (n) => num.format(n),
    };
  }, [locale]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18nValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n outside I18nProvider');
  return v;
}

export function useT() {
  return useI18n().t;
}

/** Translate an API error code (with parameters) into a message for the user. */
export function errorMessage(t: I18nValue['t'], code: string | undefined, params?: Record<string, unknown>): string {
  const key = `err.${code ?? 'unknown'}`;
  const known = dicts.en[key] !== undefined;
  const p: Params = {};
  for (const [k, v] of Object.entries(params ?? {})) {
    if (typeof v !== 'string' && typeof v !== 'number') continue;
    // a nested reason code (for example in "apply_failed") is translated as well
    p[k] = k === 'reason' && typeof v === 'string' && dicts.en[`err.${v}`] !== undefined ? t(`err.${v}`) : v;
  }
  return known ? t(key, p) : t('err.unknown');
}

