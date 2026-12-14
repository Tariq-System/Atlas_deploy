import { NextRequest } from 'next/server';

export const SESSION_COOKIE = 'bunyan_session';
export const API_ORIGIN = process.env.BUNYAN_API_URL ?? `http://127.0.0.1:${process.env.API_PORT ?? '4000'}`;
export const DEFAULT_ORG = process.env.BUNYAN_DEFAULT_ORG ?? 'DTE661';

/** Client address as seen by the web server, forwarded so the API can rate-limit per client. */
export function clientAddress(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? '127.0.0.1';
}

export function forwardHeaders(req: NextRequest, token?: string): Record<string, string> {
  const h: Record<string, string> = {
    'x-forwarded-for': clientAddress(req),
    'user-agent': req.headers.get('user-agent') ?? '',
  };
  if (token) h.authorization = `Bearer ${token}`;
  const idem = req.headers.get('idempotency-key');
  if (idem) h['idempotency-key'] = idem;
  const ct = req.headers.get('content-type');
  if (ct) h['content-type'] = ct;
  return h;
}

export function cookieOptions(req: NextRequest, expires?: Date) {
  const secure = (req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol.replace(':', '')) === 'https';
  return { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', ...(expires ? { expires } : {}) };
}
