'use client';

import { createContext, useContext } from 'react';

export interface Me {
  id: string;
  username: string;
  name: string;
  role: 'administrator' | 'architect' | 'contributor' | 'viewer' | 'auditor';
  mfaEnabled: boolean;
  mfaFeature?: boolean;
  locale: string;
  orgId: string;
  permissions: string[];
}

const MeCtx = createContext<{ me: Me; can: (p: string) => boolean } | null>(null);

export function MeProvider({ me, children }: { me: Me; children: React.ReactNode }) {
  return <MeCtx.Provider value={{ me, can: (p) => me.permissions.includes(p) }}>{children}</MeCtx.Provider>;
}

export function useMe() {
  const v = useContext(MeCtx);
  if (!v) throw new Error('useMe outside MeProvider');
  return v;
}
