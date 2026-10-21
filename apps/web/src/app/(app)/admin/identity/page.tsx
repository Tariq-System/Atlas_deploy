'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, ErrorBox, Field, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';

export default function IdentityPage() {
  const { t } = useI18n();
  const settings = useFetch<any>('/admin/sso');
  return (
    <>
      <PageHead eyebrow={t('nav.sec.admin')} title={t('idp.title')} lede={t('idp.lede')} />
      <ErrorBox error={settings.error} onRetry={settings.reload} />
      {settings.loading && !settings.data ? <Loading /> : null}
      {settings.data ? (
        <div className="stack">
          <div className="banner" data-tone="info" role="note">
            <p>{t('idp.noProvisioning')}</p>
          </div>
          <OidcForm data={settings.data} onSaved={settings.reload} />
          <SamlForm data={settings.data} onSaved={settings.reload} />
        </div>
      ) : null}
    </>
  );
}

function OidcForm({ data, onSaved }: { data: any; onSaved: () => void }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const p = data.providers.oidc;
  const [enabled, setEnabled] = useState(p.enabled);
  const [issuer, setIssuer] = useState(p.config.issuer ?? '');
  const [clientId, setClientId] = useState(p.config.clientId ?? '');
  const [secret, setSecret] = useState('');
  const [scopes, setScopes] = useState(p.config.scopes ?? 'openid profile email');
  const [claim, setClaim] = useState(p.config.usernameClaim ?? 'preferred_username');
  useEffect(() => setEnabled(p.enabled), [p.enabled]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/admin/sso/oidc', { method: 'PUT', body: { enabled, config: { issuer, clientId, clientSecret: secret || undefined, scopes, usernameClaim: claim } } });
      toast(t('idp.saved'));
      setSecret('');
      onSaved();
    } catch (err) {
      onError(err);
    }
  }
  return (
    <section className="atlas-surface" data-pad="true" aria-labelledby="h-oidc">
      <div className="row-between">
        <h2 id="h-oidc" style={{ fontSize: 17 }}>
          OpenID Connect
        </h2>
        <Badge tone={p.enabled ? 'success' : undefined}>{p.enabled ? t('common.on') : t('common.off')}</Badge>
      </div>
      <form onSubmit={save} className="stack" noValidate>
        <p className="small">
          {t('idp.redirectUri')}: <span className="mono">{data.oidcRedirectUri}</span>
        </p>
        <label className="check">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          {t('idp.enable')}
        </label>
        <div className="form-grid">
          <Field label={t('idp.issuer')}>{(id) => <input id={id} className="field mono" dir="ltr" value={issuer} onChange={(e) => setIssuer(e.target.value)} placeholder="https://login.example.com/realms/atlas" />}</Field>
          <Field label={t('idp.clientId')}>{(id) => <input id={id} className="field mono" dir="ltr" value={clientId} onChange={(e) => setClientId(e.target.value)} />}</Field>
          <Field label={t('idp.clientSecret')} hint={p.config.clientSecretSet ? t('idp.secretSet') : undefined}>
            {(id) => <input id={id} className="field" type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} />}
          </Field>
          <Field label={t('idp.scopes')}>{(id) => <input id={id} className="field mono" dir="ltr" value={scopes} onChange={(e) => setScopes(e.target.value)} />}</Field>
          <Field label={t('idp.usernameClaim')} hint={t('idp.usernameClaimHint')}>
            {(id) => <input id={id} className="field mono" dir="ltr" value={claim} onChange={(e) => setClaim(e.target.value)} />}
          </Field>
        </div>
        <div className="row">
          <Button variant="primary" type="submit" disabled={!issuer || !clientId}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </section>
  );
}

function SamlForm({ data, onSaved }: { data: any; onSaved: () => void }) {
  const { t } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const p = data.providers.saml;
  const [enabled, setEnabled] = useState(p.enabled);
  const [entryPoint, setEntryPoint] = useState(p.config.entryPoint ?? '');
  const [issuer, setIssuer] = useState(p.config.issuer ?? '');
  const [cert, setCert] = useState(p.config.idpCert ?? '');
  const [attr, setAttr] = useState(p.config.usernameAttribute ?? 'nameID');
  useEffect(() => setEnabled(p.enabled), [p.enabled]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/admin/sso/saml', { method: 'PUT', body: { enabled, config: { entryPoint, issuer, idpCert: cert, usernameAttribute: attr, wantSigned: true } } });
      toast(t('idp.saved'));
      onSaved();
    } catch (err) {
      onError(err);
    }
  }
  return (
    <section className="atlas-surface" data-pad="true" aria-labelledby="h-saml">
      <div className="row-between">
        <h2 id="h-saml" style={{ fontSize: 17 }}>
          SAML 2.0
        </h2>
        <Badge tone={p.enabled ? 'success' : undefined}>{p.enabled ? t('common.on') : t('common.off')}</Badge>
      </div>
      <form onSubmit={save} className="stack" noValidate>
        <p className="small">
          {t('idp.acsUrl')}: <span className="mono">{data.samlCallbackUrl}</span>
          <br />
          {t('idp.metadata')}: <a href={`/api/proxy/auth/saml/metadata?org=${data.orgSlug}`} target="_blank" rel="noreferrer">/auth/saml/metadata</a>
        </p>
        <label className="check">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          {t('idp.enable')}
        </label>
        <div className="form-grid">
          <Field label={t('idp.entryPoint')}>{(id) => <input id={id} className="field mono" dir="ltr" value={entryPoint} onChange={(e) => setEntryPoint(e.target.value)} placeholder="https://idp.example.com/sso" />}</Field>
          <Field label={t('idp.spIssuer')} hint={t('idp.spIssuerHint')}>
            {(id) => <input id={id} className="field mono" dir="ltr" value={issuer} onChange={(e) => setIssuer(e.target.value)} />}
          </Field>
          <Field label={t('idp.usernameAttribute')} hint={t('idp.usernameAttributeHint')}>
            {(id) => <input id={id} className="field mono" dir="ltr" value={attr} onChange={(e) => setAttr(e.target.value)} />}
          </Field>
        </div>
        <Field label={t('idp.certificate')}>{(id) => <textarea id={id} className="field mono" dir="ltr" rows={6} value={cert} onChange={(e) => setCert(e.target.value)} />}</Field>
        <div className="row">
          <Button variant="primary" type="submit" disabled={!entryPoint || !issuer || !cert}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </section>
  );
}
