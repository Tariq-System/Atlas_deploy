import en from './en.json';
import ar from './ar.json';

export type Locale = 'en' | 'ar';
export const LOCALE_COOKIE = 'bunyan_locale';
export const MODE_COOKIE = 'bunyan_mode';

type Dict = Record<string, string>;
export const dicts: Record<Locale, Dict> = { en: en as Dict, ar: ar as Dict };

export type Params = Record<string, string | number | null | undefined>;

export function translate(locale: Locale, key: string, params?: Params): string {
  const raw = dicts[locale][key] ?? dicts.en[key] ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));
}
