import { Inject, Injectable } from '@nestjs/common';
import * as crypto from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { Actor, AuthCtx } from '../common/auth-context';
import { AppConfig, CONFIG } from '../config';
import { DbService, Q, json } from '../db/db.service';
import { AppError, badRequest, forbidden, notFound } from '../errors';
import { CryptoService } from '../security/crypto.service';
import { AuthService, ClientInfo } from './auth.service';

export type SsoKind = 'oidc' | 'saml';

interface OidcConfig {
  issuer: string;
  clientId: string;
  clientSecretEnc?: string;
  scopes: string;
  usernameClaim: string;
  redirectUri?: string;
}

interface SamlConfig {
  entryPoint: string;
  issuer: string;
  idpCert: string;
  callbackUrl?: string;
  usernameAttribute: string;
  wantSigned: boolean;
}

function assertSecureUrl(raw: string, field: string): void {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw badRequest('invalid_url', { field });
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) throw badRequest('url_must_be_https', { field });
}

/** Single sign-on with OpenID Connect and SAML 2.0. Users are never created by SSO: the identity must match an existing account. */
@Injectable()
export class SsoService {
  private readonly discoveryCache = new Map<string, { at: number; doc: any }>();

  constructor(
    private readonly db: DbService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
    private readonly crypto: CryptoService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  // -------------------------------------------------------------- admin

  async getSettings(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const rows = (await q.query('select kind, enabled, config, updated_at from sso_providers')).rows;
      const out: Record<string, any> = {};
      for (const kind of ['oidc', 'saml']) {
        const r = rows.find((x) => x.kind === kind);
        const config = { ...(r?.config ?? {}) };
        if (config.clientSecretEnc) {
          config.clientSecretSet = true;
          delete config.clientSecretEnc;
        }
        out[kind] = { kind, enabled: !!r?.enabled, config, updatedAt: r?.updated_at ?? null };
      }
      const org = (await q.query('select slug from orgs')).rows[0];
      return {
        providers: out,
        orgSlug: org?.slug,
        oidcRedirectUri: `${this.cfg.webOrigin}/sso/oidc/callback`,
        samlCallbackUrl: `${this.cfg.webOrigin}/sso/saml/acs`,
      };
    });
  }

  async saveSettings(ctx: AuthCtx, kind: string, input: { enabled?: boolean; config?: Record<string, any> }) {
    if (kind !== 'oidc' && kind !== 'saml') throw notFound('unknown_provider');
    const incoming = input?.config ?? {};
    return this.db.tx(ctx, async (q) => {
      const existing = (await q.query('select config from sso_providers where kind = $1', [kind])).rows[0]?.config ?? {};
      let config: Record<string, any>;
      if (kind === 'oidc') {
        assertSecureUrl(String(incoming.issuer ?? ''), 'issuer');
        if (!incoming.clientId) throw badRequest('missing_field', { field: 'clientId' });
        config = {
          issuer: String(incoming.issuer).replace(/\/$/, ''),
          clientId: String(incoming.clientId),
          scopes: String(incoming.scopes || 'openid profile email'),
          usernameClaim: String(incoming.usernameClaim || 'preferred_username'),
          redirectUri: incoming.redirectUri ? String(incoming.redirectUri) : undefined,
          clientSecretEnc: incoming.clientSecret ? this.crypto.encryptSecret(String(incoming.clientSecret)) : existing.clientSecretEnc,
        } satisfies OidcConfig;
      } else {
        assertSecureUrl(String(incoming.entryPoint ?? ''), 'entryPoint');
        if (!incoming.issuer) throw badRequest('missing_field', { field: 'issuer' });
        if (!incoming.idpCert) throw badRequest('missing_field', { field: 'idpCert' });
        config = {
          entryPoint: String(incoming.entryPoint),
          issuer: String(incoming.issuer),
          idpCert: String(incoming.idpCert),
          callbackUrl: incoming.callbackUrl ? String(incoming.callbackUrl) : undefined,
          usernameAttribute: String(incoming.usernameAttribute || 'nameID'),
          wantSigned: incoming.wantSigned !== false,
        } satisfies SamlConfig;
      }
      await q.query(
        `insert into sso_providers(org_id, kind, enabled, config, updated_at) values ($1,$2,$3,$4::jsonb, now())
         on conflict (org_id, kind) do update set enabled = excluded.enabled, config = excluded.config, updated_at = now()`,
        [ctx.orgId, kind, !!input.enabled, json(config)],
      );
      await this.audit.log(q, this.auth.actor(ctx), { action: 'sso.settings_changed', entityType: 'sso_provider', entityId: kind, details: { enabled: !!input.enabled } });
      return { ok: true };
    });
  }

  // ------------------------------------------------------------- public

  private async orgFromSlug(slug: string): Promise<string> {
    const orgId = await this.db.tx(null, async (q) => (await q.query<{ o: string | null }>('select sys_org_by_slug($1) as o', [slug || this.cfg.defaultOrgSlug])).rows[0].o);
    if (!orgId) throw notFound('organization_not_found');
    return orgId;
  }

  async publicProviders(slug: string) {
    const orgId = await this.orgFromSlug(slug);
    return this.db.tx({ orgId }, async (q) =>
      (await q.query("select kind from sso_providers where enabled = true order by kind")).rows.map((r) => ({ kind: r.kind as SsoKind })),
    );
  }

  private async loadProvider(q: Q, kind: SsoKind) {
    const r = (await q.query('select enabled, config from sso_providers where kind = $1', [kind])).rows[0];
    if (!r || !r.enabled) throw new AppError(404, 'sso_not_enabled');
    return r.config as any;
  }

  private async discover(issuer: string): Promise<any> {
    const hit = this.discoveryCache.get(issuer);
    if (hit && Date.now() - hit.at < 300_000) return hit.doc;
    const res = await fetch(`${issuer}/.well-known/openid-configuration`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new AppError(502, 'sso_discovery_failed');
    const doc: any = await res.json();
    if (doc.issuer?.replace(/\/$/, '') !== issuer) throw new AppError(502, 'sso_issuer_mismatch');
    for (const f of ['authorization_endpoint', 'token_endpoint', 'jwks_uri']) assertSecureUrl(doc[f], f);
    this.discoveryCache.set(issuer, { at: Date.now(), doc });
    return doc;
  }

  // ------------------------------------------------------------- OpenID Connect

  async oidcStart(slug: string) {
    const orgId = await this.orgFromSlug(slug);
    const cfg = await this.db.tx({ orgId }, (q) => this.loadProvider(q, 'oidc') as Promise<OidcConfig>);
    const doc = await this.discover(cfg.issuer); // network call outside the database transaction
    return this.db.tx({ orgId }, async (q) => {
      const state = this.crypto.randomToken(24);
      const nonce = this.crypto.randomToken(24);
      const verifier = this.crypto.randomToken(48);
      await q.query('delete from sso_states where created_at < now() - interval \'10 minutes\'');
      await q.query('insert into sso_states(org_id, kind, state, nonce, verifier) values ($1,$2,$3,$4,$5)', [orgId, 'oidc', state, nonce, verifier]);
      const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
      const url = new URL(doc.authorization_endpoint);
      url.search = new URLSearchParams({
        response_type: 'code',
        client_id: cfg.clientId,
        redirect_uri: cfg.redirectUri || `${this.cfg.webOrigin}/sso/oidc/callback`,
        scope: cfg.scopes,
        state,
        nonce,
        code_challenge: challenge,
        code_challenge_method: 'S256',
      }).toString();
      return { url: url.toString() };
    });
  }

  async oidcCallback(slug: string, code: string, state: string, client: ClientInfo) {
    if (!code || !state) throw badRequest('invalid_sso_response');
    const orgId = await this.orgFromSlug(slug);
    const { cfg, st } = await this.db.tx({ orgId }, async (q) => {
      const cfg = (await this.loadProvider(q, 'oidc')) as OidcConfig;
      const row = (await q.query('delete from sso_states where state = $1 and kind = $2 returning nonce, verifier, created_at', [state, 'oidc'])).rows[0];
      if (!row || Date.now() - new Date(row.created_at).getTime() > 600_000) throw new AppError(400, 'invalid_sso_state');
      return { cfg, st: row };
    });
    const doc = await this.discover(cfg.issuer);
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: cfg.redirectUri || `${this.cfg.webOrigin}/sso/oidc/callback`,
      client_id: cfg.clientId,
      code_verifier: st.verifier,
    });
    if (cfg.clientSecretEnc) body.set('client_secret', this.crypto.decryptSecret(cfg.clientSecretEnc));
    const tokenRes = await fetch(doc.token_endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body,
      signal: AbortSignal.timeout(8000),
    });
    if (!tokenRes.ok) throw new AppError(401, 'sso_token_exchange_failed');
    const tokens: any = await tokenRes.json();
    if (!tokens.id_token) throw new AppError(401, 'sso_missing_id_token');

    const { createRemoteJWKSet, jwtVerify } = await import('jose');
    let claims: Record<string, any>;
    try {
      const jwks = createRemoteJWKSet(new URL(doc.jwks_uri));
      const verified = await jwtVerify(tokens.id_token, jwks, { issuer: cfg.issuer, audience: cfg.clientId });
      claims = verified.payload as any;
    } catch {
      throw new AppError(401, 'sso_invalid_id_token');
    }
    if (claims.nonce !== st.nonce) throw new AppError(401, 'sso_invalid_nonce');
    const identity = String(claims[cfg.usernameClaim] ?? '').toLowerCase();
    return this.finishLogin(orgId, 'oidc', identity, String(claims.sub ?? ''), client);
  }

  // ----------------------------------------------------------------- SAML 2.0

  private async samlClient(orgId: string, cfg: SamlConfig) {
    const { SAML } = await import('@node-saml/node-saml');
    return new SAML({
      callbackUrl: cfg.callbackUrl || `${this.cfg.webOrigin}/sso/saml/acs`,
      entryPoint: cfg.entryPoint,
      issuer: cfg.issuer,
      idpCert: cfg.idpCert,
      audience: cfg.issuer,
      wantAssertionsSigned: cfg.wantSigned,
      wantAuthnResponseSigned: false,
      disableRequestedAuthnContext: true,
      identifierFormat: null,
      acceptedClockSkewMs: 60_000,
    });
  }

  async samlMetadata(slug: string): Promise<string> {
    const orgId = await this.orgFromSlug(slug);
    return this.db.tx({ orgId }, async (q) => {
      const cfg = (await this.loadProvider(q, 'saml')) as SamlConfig;
      const saml = await this.samlClient(orgId, cfg);
      return saml.generateServiceProviderMetadata(null, null);
    });
  }

  async samlStart(slug: string) {
    const orgId = await this.orgFromSlug(slug);
    return this.db.tx({ orgId }, async (q) => {
      const cfg = (await this.loadProvider(q, 'saml')) as SamlConfig;
      const saml = await this.samlClient(orgId, cfg);
      const url = await saml.getAuthorizeUrlAsync(this.crypto.randomToken(12), undefined, {});
      return { url };
    });
  }

  async samlAcs(slug: string, samlResponse: string, client: ClientInfo) {
    if (!samlResponse) throw badRequest('invalid_sso_response');
    const orgId = await this.orgFromSlug(slug);
    const cfg = await this.db.tx({ orgId }, (q) => this.loadProvider(q, 'saml') as Promise<SamlConfig>);
    const saml = await this.samlClient(orgId, cfg);
    let profile: any;
    try {
      const res = await saml.validatePostResponseAsync({ SAMLResponse: samlResponse });
      profile = res.profile;
    } catch {
      throw new AppError(401, 'sso_invalid_assertion');
    }
    if (!profile) throw new AppError(401, 'sso_invalid_assertion');
    const attr = cfg.usernameAttribute === 'nameID' ? profile.nameID : (profile.attributes?.[cfg.usernameAttribute] ?? profile[cfg.usernameAttribute]);
    const identity = String(Array.isArray(attr) ? attr[0] : (attr ?? '')).toLowerCase();
    return this.finishLogin(orgId, 'saml', identity, String(profile.nameID ?? ''), client);
  }

  // -------------------------------------------------------------- shared

  private async finishLogin(orgId: string, kind: SsoKind, identity: string, subject: string, client: ClientInfo) {
    if (!identity) throw new AppError(401, 'sso_no_identity');
    return this.db.tx({ orgId }, async (q) => {
      const r = await q.query('select * from users where lower(username) = $1 or (external_id is not null and external_id = $2)', [identity, subject]);
      const user = r.rows[0];
      const actor: Actor = { orgId, userId: user?.id, name: user?.username ?? identity, ip: client.ip };
      if (!user) {
        await this.audit.log(q, actor, { action: 'auth.sso_login', entityType: 'user', result: 'denied', details: { kind, reason: 'unknown_user' } });
        throw forbidden('sso_user_not_found');
      }
      if (user.status !== 'active') {
        await this.audit.log(q, actor, { action: 'auth.sso_login', entityType: 'user', entityId: user.id, result: 'denied', details: { kind, reason: 'disabled' } });
        throw forbidden('account_disabled');
      }
      if (subject && !user.external_id) await q.query('update users set external_id = $2 where id = $1', [user.id, subject]);
      await q.query('update users set last_login_at = now() where id = $1', [user.id]);
      const s = await this.auth.createSession(q, user, { ...client, kind });
      await this.audit.log(q, actor, { action: 'auth.sso_login', entityType: 'user', entityId: user.id, details: { kind } });
      return { token: s.token, expiresAt: s.expiresAt.toISOString(), mfaRequired: false, user: this.auth.toView(user) };
    });
  }
}
