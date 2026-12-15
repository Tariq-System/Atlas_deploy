// @ts-nocheck
'use client';
import Link from 'next/link';
import { Collapsible } from '@/components/Collapsible';
import { Badge, Loading } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { STATUS_TONE } from '@/lib/decisions';
import { useI18n } from '@/i18n';

/** The architecture decisions that affect an element: the answer to "what was decided about this, and why?". */
export function ElementDecisions({ id }) {
  const { t } = useI18n();
  const res = useFetch(`/decisions?element=${id}&limit=20`);
  const rows = res.data?.rows ?? [];
  return (
    <Collapsible id="h-decisions" title={t('dec.ofElement')}>
      {res.loading && !res.data ? <Loading /> : !rows.length ? (
        <p className="small">{t('dec.ofElement.none')}</p>
      ) : (
        <ul className="pick-list">
          {rows.map((d) => (
            <li key={d.id}>
              <Link href={`/decisions/${d.id}`}>{d.code}: {d.title}</Link> <Badge tone={STATUS_TONE[d.status]}>{t(`dec.status.${d.status}`)}</Badge>
            </li>
          ))}
        </ul>
      )}
    </Collapsible>
  );
}
