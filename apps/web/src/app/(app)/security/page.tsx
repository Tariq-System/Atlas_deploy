'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Badge, Button, Dialog, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { RoleBadge } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { displayName, parseName } from '@/lib/people';
import { useMe } from '@/lib/me';
import { errorMessage, useI18n } from '@/i18n';

export default function SecurityPage() {
  const { t, locale } = useI18n();
  const { me } = useMe();
  const profile = parseName(me.name);
  return (
    <>
      <PageHead eyebrow={t('nav.mySecurity')} title={t('sec.title')} lede={t('sec.lede')} />
      <section className="atlas-surface section" data-pad="true" aria-labelledby="h-profile">
        <h2 id="h-profile" style={{ fontSize: 17, marginBottom: 12 }}>
          {t('sec.profile')}
        </h2>
        <dl className="kv">
          <dt>{t('login.username')}</dt>
          <dd className="mono">{me.username}</dd>
          <dt>{t('sec.name')}</dt>
          <dd>{displayName(me.name, locale)}</dd>
          {profile.title ? (
            <>
              <dt>{t('sec.jobTitle')}</dt>
              <dd>{profile.title}</dd>
            </>
          ) : null}
          <dt>{t('sec.role')}</dt>
          <dd>
            <RoleBadge role={me.role} />
          </dd>
        </dl>
      </section>
      <MfaSection />
      <SessionsSection />
      <TokensSection />
      <PasswordSection />
    </>
  );
}

/* --------------------------------------------------------------------- MFA */
function MfaSection() {
  const { t } = useI18n();
  const { me } = useMe();
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(me.mfaEnabled);
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [qr, setQr] = useState('');
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  const [disabling, setDisabling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!setup) return;
    QRCode.toDataURL(setup.otpauthUri, { margin: 1, width: 192 })
      .then(setQr)
      .catch(() => setQr(''));
  }, [setup]);

  async function begin() {
    setError(null);
    try {
      setSetup(await api('/auth/mfa/setup', { method: 'POST' }));
    } catch (e: any) {
      setError(errorMessage(t, e.code, e.params));
    }
  }
  async function enable(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const r = await api<{ recoveryCodes: string[] }>('/auth/mfa/enable', { method: 'POST', body: { code } });
      setCodes(r.recoveryCodes);
      setEnabled(true);
      setSetup(null);
      setCode('');
      toast(t('sec.mfaEnabled'));
    } catch (e: any) {
      setError(errorMessage(t, e.code, e.params));
    }
  }

  return (
    <section className="atlas-surface section" data-pad="true" aria-labelledby="h-mfa">
      <div className="row-between">
        <h2 id="h-mfa" style={{ fontSize: 17 }}>
          {t('sec.mfa')}
        </h2>
        <Badge tone={enabled ? 'success' : 'warning'}>{enabled ? t('common.on') : t('common.off')}</Badge>
      </div>
      <p className="small">{t('sec.mfaHelp')}</p>
      {codes ? (
        <div className="banner" data-tone="warning" role="alert">
          <div>
            <p>
              <strong>{t('sec.recoveryCodes')}</strong>
            </p>
            <p className="small">{t('sec.recoveryHelp')}</p>
            <div className="code-box">{codes.join('   ')}</div>
          </div>
        </div>
      ) : null}
      {!enabled && !setup ? <Button variant="primary" onClick={begin}>{t('sec.mfaSetup')}</Button> : null}
      {setup ? (
        <form onSubmit={enable} className="stack" noValidate>
          <p>{t('sec.mfaScan')}</p>
          {qr ? <img src={qr} alt={t('sec.qrAlt')} width={192} height={192} /> : null}
          <p className="small">{t('sec.mfaManual')}</p>
          <div className="code-box">{setup.secret}</div>
          <Field label={t('sec.mfaCode')}>{(id) => <input id={id} className="field" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} style={{ maxWidth: 180 }} />}</Field>
          <div className="row">
            <Button variant="primary" type="submit" disabled={code.trim().length < 6}>
              {t('sec.mfaConfirm')}
            </Button>
            <Button onClick={() => setSetup(null)}>{t('common.cancel')}</Button>
          </div>
        </form>
      ) : null}
      {enabled && !setup ? (
        <Button variant="danger" onClick={() => setDisabling(true)}>
          {t('sec.mfaDisable')}
        </Button>
      ) : null}
      {error ? (
        <div className="banner" data-tone="danger" role="alert" style={{ marginTop: 12 }}>
          <p>{error}</p>
        </div>
      ) : null}
      {disabling ? (
        <DisableMfa
          onClose={() => setDisabling(false)}
          onDone={() => {
            setDisabling(false);
            setEnabled(false);
            setCodes(null);
            toast(t('sec.mfaDisabled'));
          }}
        />
      ) : null}
    </section>
  );
}

