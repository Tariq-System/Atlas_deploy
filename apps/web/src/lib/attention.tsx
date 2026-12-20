'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFetch } from '@/lib/api';

/**
 * What waits for the person on the services (inventory requests, project requests), read once for the whole page and shared:
 * the menu counts, the banners and the dashboard use the same answer instead of asking again. It is refreshed when the person comes
 * back to the tab, and every two minutes while the tab is open and visible, never more often than every fifteen seconds.
 */
interface Value {
  inventory: any | null;
  requests: any | null;
  refresh: () => void;
}
const Ctx = createContext<Value>({ inventory: null, requests: null, refresh: () => {} });

export function AttentionProvider({ children }: { children: ReactNode }) {
  const inv = useFetch<any>('/inventory/attention');
  const req = useFetch<any>('/requests/attention');
  const reloadInv = inv.reload;
  const reloadReq = req.reload;
  const last = useRef(Date.now());
  const refresh = useCallback(() => {
    if (Date.now() - last.current < 15000) return;
    last.current = Date.now();
    reloadInv();
    reloadReq();
  }, [reloadInv, reloadReq]);
  useEffect(() => {
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 120000);
    const back = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', back);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', back);
    };
  }, [refresh]);
  const value = useMemo(() => ({ inventory: inv.data, requests: req.data, refresh }), [inv.data, req.data, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAttention = () => useContext(Ctx);
