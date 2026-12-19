// @ts-nocheck
'use client';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

/** "v01.0.7p" -> the number and the letter that says what it belongs to (p: the platform, d: its database). */
const split = (label) => ({ num: label.slice(0, -1), letter: label.slice(-1) });

/**
 * One quiet line at the bottom of the page: the version of the platform (p), the version of its database (d) and a short fingerprint of
 * the data. When this computer and the site show the same three values, they hold the same system and the same data.
 */
export function VersionFooter() {
  const { t } = useI18n();
  const { data } = useFetch('/meta/version');
  if (!data) return null;
  const sys = split(data.system.label);
  const db = split(data.database.label);
  return (
    <footer className="ver-footer" aria-label={t('ver.label')}>
      <span className="ver-chip" data-kind="p" title={t('ver.system.tip', { letter: sys.letter })}>
        <span className="ver-num">{sys.num}</span>
        <b>{sys.letter}</b>
      </span>
      <span className="ver-chip" data-kind="d" title={t('ver.db.tip', { letter: db.letter })}>
        <span className="ver-num">{db.num}</span>
        <b>{db.letter}</b>
      </span>
      <span className="ver-fp" title={t('ver.fp.tip', { fp: data.fingerprint })}>
        #{data.fingerprint}
      </span>
    </footer>
  );
}
