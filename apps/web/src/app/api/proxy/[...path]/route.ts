import { NextRequest, NextResponse } from 'next/server';
import { API_ORIGIN, SESSION_COOKIE, forwardHeaders } from '@/lib/server';

export const dynamic = 'force-dynamic';

/**
 * Session proxy: the browser only holds an HTTP-only cookie. This route adds the session token to the
 * request before it is sent to the API, so JavaScript on the page can never read or leak it.
 */
async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }): Promise<NextResponse> {
  const { path } = await ctx.params;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const url = `${API_ORIGIN}/${path.map(encodeURIComponent).join('/')}${req.nextUrl.search}`;
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: req.method,
      headers: forwardHeaders(req, token),
      body: hasBody ? await req.arrayBuffer() : undefined,
      redirect: 'manual',
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ code: 'api_unreachable', params: {} }, { status: 502 });
  }
  const headers = new Headers();
  for (const name of ['content-type', 'content-disposition', 'retry-after', 'idempotent-replay', 'x-bunyan-truncated']) {
    const v = upstream.headers.get(name);
    if (v) headers.set(name, v);
  }
  headers.set('cache-control', 'no-store');
  const buf = upstream.status === 204 ? null : await upstream.arrayBuffer();
  const res = new NextResponse(buf, { status: upstream.status, headers });
  // an expired or revoked session: drop the cookie so the user is sent to the sign-in page
  if (upstream.status === 401 && token && buf) {
    try {
      if (JSON.parse(new TextDecoder().decode(buf))?.code === 'invalid_session') res.cookies.delete(SESSION_COOKIE);
    } catch {
      /* not JSON */
    }
  }
  return res;
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
