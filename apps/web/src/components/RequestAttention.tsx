'use client';
import Link from 'next/link';
import { Icon } from './ui';
import { useAttention } from '@/lib/attention';
import { useI18n } from '@/i18n';

interface Item {
  count: number;
  firstId: string | null;
}
interface Attention {
  awaitingAdvice: Item;
  autoRejected: Item;
  needsClarification: Item;
}

/**
 * A clear message at the top of every page for whoever has something waiting: an advisor (primary or backup) with a
 * consultation to answer, or a department manager (or authorised person) whose request the system rejected on its own.
 */
export function RequestAttention() {
  const { t, fmtNumber } = useI18n();
  const a = { data: useAttention().requests as Attention | null };
  if (!a.data) return null;
  const rows: { key: string; tone: string; item: Item; text: string; hint: string; scope: string }[] = [
    { key: 'advice', tone: 'warning', item: a.data.awaitingAdvice, text: 'attn.advice', hint: 'attn.adviceHint', scope: 'consults' },
    { key: 'rejected', tone: 'danger', item: a.data.autoRejected, text: 'attn.rejected', hint: 'attn.rejectedHint', scope: 'mine' },
    { key: 'clarify', tone: 'accent', item: a.data.needsClarification, text: 'attn.clarify', hint: 'attn.clarifyHint', scope: 'mine' },
  ];
  const active = rows.filter((r) => r.item.count > 0);
  if (!active.length) return null;
  return (
    <section className="attn" aria-label={t('attn.label')} role="region">
      {active.map((r) => (
        <div key={r.key} className="attn-row" data-tone={r.tone}>
          <span className="attn-icon">
            <Icon name="alert" />
          </span>
          <div className="attn-text">
            <strong>{t(r.text, { count: fmtNumber(r.item.count) })}</strong>
            <span>{t(r.hint)}</span>
          </div>
          <Link className="bunyan-btn" data-size="sm" data-variant="primary" href={r.item.count === 1 && r.item.firstId ? `/requests/${r.item.firstId}` : `/requests`}>
            {t('attn.open')}
          </Link>
        </div>
      ))}
    </section>
  );
}
