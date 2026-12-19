import { NextRequest, NextResponse } from 'next/server';
import { redirectTo } from '@/lib/redirect';
import { API_ORIGIN, DEFAULT_ORG, forwardHeaders } from '@/lib/server';

export const dynamic = 'force-dynamic';

/** Start single sign-in: /sso/start?kind=oidc|saml redirects to the identity provider. */
export async function GET(req: NextRequest) {
  const kind = req.nextUrl.searchParams.get('kind');
  const fail = (reason: string) => redirectTo(`/login?sso_error=${encodeURIComponent(reason)}`);
  if (kind !== 'oidc' && kind !== 'saml') return fail('unknown_provider');
  const upstream = await fetch(`${API_ORIGIN}/auth/${kind}/start?org=${encodeURIComponent(DEFAULT_ORG)}`, { headers: forwardHeaders(req), cache: 'no-store' }).catch(() => null);
  if (!upstream) return fail('api_unreachable');
  const data: any = await upstream.json().catch(() => ({}));
  if (!upstream.ok || !data.url) return fail(data.code ?? 'unknown');
  return NextResponse.redirect(data.url, 303);
}
