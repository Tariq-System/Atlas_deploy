'use client';
import { Badge, Loading } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

const TONE: Record<string, string> = { none: 'success', low: 'accent', medium: 'warning', high: 'danger' };

/**
 * The notice of an element: what would happen to the platform if it were deleted or retired. The facts and the level
 * come from the API; the sentences are written here so they follow the language.
 */
export function RiskNotice({ id, compact = false }: { id: string; compact?: boolean }) {
  const { t, fmtNumber } = useI18n();
  const res = useFetch<any>(`/repository/objects/${id}/deletion-risk`);
  const r = res.data;
  if (!r) return res.loading ? <Loading /> : null;
  return (
    <section className="risk-notice" data-level={r.level} aria-label={t('risk.title')}>
      <div className="row-between">
        <h3>{t('risk.title')}</h3>
        <Badge tone={TONE[r.level]}>{t(`risk.level.${r.level}`)}</Badge>
      </div>
      <p>{t(`risk.summary.${r.level}`)}</p>
      {r.findings.length ? (
        <ul className="plain-list">
          {r.findings.map((f: any) => (
            <li key={f.code}>{t(`risk.finding.${f.code}`, { n: fmtNumber(f.n) })}</li>
          ))}
        </ul>
      ) : null}
      {!compact ? <p className="small muted">{t('risk.advice')}</p> : null}
    </section>
  );
}
