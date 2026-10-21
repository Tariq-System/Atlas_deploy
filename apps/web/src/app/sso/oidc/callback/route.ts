import { NextRequest, NextResponse } from 'next/server';
import { API_ORIGIN, DEFAULT_ORG, SESSION_COOKIE, cookieOptions, forwardHeaders } from '@/lib/server';

export const dynamic = 'force-dynamic';

/** Return address of the OpenID Connect provider: exchange the code on the server and start the session. */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const fail = (reason: string) => NextResponse.redirect(new URL(`/login?sso_error=${encodeURIComponent(reason)}`, req.url), 303);
  if (!code || !state) return fail('invalid_sso_response');
  const upstream = await fetch(`${API_ORIGIN}/auth/oidc/callback`, {
    method: 'POST',
    headers: { ...forwardHeaders(req), 'content-type': 'application/json' },
    body: JSON.stringify({ org: DEFAULT_ORG, code, state }),
    cache: 'no-store',
  }).catch(() => null);
  if (!upstream) return fail('api_unreachable');
  const data: any = await upstream.json().catch(() => ({}));
  if (!upstream.ok) return fail(data.code ?? 'unknown');
  const res = NextResponse.redirect(new URL('/', req.url), 303);
  res.cookies.set(SESSION_COOKIE, data.token, cookieOptions(req, new Date(data.expiresAt)));
  return res;
}
