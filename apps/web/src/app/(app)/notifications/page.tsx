'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button, Empty, ErrorBox, Loading, PageHead, Pager } from '@/components/ui';
import { NotificationRow, notificationText } from '@/components/NotificationBell';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

const LIMIT = 25;

export default function NotificationsPage() {
  const { t, fmtDateTime } = useI18n();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [offset, setOffset] = useState(0);
  const list = useFetch<{ total: number; unread: number; rows: NotificationRow[] }>(`/notifications?limit=${LIMIT}&offset=${offset}${unreadOnly ? '&unread=true' : ''}`);

  async function readAll() {
    await api('/notifications/read-all', { method: 'POST' });
    list.reload();
  }
  async function read(id: string) {
    await api(`/notifications/${id}/read`, { method: 'POST' });
    list.reload();
  }

  return (
    <>
      <PageHead
        eyebrow={t('nav.sec.governance')}
        title={t('notif.title')}
        lede={t('notif.lede')}
        actions={
          <Button onClick={readAll} disabled={!list.data?.unread}>
            {t('notif.markAll')}
          </Button>
        }
      />
      <label className="check" style={{ marginBottom: 12 }}>
        <input
          type="checkbox"
          checked={unreadOnly}
          onChange={(e) => {
            setUnreadOnly(e.target.checked);
            setOffset(0);
          }}
        />
        {t('notif.unreadOnly')}
      </label>
      <ErrorBox error={list.error} onRetry={list.reload} />
      <div className="atlas-surface">
        {list.loading && !list.data ? <Loading /> : null}
        {list.data && list.data.rows.length === 0 ? <Empty>{t('notif.empty')}</Empty> : null}
        <ul className="rel-list">
          {(list.data?.rows ?? []).map((n) => {
            const text = notificationText(t, n);
            return (
              <li key={n.id} style={{ background: n.readAt ? undefined : 'var(--accent-bg)' }}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <strong>{text.title}</strong>
                  <div className="small">{text.body}</div>
                  <div className="small">{fmtDateTime(n.createdAt)}</div>
                </div>
                {!n.readAt ? <Badge tone="accent">{t('notif.new')}</Badge> : null}
                {n.link ? (
                  <Link className="atlas-btn" href={n.link} onClick={() => !n.readAt && read(n.id)}>
                    {t('approvals.open')}
                  </Link>
                ) : null}
                {!n.readAt ? (
                  <Button size="sm" variant="ghost" onClick={() => read(n.id)}>
                    {t('notif.markRead')}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
        {list.data ? <Pager total={list.data.total} offset={offset} limit={LIMIT} onChange={setOffset} /> : null}
      </div>
    </>
  );
}
