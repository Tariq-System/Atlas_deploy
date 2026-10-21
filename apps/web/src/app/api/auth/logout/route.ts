import { NextRequest, NextResponse } from 'next/server';
import { API_ORIGIN, SESSION_COOKIE, forwardHeaders } from '@/lib/server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    await fetch(`${API_ORIGIN}/auth/logout`, { method: 'POST', headers: forwardHeaders(req, token), cache: 'no-store' }).catch(() => null);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
