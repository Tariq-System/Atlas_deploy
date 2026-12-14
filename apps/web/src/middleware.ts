import { NextRequest, NextResponse } from 'next/server';

const PUBLIC = ['/login', '/sso/', '/api/auth/', '/api/locale', '/_next/', '/favicon', '/icon'];

/** Pages need a session cookie; anything else is sent to the sign-in page (the API still checks every request). */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p))) return NextResponse.next();
  if (pathname.startsWith('/api/proxy/')) return NextResponse.next();
  if (!req.cookies.get('bunyan_session')) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = pathname === '/' ? '' : `?next=${encodeURIComponent(pathname + req.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