function DisableMfa({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/auth/mfa/disable', { method: 'POST', body: { password, code } });
      onDone();
    } catch (err: any) {
      setError(errorMessage(t, err.code, err.params));
    }
  }
  return (
    <Dialog
      title={t('sec.mfaDisable')}
      onClose={onClose}
      actions={
        <button type="submit" form="mfa-off" className="atlas-btn" data-variant="danger" disabled={!password || code.length < 6}>
          {t('sec.mfaDisable')}
        </button>
      }
    >
      <form id="mfa-off" className="stack" onSubmit={submit} noValidate>
        <Field label={t('login.password')}>{(id) => <input id={id} className="field" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        <Field label={t('sec.mfaCode')}>{(id) => <input id={id} className="field" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />}</Field>
        {error ? (
          <div className="banner" data-tone="danger" role="alert">
            <p>{error}</p>
          </div>
        ) : null}
      </form>
    </Dialog>
  );
}

/* ---------------------------------------------------------------- sessions */
function SessionsSection() {
  const { t, fmtDateTime } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const list = useFetch<any[]>('/auth/sessions');
  async function revoke(id: string) {
    try {
      await api(`/auth/sessions/${id}`, { method: 'DELETE' });
      toast(t('sec.sessionRevoked'));
      list.reload();
    } catch (e) {
      onError(e);
    }
  }
  async function revokeOthers() {
    try {
      await api('/auth/sessions/revoke-others', { method: 'POST' });
      toast(t('sec.sessionRevoked'));
      list.reload();
    } catch (e) {
      onError(e);
    }
  }
  return (
    <section className="atlas-surface section" data-pad="true" aria-labelledby="h-sessions">
      <div className="row-between">
        <h2 id="h-sessions" style={{ fontSize: 17 }}>
          {t('sec.sessions')}
        </h2>
        <Button size="sm" onClick={revokeOthers} disabled={(list.data?.length ?? 0) < 2}>
          {t('sec.revokeOthers')}
        </Button>
      </div>
      <ErrorBox error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? <Loading /> : null}
      <div className="table-scroll">
        <table className="data-table">
          <caption className="sr-only">{t('sec.sessions')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('sec.device')}</th>
              <th scope="col">{t('sec.address')}</th>
              <th scope="col">{t('sec.started')}</th>
              <th scope="col">{t('sec.lastSeen')}</th>
              <th scope="col">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(list.data ?? []).map((s) => (
              <tr key={s.id}>
                <td>
                  <div className="small" style={{ maxWidth: 320, overflowWrap: 'anywhere' }}>
                    {s.user_agent || '—'}
                  </div>
                  <Badge>{t(`sec.kind.${s.kind}`)}</Badge>
                </td>
                <td className="mono">{s.ip || '—'}</td>
                <td>{fmtDateTime(s.created_at)}</td>
                <td>{fmtDateTime(s.last_seen_at)}</td>
                <td>{s.current ? <Badge tone="success">{t('sec.current')}</Badge> : <Button size="sm" onClick={() => revoke(s.id)}>{t('sec.revoke')}</Button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- API tokens */
function TokensSection() {
  const { t, fmtDateTime } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const list = useFetch<any[]>('/auth/tokens');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [scope, setScope] = useState('read');
  const [days, setDays] = useState('90');
  const [created, setCreated] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await api<{ token: string }>('/auth/tokens', { method: 'POST', body: { name, scope, expiresInDays: days ? Number(days) : undefined } });
      setCreated(r.token);
      setCreating(false);
      setName('');
      list.reload();
    } catch (err) {
      onError(err);
    }
  }
  async function revoke(id: string) {
    try {
      await api(`/auth/tokens/${id}`, { method: 'DELETE' });
      toast(t('sec.tokenRevoked'));
      list.reload();
    } catch (e) {
      onError(e);
    }
  }
  return (
    <section className="atlas-surface section" data-pad="true" aria-labelledby="h-tokens">
      <div className="row-between">
        <h2 id="h-tokens" style={{ fontSize: 17 }}>
          {t('sec.tokens')}
        </h2>
        <Button size="sm" onClick={() => setCreating(true)}>
          <Icon name="plus" /> {t('sec.newToken')}
        </Button>
      </div>
      <p className="small">{t('sec.tokensHelp')}</p>
      {created ? (
        <div className="banner" data-tone="warning" role="alert">
          <div style={{ minWidth: 0 }}>
            <p>
              <strong>{t('sec.tokenCreated')}</strong>
            </p>
            <div className="code-box">{created}</div>
          </div>
          <Button size="sm" onClick={() => navigator.clipboard?.writeText(created).then(() => toast(t('common.copied')))}>
            <Icon name="copy" /> {t('common.copy')}
          </Button>
        </div>
      ) : null}
      <div className="table-scroll">
        <table className="data-table">
          <caption className="sr-only">{t('sec.tokens')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('repo.name')}</th>
              <th scope="col">{t('sec.scope')}</th>
              <th scope="col">{t('sec.lastUsed')}</th>
              <th scope="col">{t('sec.expires')}</th>
              <th scope="col">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(list.data ?? []).map((tk) => (
              <tr key={tk.id}>
                <td>{tk.name}</td>
                <td>
                  <Badge>{t(`sec.scope.${tk.scope}`)}</Badge>
                </td>
                <td>{tk.last_used_at ? fmtDateTime(tk.last_used_at) : '—'}</td>
                <td>{tk.expires_at ? fmtDateTime(tk.expires_at) : t('sec.never')}</td>
                <td>{tk.revoked_at ? <Badge tone="danger">{t('sec.revokedBadge')}</Badge> : <Button size="sm" variant="danger" onClick={() => revoke(tk.id)}>{t('sec.revoke')}</Button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {creating ? (
        <Dialog
          title={t('sec.newToken')}
          onClose={() => setCreating(false)}
          actions={
            <button type="submit" form="token-form" className="atlas-btn" data-variant="primary" disabled={!name.trim()}>
              {t('common.create')}
            </button>
          }
        >
          <form id="token-form" className="stack" onSubmit={create} noValidate>
            <Field label={t('repo.name')}>{(id) => <input id={id} className="field" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />}</Field>
            <Field label={t('sec.scope')}>
              {(id) => (
                <select id={id} className="field" value={scope} onChange={(e) => setScope(e.target.value)}>
                  <option value="read">{t('sec.scope.read')}</option>
                  <option value="write">{t('sec.scope.write')}</option>
                </select>
              )}
            </Field>
            <Field label={t('sec.expiresInDays')}>{(id) => <input id={id} className="field" type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />}</Field>
          </form>
        </Dialog>
      ) : null}
    </section>
  );
}

/* ----------------------------------------------------------------- password */
function PasswordSection() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api('/auth/password', { method: 'POST', body: { current, next } });
      toast(t('sec.passwordChanged'));
      setCurrent('');
      setNext('');
    } catch (err: any) {
      setError(errorMessage(t, err.code, err.params));
    }
  }
  return (
    <section className="atlas-surface section" data-pad="true" aria-labelledby="h-pw">
      <h2 id="h-pw" style={{ fontSize: 17, marginBottom: 8 }}>
        {t('sec.password')}
      </h2>
      <form onSubmit={submit} className="stack" style={{ maxWidth: 420 }} noValidate>
        <Field label={t('sec.currentPassword')}>{(id) => <input id={id} className="field" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}</Field>
        <Field label={t('sec.newPassword')} hint={t('sec.passwordHint')}>
          {(id) => <input id={id} className="field" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />}
        </Field>
        {error ? (
          <div className="banner" data-tone="danger" role="alert">
            <p>{error}</p>
          </div>
        ) : null}
        <div className="row">
          <Button variant="primary" type="submit" disabled={!current || next.length < 12}>
            {t('sec.changePassword')}
          </Button>
        </div>
      </form>
    </section>
  );
}
