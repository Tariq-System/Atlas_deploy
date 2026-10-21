'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public params: Record<string, unknown> = {},
  ) {
    super(code);
  }
}

function newKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

/**
 * Call the API through the web proxy (the session lives in an HTTP-only cookie, never in JavaScript).
 * Mutating calls carry an Idempotency-Key; after a network failure the same call is repeated with the
 * same key, so a retry can never create a duplicate.
 */
export async function api<T = any>(path: string, opts: ApiOptions = {}): Promise<T> {
  const method = opts.method ?? 'GET';
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  if (method !== 'GET') headers['idempotency-key'] = newKey();
  let attempt = 0;
  for (;;) {
    try {
      const res = await fetch(`/api/proxy${path}`, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body), credentials: 'same-origin' });
      const text = await res.text();
      let data: any = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = null;
      }
      if (!res.ok) {
        if (res.status === 401 && typeof window !== 'undefined' && !window.location.pathname.startsWith('/login') && data?.code !== 'invalid_credentials') {
          window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
        }
        throw new ApiError(res.status, data?.code ?? 'unknown', data?.params ?? {});
      }
      return data as T;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      // network failure: repeat the call (same Idempotency-Key for mutations)
      if (attempt < 2) {
        attempt++;
        await new Promise((r) => setTimeout(r, 400 * attempt));
        continue;
      }
      throw new ApiError(0, 'network_error');
    }
  }
}

export interface FetchState<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
  reload: () => void;
  setData: (d: T | null) => void;
}

/** Load a resource and reload it when the path changes. Pass null to skip loading. */
export function useFetch<T = any>(path: string | null): FetchState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const [tick, setTick] = useState(0);
  const seq = useRef(0);

  useEffect(() => {
    if (path === null) {
      setLoading(false);
      return;
    }
    const mine = ++seq.current;
    setLoading(true);
    api<T>(path)
      .then((d) => {
        if (seq.current === mine) {
          setData(d);
          setError(null);
        }
      })
      .catch((e) => {
        if (seq.current === mine) setError(e instanceof ApiError ? e : new ApiError(0, 'network_error'));
      })
      .finally(() => {
        if (seq.current === mine) setLoading(false);
      });
  }, [path, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { data, error, loading, reload, setData };
}
