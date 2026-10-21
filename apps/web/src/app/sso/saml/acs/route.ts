import { NextRequest, NextResponse } from 'next/server';
import { API_ORIGIN, DEFAULT_ORG, SESSION_COOKIE, cookieOptions, forwardHeaders } from '@/lib/server';

export const dynamic = 'force-dynamic';

/** Assertion consumer service: the identity provider posts the signed SAML response here. */
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const samlResponse = form?.get('SAMLResponse');
  const fail = (reason: string) => NextResponse.redirect(new URL(`/login?sso_error=${encodeURIComponent(reason)}`, req.url), 303);
  if (typeof samlResponse !== 'string') return fail('invalid_sso_response');
  const upstream = await fetch(`${API_ORIGIN}/auth/saml/acs`, {
    method: 'POST',
    headers: { ...forwardHeaders(req), 'content-type': 'application/json' },
    body: JSON.stringify({ org: DEFAULT_ORG, SAMLResponse: samlResponse }),
    cache: 'no-store',
  }).catch(() => null);
  if (!upstream) return fail('api_unreachable');
  const data: any = await upstream.json().catch(() => ({}));
  if (!upstream.ok) return fail(data.code ?? 'unknown');
  const res = NextResponse.redirect(new URL('/', req.url), 303);
  res.cookies.set(SESSION_COOKIE, data.token, cookieOptions(req, new Date(data.expiresAt)));
  return res;
}
