// @ts-nocheck
'use client';
import { Loading, Metric } from '@/components/ui';
import { Collapsible } from '@/components/Collapsible';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

/** The indicators of the Enterprise Architecture Office, computed from the data of the platform. */
export function KpiPanel() {
  const { t, fmtNumber, fmtDateTime } = useI18n();
  const res = useFetch('/kpis');
  if (res.error) return null;
  return (
    <Collapsible id="h-kpis" title={t('kpi.title')}>
      <p className="lede">{t('kpi.lede')}</p>
      {res.loading && !res.data ? (
        <Loading />
      ) : (
        <>
          <div className="grid-3">
            {res.data.kpis.map((k) => (
              <Metric
                key={k.key}
                label={t(`kpi.${k.key}`)}
                value={k.value === null ? t('kpi.noData') : `${fmtNumber(k.value)}${k.unit === 'percent' ? '٪' : k.unit === 'days' ? ` ${t('kpi.days')}` : ''}`}
                tone={k.met === null ? undefined : k.met ? 'success' : 'warning'}
                hint={`${t(k.rule === 'min' ? 'kpi.targetMin' : 'kpi.targetMax', { n: `${fmtNumber(k.target)}${k.unit === 'percent' ? '٪' : ''}` })} · ${t(`kpi.${k.key}.def`)}`}
              />
            ))}
          </div>
          <p className="small">{t('kpi.generated', { when: fmtDateTime(res.data.generatedAt) })}</p>
        </>
      )}
    </Collapsible>
  );
}
