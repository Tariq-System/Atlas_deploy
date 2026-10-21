import { NextRequest, NextResponse } from 'next/server';
import { API_ORIGIN, DEFAULT_ORG, forwardHeaders } from '@/lib/server';

export const dynamic = 'force-dynamic';

/** Which single sign-in methods are enabled (for the sign-in page). */
export async function GET(req: NextRequest) {
  const upstream = await fetch(`${API_ORIGIN}/auth/sso/providers?org=${encodeURIComponent(DEFAULT_ORG)}`, { headers: forwardHeaders(req), cache: 'no-store' }).catch(() => null);
  if (!upstream || !upstream.ok) return NextResponse.json([]);
  return NextResponse.json(await upstream.json().catch(() => []));
}
