'use client';

import { createContext, useContext, useMemo } from 'react';
import { useFetch } from './api';
import { useI18n } from '@/i18n';

export interface AttributeDef {
  key: string;
  en: string;
  ar: string;
  type: 'text' | 'longtext' | 'number' | 'date' | 'boolean' | 'enum';
  required?: boolean;
  options?: { value: string; en: string; ar: string }[];
}

export interface ObjectType {
  key: string;
  layer: string;
  nameEn: string;
  nameAr: string;
  archimate: string | null;
  attributes: AttributeDef[];
  isStandard: boolean;
  source: string;
  objectCount: number;
}

interface CatalogValue {
  types: ObjectType[];
  typeName: (key: string) => string;
  typeLayer: (key: string) => string;
  getType: (key: string) => ObjectType | undefined;
  attrLabel: (a: AttributeDef) => string;
  optionLabel: (a: AttributeDef, value: unknown) => string;
  reload: () => void;
}

const Ctx = createContext<CatalogValue | null>(null);

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const { loc } = useI18n();
  const { data, reload } = useFetch<ObjectType[]>('/metamodel/object-types');
  const value = useMemo<CatalogValue>(() => {
    const types = data ?? [];
    const map = new Map(types.map((t) => [t.key, t]));
    return {
      types,
      getType: (k) => map.get(k),
      typeName: (k) => {
        const t = map.get(k);
        return t ? loc(t.nameEn, t.nameAr) : k;
      },
      typeLayer: (k) => map.get(k)?.layer ?? 'other',
      attrLabel: (a) => loc(a.en, a.ar),
      optionLabel: (a, v) => {
        const o = a.options?.find((x) => x.value === v);
        return o ? loc(o.en, o.ar) : String(v ?? '');
      },
      reload,
    };
  }, [data, loc, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCatalog(): CatalogValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCatalog outside CatalogProvider');
  return v;
}

