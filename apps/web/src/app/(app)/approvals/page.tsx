'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button, Dialog, Empty, ErrorBox, Field, Loading, PageHead, Tabs, useErrorToast, useToast } from '@/components/ui';
import { Person, SourceBadge, StateBadge } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

export default function ApprovalsPage() {
  const { t, loc, fmtDateTime } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const inbox = useFetch<{ awaitingMe: any[]; mine: any[]; recent: any[] }>('/governance/inbox');
  const [tab, setTab] = useState('awaiting');
  const [deciding, setDeciding] = useState<{ cs: any; action: { key: string; en: string; ar: string } } | null>(null);
  const [comment, setComment] = useState('');
  const [q, setQ] = useState('');

  const data = inbox.data;
  const rows = (tab === 'awaiting' ? data?.awaitingMe : tab === 'mine' ? data?.mine : data?.recent) ?? [];
  const filtered = rows.filter((c) => !q || `${c.title} ${c.number}`.toLowerCase().includes(q.toLowerCase()));

  async function decide() {
    if (!deciding) return;
    try {
      await api(`/governance/change-sets/${deciding.cs.id}/transition`, { method: 'POST', body: { transition: deciding.action.key, comment } });
      toast(t('approvals.done'));
      setDeciding(null);
      setComment('');
      inbox.reload();
    } catch (e) {
      onError(e);
    }
  }

  return (
    <>
      <PageHead eyebrow={t('nav.sec.governance')} title={t('approvals.title')} lede={t('approvals.lede')} />
      <Tabs
        label={t('approvals.title')}
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'awaiting', label: t('approvals.awaiting', { n: data?.awaitingMe.length ?? 0 }) },
          { key: 'mine', label: t('approvals.mine', { n: data?.mine.length ?? 0 }) },
          { key: 'recent', label: t('approvals.recent', { n: data?.recent.length ?? 0 }) },
        ]}
      />
      <div className="filter-bar" role="search">
        <Field label={t('common.search')}>{(id) => <input id={id} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} />}</Field>
      </div>
      <ErrorBox error={inbox.error} onRetry={inbox.reload} />
      {inbox.loading && !data ? <Loading /> : null}
      {data && filtered.length === 0 ? (
        <div className="atlas-surface">
          <Empty>{tab === 'awaiting' ? t('approvals.emptyAwaiting') : t('approvals.empty')}</Empty>
        </div>
      ) : null}
      <div className="stack">
        {filtered.map((c) => (
          <article key={c.id} className="atlas-surface" data-pad="true" aria-labelledby={`cs-${c.id}`}>
            <div className="row-between">
              <h2 id={`cs-${c.id}`} style={{ fontSize: 16 }}>
                <span className="mono">#{c.number}</span> <Link href={`/governance/change-sets/${c.id}`}>{c.title}</Link>
              </h2>
              <div className="row">
                <StateBadge state={c.status} />
                <SourceBadge source={c.source} />
              </div>
            </div>
            <p className="small">
              {t('approvals.by')} <Person name={c.authorName} /> · {fmtDateTime(c.submittedAt ?? c.createdAt)} · {t('approvals.itemsCount', { n: c.itemCount })}
            </p>
            <div className="row">
              <Link className="atlas-btn" href={`/governance/change-sets/${c.id}`}>
                {t('approvals.open')}
              </Link>
              {(c.actions ?? []).map((a: any) => (
                <Button key={a.key} variant="primary" onClick={() => setDeciding({ cs: c, action: a })}>
                  {loc(a.en, a.ar)}
                </Button>
              ))}
            </div>
          </article>
        ))}
      </div>
      {deciding ? (
        <Dialog
          title={`${loc(deciding.action.en, deciding.action.ar)} · #${deciding.cs.number}`}
          onClose={() => setDeciding(null)}
          actions={
            <Button variant="primary" onClick={decide}>
              {t('common.confirm')}
            </Button>
          }
        >
          <p>{deciding.cs.title}</p>
          <Field label={t('cs.comment')} hint={t('cs.commentHint')}>
            {(id) => <textarea id={id} className="field" value={comment} onChange={(e) => setComment(e.target.value)} />}
          </Field>
        </Dialog>
      ) : null}
    </>
  );
}
