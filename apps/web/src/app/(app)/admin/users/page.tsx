'use client';

import { Badge, Button, ErrorBox, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { displayName, parseName } from '@/lib/people';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';

const ROLES = ['administrator', 'architect', 'contributor', 'viewer', 'auditor'];

export default function UsersPage() {
  const { t, locale, fmtDateTime } = useI18n();
  const { me } = useMe();
  const { toast } = useToast();
  const onError = useErrorToast();
  const list = useFetch<any[]>('/admin/users');

  async function act(path: string, method: 'POST' | 'PATCH', body?: unknown, message = t('users.updated')) {
    try {
      await api(path, { method, body });
      toast(message);
      list.reload();
    } catch (e) {
      onError(e);
    }
  }

  return (
    <>
      <PageHead eyebrow={t('nav.sec.admin')} title={t('users.title')} lede={t('users.lede')} />
      <ErrorBox error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? <Loading /> : null}
      <div className="atlas-surface table-scroll">
        <table className="data-table">
          <caption className="sr-only">{t('users.title')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('sec.name')}</th>
              <th scope="col">{t('login.username')}</th>
              <th scope="col">{t('sec.role')}</th>
              <th scope="col">{t('users.state')}</th>
              <th scope="col">{t('sec.mfa')}</th>
              <th scope="col">{t('users.lastLogin')}</th>
              <th scope="col" className="num">
                {t('sec.sessions')}
              </th>
              <th scope="col">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(list.data ?? []).map((u) => {
              const self = u.id === me.id;
              return (
                <tr key={u.id}>
                  <td>
                    <strong>{displayName(u.name, locale)}</strong>
                    <div className="small">{parseName(u.name).title}</div>
                  </td>
                  <td className="mono">{u.username}</td>
                  <td>
                    <label className="sr-only" htmlFor={`role-${u.id}`}>
                      {t('sec.role')}
                    </label>
                    <select id={`role-${u.id}`} className="field" value={u.role} disabled={self} onChange={(e) => act(`/admin/users/${u.id}`, 'PATCH', { role: e.target.value })}>
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {t(`role.${r}`)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {u.locked ? <Badge tone="danger">{t('users.locked')}</Badge> : u.status === 'active' ? <Badge tone="success">{t('users.active')}</Badge> : <Badge tone="warning">{t('users.disabled')}</Badge>}
                  </td>
                  <td>{u.mfaEnabled ? <Badge tone="success">{t('common.on')}</Badge> : <Badge>{t('common.off')}</Badge>}</td>
                  <td>{u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : '—'}</td>
                  <td className="num">{u.activeSessions}</td>
                  <td>
                    <div className="row">
                      {u.locked ? (
                        <Button size="sm" onClick={() => act(`/admin/users/${u.id}/unlock`, 'POST', undefined, t('users.unlocked'))}>
                          {t('users.unlock')}
                        </Button>
                      ) : null}
                      {u.mfaEnabled ? (
                        <Button size="sm" onClick={() => act(`/admin/users/${u.id}/reset-mfa`, 'POST', undefined, t('users.mfaReset'))}>
                          {t('users.resetMfa')}
                        </Button>
                      ) : null}
                      {u.activeSessions > 0 && !self ? (
                        <Button size="sm" onClick={() => act(`/admin/users/${u.id}/revoke-sessions`, 'POST', undefined, t('sec.sessionRevoked'))}>
                          {t('users.revokeSessions')}
                        </Button>
                      ) : null}
                      {!self ? (
                        <Button size="sm" variant={u.status === 'active' ? 'danger' : undefined} onClick={() => act(`/admin/users/${u.id}`, 'PATCH', { status: u.status === 'active' ? 'disabled' : 'active' })}>
                          {u.status === 'active' ? t('users.disable') : t('users.enable')}
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="small" style={{ marginTop: 12 }}>
        {t('users.note')}
      </p>
    </>
  );
}
