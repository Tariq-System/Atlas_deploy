'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';
import { Icon } from './ui';

export interface NotificationRow {
  id: string;
  kind: string;
  params: Record<string, any>;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export function notificationText(t: ReturnType<typeof useI18n>['t'], n: NotificationRow) {
  const p = { number: n.params.number ?? '', title: n.params.title ?? '', actor: n.params.actor ?? '', count: n.params.count ?? '' };
  return { title: t(`notif.${n.kind}.title`, p), body: t(`notif.${n.kind}.body`, p) };
}

export function NotificationBell() {
  const { t, fmtDateTime } = useI18n();
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const box = useRef<HTMLDivElement>(null);

  const count = useCallback(() => {
    api<{ unread: number }>('/notifications/unread-count')
      .then((r) => setUnread(r.unread))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    count();
    const id = setInterval(count, 30_000);
    return () => clearInterval(id);
  }, [count]);

  useEffect(() => {
    if (!open) return;
    api<{ rows: NotificationRow[]; unread: number }>('/notifications?limit=8')
      .then((r) => {
        setRows(r.rows);
        setUnread(r.unread);
      })
      .catch(() => undefined);
    const onDoc = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function openItem(n: NotificationRow) {
    await api(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => undefined);
    setOpen(false);
    count();
    if (n.link) router.push(n.link);
  }
  async function readAll() {
    await api('/notifications/read-all', { method: 'POST' }).catch(() => undefined);
    setRows((x) => x.map((r) => ({ ...r, readAt: r.readAt ?? new Date().toISOString() })));
    setUnread(0);
  }

  return (
    <div className="notif" ref={box}>
      <button type="button" className="icon-btn" aria-label={unread ? t('notif.bellUnread', { n: unread }) : t('notif.bell')} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
        <Icon name="bell" />
        {unread > 0 ? (
          <span className="notif-badge" aria-hidden="true">
            {unread > 99 ? '99+' : unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className="notif-panel" role="dialog" aria-label={t('notif.title')}>
          <div className="notif-head">
            <strong>{t('notif.title')}</strong>
            <button type="button" className="link-btn" onClick={readAll} disabled={!unread}>
              {t('notif.markAll')}
            </button>
          </div>
          {rows.length === 0 ? (
            <div className="empty">{t('notif.empty')}</div>
          ) : (
            <ul className="notif-list">
              {rows.map((n) => {
                const text = notificationText(t, n);
                return (
                  <li key={n.id} data-unread={!n.readAt}>
                    <button type="button" className="notif-item" onClick={() => openItem(n)}>
                      <span className="notif-title">{text.title}</span>
                      <span className="notif-body">{text.body}</span>
                      <span className="small">{fmtDateTime(n.createdAt)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="notif-foot">
            <Link href="/notifications" onClick={() => setOpen(false)}>
              {t('notif.viewAll')}
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
