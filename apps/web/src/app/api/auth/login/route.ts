import { NextRequest, NextResponse } from 'next/server';
import { API_ORIGIN, SESSION_COOKIE, cookieOptions, forwardHeaders } from '@/lib/server';

export const dynamic = 'force-dynamic';

/** Sign in: the API returns a session token; it is stored in an HTTP-only cookie and never sent to the page. */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ code: 'invalid_json' }, { status: 400 });
  }
  let upstream: Response;
  try {
    upstream = await fetch(`${API_ORIGIN}/auth/login`, {
      method: 'POST',
      headers: { ...forwardHeaders(req), 'content-type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ code: 'api_unreachable', params: {} }, { status: 502 });
  }
  const data: any = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    const res = NextResponse.json({ code: data.code ?? 'unknown', params: data.params ?? {} }, { status: upstream.status });
    const retry = upstream.headers.get('retry-after');
    if (retry) res.headers.set('retry-after', retry);
    return res;
  }
  const res = NextResponse.json({ user: data.user, mfaRequired: !!data.mfaRequired });
  res.cookies.set(SESSION_COOKIE, data.token, cookieOptions(req, new Date(data.expiresAt)));
  // the language choice follows the person: a choice made on the sign-in page is saved on the account,
  // and without a choice in this browser the language saved on the account is used
  const chosen = req.cookies.get('bunyan_locale')?.value;
  if (chosen === 'ar' || chosen === 'en') {
    if (chosen !== data.user?.locale && !data.mfaRequired) {
      await fetch(`${API_ORIGIN}/auth/me`, {
        method: 'PATCH',
        headers: { ...forwardHeaders(req, data.token), 'content-type': 'application/json' },
        body: JSON.stringify({ locale: chosen }),
        cache: 'no-store',
      }).catch(() => null);
    }
  } else if (data.user?.locale === 'ar' || data.user?.locale === 'en') {
    res.cookies.set('bunyan_locale', data.user.locale, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  }
  return res;
}
