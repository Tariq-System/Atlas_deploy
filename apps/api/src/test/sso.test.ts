import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as crypto from 'node:crypto';
import * as http from 'node:http';
import { AddressInfo } from 'node:net';
import { Client, Harness, makeClient, startHarness } from './harness';

let h: Harness;
let admin: Client;
let anon: Client;

// ---------------------------------------------------------------- mock OpenID Connect provider
let idp: http.Server;
let issuer: string;
let privateKey: crypto.KeyObject;
let jwk: any;
const codes = new Map<string, { nonce: string; challenge: string; username: string; sub: string }>();

async function startOidcProvider() {
  const { generateKeyPair, exportJWK } = await import('jose');
  const kp = await generateKeyPair('RS256', { extractable: true });
  privateKey = kp.privateKey as any;
  jwk = { ...(await exportJWK(kp.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  idp = http.createServer(async (req, res) => {
    const url = new URL(req.url!, issuer);
    if (url.pathname === '/.well-known/openid-configuration') {
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ issuer, authorization_endpoint: `${issuer}/authorize`, token_endpoint: `${issuer}/token`, jwks_uri: `${issuer}/jwks` }));
    } else if (url.pathname === '/jwks') {
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ keys: [jwk] }));
    } else if (url.pathname === '/token' && req.method === 'POST') {
      const body = await new Promise<string>((r) => {
        let d = '';
        req.on('data', (c) => (d += c));
        req.on('end', () => r(d));
      });
      const p = new URLSearchParams(body);
      const entry = codes.get(p.get('code') ?? '');
      const challenge = crypto.createHash('sha256').update(p.get('code_verifier') ?? '').digest('base64url');
      if (!entry || entry.challenge !== challenge || p.get('client_secret') !== 'idp-secret') {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'invalid_grant' }));
        return;
      }
      codes.delete(p.get('code')!);
      const { SignJWT } = await import('jose');
      const idToken = await new SignJWT({ preferred_username: entry.username, nonce: entry.nonce })
        .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
        .setIssuer(issuer)
        .setAudience('atlas-client')
        .setSubject(entry.sub)
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(privateKey);
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ id_token: idToken, access_token: 'a', token_type: 'Bearer' }));
    } else {
      res.statusCode = 404;
      res.end();
    }
  });
  await new Promise<void>((r) => idp.listen(0, '127.0.0.1', r));
  issuer = `http://127.0.0.1:${(idp.address() as AddressInfo).port}`;
}

/** What the browser does: follow the authorize URL, sign the user in at the provider, get a code. */
function authorize(authUrl: string, username: string, sub: string): { code: string; state: string } {
  const u = new URL(authUrl);
  const code = crypto.randomBytes(8).toString('hex');
  codes.set(code, { nonce: u.searchParams.get('nonce')!, challenge: u.searchParams.get('code_challenge')!, username, sub });
  expect(u.searchParams.get('code_challenge_method')).toBe('S256');
  expect(u.searchParams.get('redirect_uri')).toContain('/sso/oidc/callback');
  return { code, state: u.searchParams.get('state')! };
}

beforeAll(async () => {
  h = await startHarness();
  admin = await h.login('theeb.alqahtani');
  anon = makeClient(h.url, null);
  await startOidcProvider();
});
afterAll(async () => {
  idp?.close();
  await h?.close();
});

