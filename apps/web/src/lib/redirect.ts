import { NextResponse } from 'next/server';

/**
 * A redirect that keeps the address the person is using. Behind a hosting proxy the server only knows its own inner address
 * (for example https://localhost:10000), so an absolute address built from the request would send the browser there.
 * A path alone ("/relationships") is resolved by the browser against the address it is on, whatever the proxy is.
 */
export function redirectTo(path: string, status: 303 | 307 = 303): NextResponse {
  return new NextResponse(null, { status, headers: { Location: path } });
}
