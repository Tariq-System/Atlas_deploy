import { NextRequest, NextResponse } from 'next/server';
import { API_ORIGIN, SESSION_COOKIE, cookieOptions, forwardHeaders } from '@/lib/server';

export const dynamic = 'force-dynamic';

/** Second step of sign-in: verifies the one-time code for the pending session. */
export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return NextResponse.json({ code: 'unauthenticated' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const upstream = await fetch(`${API_ORIGIN}/auth/mfa/verify`, {
    method: 'POST',
    headers: { ...forwardHeaders(req, token), 'content-type': 'application/json' },
    body: JSON.stringify({ code: body?.code }),
    cache: 'no-store',
  }).catch(() => null);
  if (!upstream) return NextResponse.json({ code: 'api_unreachable' }, { status: 502 });
  const data: any = await upstream.json().catch(() => ({}));
  if (!upstream.ok) return NextResponse.json({ code: data.code ?? 'unknown', params: data.params ?? {} }, { status: upstream.status });
  // the session was upgraded on the API side; extend the cookie lifetime to match
  const res = NextResponse.json({ user: data });
  res.cookies.set(SESSION_COOKIE, token, cookieOptions(req, new Date(Date.now() + 12 * 3600_000)));
  return res;
}