describe('OpenID Connect sign-in', () => {
  it('is off until an administrator configures it; only administrators can configure it', async () => {
    expect((await anon.get('/auth/sso/providers?org=al-noor')).body).toEqual([]);
    expect((await anon.get('/auth/oidc/start?org=al-noor')).status).toBe(404);
    const sara = await h.login('sara.almutairi');
    expect((await sara.put('/admin/sso/oidc', { enabled: true, config: {} })).status).toBe(403);
    expect((await admin.put('/admin/sso/oidc', { enabled: true, config: { issuer: 'http://evil.example.com', clientId: 'x' } })).status).toBe(400); // plain http is only allowed for localhost
    const save = await admin.put('/admin/sso/oidc', { enabled: true, config: { issuer, clientId: 'atlas-client', clientSecret: 'idp-secret' } });
    expect(save.status).toBe(200);
    expect((await anon.get('/auth/sso/providers?org=al-noor')).body).toEqual([{ kind: 'oidc' }]);
  });

  it('never returns the client secret and stores it encrypted', async () => {
    const s = (await admin.get('/admin/sso')).body;
    expect(JSON.stringify(s)).not.toContain('idp-secret');
    expect(s.providers.oidc.config.clientSecretSet).toBe(true);
    const raw = await h.db.owner(async (q) => (await q.query("select config from sso_providers where kind = 'oidc'")).rows[0].config);
    expect(JSON.stringify(raw)).not.toContain('idp-secret');
  });

  it('signs in an existing user (authorization code + PKCE, id token verified)', async () => {
    const start = await anon.get('/auth/oidc/start?org=al-noor');
    expect(start.status).toBe(200);
    const { code, state } = authorize(start.body.url, 'noura.alshammari', 'sub-noura');
    const cb = await anon.post('/auth/oidc/callback', { org: 'al-noor', code, state });
    expect(cb.status).toBe(201);
    expect(cb.body.user.username).toBe('noura.alshammari');
    const me = await makeClient(h.url, cb.body.token).get('/auth/me');
    expect(me.body.role).toBe('architect');
    expect((await admin.get('/admin/audit?action=auth.sso_login')).body.total).toBeGreaterThanOrEqual(1);
    // the state cannot be replayed
    expect((await anon.post('/auth/oidc/callback', { org: 'al-noor', code, state })).status).toBe(400);
  });

  it('never creates accounts: unknown identities are refused', async () => {
    const start = await anon.get('/auth/oidc/start?org=al-noor');
    const { code, state } = authorize(start.body.url, 'stranger', 'sub-x');
    const cb = await anon.post('/auth/oidc/callback', { org: 'al-noor', code, state });
    expect(cb.status).toBe(403);
    expect(cb.body.code).toBe('sso_user_not_found');
    expect((await h.db.owner(async (q) => Number((await q.query('select count(*)::int as n from users')).rows[0].n)))).toBe(7);
  });

  it('refuses a wrong state, a bad code and disabled users', async () => {
    const start = await anon.get('/auth/oidc/start?org=al-noor');
    const { code } = authorize(start.body.url, 'sara.almutairi', 's');
    expect((await anon.post('/auth/oidc/callback', { org: 'al-noor', code, state: 'forged' })).status).toBe(400);
    const s2 = await anon.get('/auth/oidc/start?org=al-noor');
    const a2 = authorize(s2.body.url, 'sara.almutairi', 's');
    expect((await anon.post('/auth/oidc/callback', { org: 'al-noor', code: 'wrong', state: a2.state })).status).toBe(401);
    const users = (await admin.get('/admin/users')).body;
    const lina = users.find((u: any) => u.username === 'lina.alqasim');
    await admin.patch(`/admin/users/${lina.id}`, { status: 'disabled' });
    const s3 = await anon.get('/auth/oidc/start?org=al-noor');
    const a3 = authorize(s3.body.url, 'lina.alqasim', 'lina');
    expect((await anon.post('/auth/oidc/callback', { org: 'al-noor', code: a3.code, state: a3.state })).status).toBe(403);
    await admin.patch(`/admin/users/${lina.id}`, { status: 'active' });
  });

  it('rejects an id token with a wrong nonce', async () => {
    const start = await anon.get('/auth/oidc/start?org=al-noor');
    const u = new URL(start.body.url);
    const code = 'c' + crypto.randomBytes(4).toString('hex');
    codes.set(code, { nonce: 'different-nonce', challenge: u.searchParams.get('code_challenge')!, username: 'sara.almutairi', sub: 's' });
    expect((await anon.post('/auth/oidc/callback', { org: 'al-noor', code, state: u.searchParams.get('state') })).status).toBe(401);
  });
});

