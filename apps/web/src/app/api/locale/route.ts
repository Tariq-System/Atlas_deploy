import { NextRequest, NextResponse } from 'next/server';
import { redirectTo } from '@/lib/redirect';
import { API_ORIGIN, SESSION_COOKIE, forwardHeaders } from '@/lib/server';

export const dynamic = 'force-dynamic';

const YEAR = 60 * 60 * 24 * 365;

function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

/** Language switch link (works without JavaScript): /api/locale?l=ar&next=/login */
export async function GET(req: NextRequest) {
  const l = req.nextUrl.searchParams.get('l');
  // the address stays the one in the browser (a path only): behind the hosting proxy req.url is the inner address
  const res = redirectTo(safeNext(req.nextUrl.searchParams.get('next')));
  if (l === 'ar' || l === 'en') {
    res.cookies.set('bunyan_locale', l, { path: '/', maxAge: YEAR, sameSite: 'lax' });
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (token) {
      // remember the choice on the account as well
      await fetch(`${API_ORIGIN}/auth/me`, {
        method: 'PATCH',
        headers: { ...forwardHeaders(req, token), 'content-type': 'application/json' },
        body: JSON.stringify({ locale: l }),
        cache: 'no-store',
      }).catch(() => null);
    }
  }
  return res;
}
