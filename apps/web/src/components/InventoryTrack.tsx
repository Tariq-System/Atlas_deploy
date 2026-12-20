// @ts-nocheck
'use client';
import { Badge } from '@/components/ui';
import { useI18n } from '@/i18n';

/**
 * The route of an inventory request, as in the projects: every step with who is responsible, who did it and when, the loop of the
 * returns, and a line that says who the request is waiting for now. The manager, the general manager and every member of the
 * enterprise architecture office see the same route.
 */
const STEPS = [
  { key: 'created', actions: ['created'], who: 'office' },
  { key: 'sent', actions: ['sent'], who: 'recipient' },
  { key: 'filling', actions: ['started'], who: 'recipient' },
  { key: 'review', actions: ['submitted'], who: 'reviewer' },
  { key: 'applied', actions: ['applied'], who: 'system' },
];
const NOW = { DRAFT: 0, SENT: 1, IN_PROGRESS: 2, RETURNED: 2, UNDER_REVIEW: 3, APPLIED: 5 };

export function InventoryTrack({ request }) {
  const { t, fmtDate, fmtDateTime } = useI18n();
  const r = request;
  const now = NOW[r.status];
  const first = (acts) => r.events.find((e) => acts.includes(e.action));
  const last = (acts) => [...r.events].reverse().find((e) => acts.includes(e.action));
  const returns = r.events.filter((e) => e.action === 'returned');
  const person = (n) => (n ? n.split(',')[0] : '');
  const waiting = r.status === 'DRAFT' ? { who: 'office', name: person(r.createdByName) } : r.status === 'UNDER_REVIEW' ? { who: 'reviewer', name: t('inv.track.office') } : r.status === 'APPLIED' ? null : { who: 'recipient', name: person(r.recipientName) };
  return (
    <section className="inv-track" aria-label={t('inv.track.title')}>
      <ol>
        {STEPS.map((s, i) => {
          const ev = s.key === 'review' ? last(s.actions) : first(s.actions);
          const done = i < now;
          const cur = i === now;
          const loop = s.key === 'filling' && returns.length > 0;
          return (
            <li key={s.key} data-state={done ? 'done' : cur ? 'now' : 'todo'} data-loop={loop ? '1' : undefined}>
              <span className="inv-track-dot" aria-hidden="true">{done ? '✓' : i + 1}</span>
              <div>
                <b>{t(`inv.track.${s.key}`)}</b>
                <small className="inv-track-who">{t(`inv.track.who.${s.who}`)}</small>
                {ev ? (
                  <small>
                    {person(ev.actorName)} · {fmtDateTime(ev.at)}
                  </small>
                ) : null}
                {cur && i === 2 && r.status === 'RETURNED' ? <Badge tone="danger">{t('inv.status.RETURNED')}</Badge> : null}
                {s.key === 'review' && r.submitCount > 1 ? <Badge tone="info">{t('inv.track.times', { n: r.submitCount })}</Badge> : null}
                {loop ? <Badge tone="warning">{t('inv.track.returns', { n: returns.length })}</Badge> : null}
              </div>
            </li>
          );
        })}
      </ol>
      {waiting ? (
        <p className="inv-track-now" data-overdue={r.overdue ? '1' : undefined}>
          <b>{t('inv.track.waiting')}:</b> {waiting.name} <small>({t(`inv.track.who.${waiting.who}`)})</small>
          {r.status !== 'DRAFT' && r.status !== 'UNDER_REVIEW' ? <> · {t('inv.dueAt')}: {fmtDate(r.dueAt)}</> : null}
          {r.overdue ? <Badge tone="danger">{t('inv.overdue')}</Badge> : null}
        </p>
      ) : (
        <p className="inv-track-now" data-done="1">
          <b>{t('inv.track.done')}</b> {r.appliedAt ? fmtDateTime(r.appliedAt) : ''}
        </p>
      )}
    </section>
  );
}