// ---------------------------------------------------------------------------- SAML
describe('SAML 2.0 sign-in', () => {
  let idpPrivate: crypto.KeyObject;
  let idpPublicPem: string;

  const signedResponse = async (nameId: string, opts: { audience?: string; tamper?: boolean; key?: crypto.KeyObject } = {}) => {
    const { SignedXml } = await import('xml-crypto');
    const now = new Date();
    const later = new Date(now.getTime() + 5 * 60_000);
    const sp = 'https://atlas.test/saml';
    const xml =
      `<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="_r${crypto.randomBytes(6).toString('hex')}" Version="2.0" IssueInstant="${now.toISOString()}" Destination="${h.url}/sso/saml/acs">` +
      `<saml:Issuer>https://idp.test</saml:Issuer><samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status>` +
      `<saml:Assertion ID="_a${crypto.randomBytes(6).toString('hex')}" Version="2.0" IssueInstant="${now.toISOString()}"><saml:Issuer>https://idp.test</saml:Issuer>` +
      `<saml:Subject><saml:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:unspecified">${nameId}</saml:NameID><saml:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer"><saml:SubjectConfirmationData NotOnOrAfter="${later.toISOString()}" Recipient="${h.url}/sso/saml/acs"/></saml:SubjectConfirmation></saml:Subject>` +
      `<saml:Conditions NotBefore="${new Date(now.getTime() - 60_000).toISOString()}" NotOnOrAfter="${later.toISOString()}"><saml:AudienceRestriction><saml:Audience>${opts.audience ?? sp}</saml:Audience></saml:AudienceRestriction></saml:Conditions>` +
      `<saml:AuthnStatement AuthnInstant="${now.toISOString()}"><saml:AuthnContext><saml:AuthnContextClassRef>urn:oasis:names:tc:SAML:2.0:ac:classes:Password</saml:AuthnContextClassRef></saml:AuthnContext></saml:AuthnStatement></saml:Assertion></samlp:Response>`;
    const sig = new SignedXml({
      privateKey: (opts.key ?? idpPrivate).export({ type: 'pkcs8', format: 'pem' }) as string,
      signatureAlgorithm: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256',
      canonicalizationAlgorithm: 'http://www.w3.org/2001/10/xml-exc-c14n#',
    });
    sig.addReference({
      xpath: "//*[local-name(.)='Assertion']",
      digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256',
      transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature', 'http://www.w3.org/2001/10/xml-exc-c14n#'],
    });
    sig.computeSignature(xml, { location: { reference: "//*[local-name(.)='Assertion']/*[local-name(.)='Issuer']", action: 'after' } });
    let out = sig.getSignedXml();
    if (opts.tamper) out = out.replace(nameId, 'theeb.alqahtani');
    return Buffer.from(out).toString('base64');
  };

  beforeAll(() => {
    const kp = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    idpPrivate = kp.privateKey;
    idpPublicPem = kp.publicKey.export({ type: 'spki', format: 'pem' }) as string;
  });

  it('exposes service provider metadata and a sign-in redirect once configured', async () => {
    expect((await anon.get('/auth/saml/start?org=al-noor')).status).toBe(404);
    const save = await admin.put('/admin/sso/saml', {
      enabled: true,
      config: { entryPoint: 'https://idp.test/sso', issuer: 'https://atlas.test/saml', idpCert: idpPublicPem, usernameAttribute: 'nameID' },
    });
    expect(save.status).toBe(200);
    const meta = await fetch(`${h.url}/auth/saml/metadata?org=al-noor`);
    expect(meta.headers.get('content-type')).toContain('xml');
    const xml = await meta.text();
    expect(xml).toContain('EntityDescriptor');
    expect(xml).toContain('https://atlas.test/saml');
    const start = await anon.get('/auth/saml/start?org=al-noor');
    expect(start.body.url).toContain('https://idp.test/sso?SAMLRequest=');
  });

  it('signs in with a validly signed assertion', async () => {
    const res = await anon.post('/auth/saml/acs', { org: 'al-noor', SAMLResponse: await signedResponse('majed.aldosari') });
    expect(res.status).toBe(201);
    expect(res.body.user.username).toBe('majed.aldosari');
    expect(res.body.user.role).toBe('auditor');
  });

  it('rejects a tampered assertion, a wrong signer, a wrong audience and unknown users', async () => {
    expect((await anon.post('/auth/saml/acs', { org: 'al-noor', SAMLResponse: await signedResponse('majed.aldosari', { tamper: true }) })).status).toBe(401);
    const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
    expect((await anon.post('/auth/saml/acs', { org: 'al-noor', SAMLResponse: await signedResponse('majed.aldosari', { key: other }) })).status).toBe(401);
    expect((await anon.post('/auth/saml/acs', { org: 'al-noor', SAMLResponse: await signedResponse('majed.aldosari', { audience: 'https://someone-else' }) })).status).toBe(401);
    const unknown = await anon.post('/auth/saml/acs', { org: 'al-noor', SAMLResponse: await signedResponse('stranger') });
    expect(unknown.status).toBe(403);
    expect((await anon.post('/auth/saml/acs', { org: 'al-noor', SAMLResponse: 'garbage' })).status).toBe(401);
  });
});
