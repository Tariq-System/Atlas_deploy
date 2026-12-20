// @ts-nocheck
'use client';
import Link from 'next/link';
import { Icon } from './ui';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

/** A message at the top of the pages for whoever has inventory requests waiting: the manager to fill in or fix, the office to review. */
export function InventoryAttention() {
  const { t, fmtNumber } = useI18n();
  const a = useFetch('/inventory/attention');
  const d = a.data;
  if (!d || !d.count) return null;
  const rows = d.office
    ? [
        { key: 'review', tone: 'warning', n: d.counts.review },
        { key: 'overdue', tone: 'danger', n: d.counts.overdue },
      ]
    : [
        { key: 'returned', tone: 'danger', n: d.counts.returned },
        { key: 'todo', tone: 'warning', n: d.counts.todo },
      ];
  const active = rows.filter((r) => r.n > 0);
  if (!active.length) return null;
  return (
    <section className="attn" aria-label={t('inv.attn.label')} role="region">
      {active.map((r) => (
        <div key={r.key} className="attn-row" data-tone={r.tone}>
          <span className="attn-icon"><Icon name="alert" /></span>
          <div className="attn-text">
            <strong>{t(`inv.attn.${r.key}`, { count: fmtNumber(r.n) })}</strong>
            <span>{t(`inv.attn.${r.key}.hint`)}</span>
          </div>
          <Link className="bunyan-btn" data-size="sm" data-variant="primary" href={d.count === 1 ? `/inventory/${d.items[0].id}` : '/inventory'}>
            {t('attn.open')}
          </Link>
        </div>
      ))}
    </section>
  );
}
