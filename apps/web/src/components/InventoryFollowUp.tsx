// @ts-nocheck
'use client';
import Link from 'next/link';
import { Badge, Empty } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

const REASON_TONE = { overdue: 'danger', review: 'warning', returned: 'danger', new: 'info', draft: undefined, inprogress: 'accent' };

/** The panel of the follow-up board for the office: what needs a person now, from the database. */
export function InventoryFollowUp() {
  const { t, loc, fmtNumber, fmtDate } = useI18n();
  const res = useFetch('/inventory/attention');
  const d = res.data;
  if (!d || !d.office) return null;
  const c = d.counts;
  const cards = [
    ['review', c.review, 'warning'],
    ['overdue', c.overdue, 'danger'],
    ['returned', c.returned, 'accent'],
    ['inProgress', c.inProgress, 'info'],
    ['draftsMine', c.draftsMine, 'neutral'],
    ['mine', c.mine, 'neutral'],
  ];
  return (
    <section className="bunyan-surface ea-panel inv-follow" data-pad="true" aria-labelledby="inv-follow-title">
      <header className="inv-follow-head">
        <h3 id="inv-follow-title">{t('inv.follow.title')}</h3>
        <Link href="/inventory" className="inv-link">{t('inv.follow.all')}</Link>
      </header>
      <div className="inv-follow-cards">
        {cards.map(([k, n, tone]) => (
          <div key={k} className="inv-follow-card" data-tone={tone} data-hot={n > 0 && (k === 'review' || k === 'overdue') ? '1' : undefined}>
            <b>{fmtNumber(n ?? 0)}</b>
            <span>{t(`inv.follow.${k}`)}</span>
          </div>
        ))}
      </div>
      {d.items.length === 0 ? (
        <Empty>{t('inv.follow.none')}</Empty>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t('inv.number')}</th>
                <th>{t('inv.department')}</th>
                <th>{t('inv.recipient')}</th>
                <th>{t('inv.dueAt')}</th>
                <th>{t('inv.follow.why')}</th>
              </tr>
            </thead>
            <tbody>
              {d.items.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/inventory/${r.id}`}>{r.code}</Link></td>
                  <td>{loc(r.departmentNameEn, r.departmentNameAr)}</td>
                  <td>{r.recipientName.split(',')[0]}</td>
                  <td>{fmtDate(r.dueAt)}</td>
                  <td>
                    <Badge tone={REASON_TONE[r.reason]}>{t(`inv.reason.${r.reason}`)}</Badge>
                    {r.mine ? <> <Badge>{t('inv.createdByMe')}</Badge></> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
