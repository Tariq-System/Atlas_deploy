'use client';
import type { InputHTMLAttributes } from 'react';
import { useI18n } from '@/i18n';

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Plain number text from what a person typed or pasted: Arabic digits, thousands separators and spaces are accepted. */
export function cleanMoney(raw: string): string {
  let s = String(raw ?? '')
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/[٬,\s_]/g, '')
    .replace(/٫/g, '.');
  s = s.replace(/[^0-9.]/g, '');
  const dot = s.indexOf('.');
  if (dot >= 0) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '').slice(0, 2);
  return s.replace(/^0+(?=\d)/, '');
}

const group = (s: string): string => {
  const dot = s.indexOf('.');
  const int = dot >= 0 ? s.slice(0, dot) : s;
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (dot >= 0 ? s.slice(dot) : '');
};

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  /** The amount: a number or the plain text typed so far ('' when empty). */
  value: number | string | null | undefined;
  /** Receives plain number text ('1500000'), never formatted text. */
  onChange: (plain: string) => void;
  /** Show the amount in words under the box ("1.5 million"), so a wrong number of zeros is seen at once. */
  preview?: boolean;
};

/**
 * An amount box. It shows the thousands separators while typing ("1,500,000"), accepts Arabic digits and pasted text,
 * and writes the amount under the box in words ("1.5 million"), so that an extra zero cannot go unnoticed.
 */
export function MoneyInput({ id, value, onChange, preview = true, className = 'field', ...rest }: Props) {
  const { locale } = useI18n();
  const words = new Intl.NumberFormat(locale === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 2 });
  const plain = cleanMoney(value === null || value === undefined ? '' : String(value));
  const n = plain === '' || plain === '.' ? null : Number(plain);
  return (
    <>
      <input
        {...rest}
        id={id}
        className={className}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        dir="ltr"
        style={{ textAlign: 'start', ...rest.style }}
        value={group(plain)}
        onChange={(e) => onChange(cleanMoney(e.target.value))}
      />
      {preview && n !== null && Number.isFinite(n) ? (
        <span className="small muted" aria-live="polite" data-money-preview="true">
          = {words.format(n)}
        </span>
      ) : null}
    </>
  );
}
