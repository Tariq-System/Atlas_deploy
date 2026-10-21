'use client';

import Link from 'next/link';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';
import { Badge } from './ui';

const STATE_TONE: Record<string, string | undefined> = {
  draft: undefined,
  in_review: 'accent',
  review_1: 'accent',
  review_2: 'accent',
  impact_assessment: 'accent',
  approved: 'warning',
  applied: 'success',
  rejected: 'danger',
  withdrawn: undefined,
};

export function StateBadge({ state }: { state: string }) {
  const { t } = useI18n();
  return <Badge tone={STATE_TONE[state]}>{t(`state.${state}`)}</Badge>;
}

export function TypeBadge({ type }: { type: string }) {
  const { typeName, typeLayer } = useCatalog();
  return <Badge layer={typeLayer(type)}>{typeName(type)}</Badge>;
}

export function LayerBadge({ layer }: { layer: string }) {
  const { t } = useI18n();
  return <Badge layer={layer}>{t(`layer.${layer}`)}</Badge>;
}

export function RoleBadge({ role }: { role: string }) {
  const { t } = useI18n();
  return <Badge tone="accent">{t(`role.${role}`)}</Badge>;
}

export function SourceBadge({ source }: { source: string }) {
  const { t } = useI18n();
  return <Badge tone={source === 'ai' ? 'ai' : source === 'questionnaire' ? 'brand' : undefined}>{t(`source.${source}`)}</Badge>;
}

export function ObjectLink({ id, name, nameAr }: { id: string; name: string; nameAr?: string | null }) {
  const { loc } = useI18n();
  return <Link href={`/repository/${id}`}>{loc(name, nameAr)}</Link>;
}

export function RelationLabel({ relation }: { relation: string }) {
  const { t } = useI18n();
  return <span>{t(`rel.${relation}`)}</span>;
}

/** Name of a person from the users file, for display. */
export function Person({ name }: { name: string | null | undefined }) {
  const { locale } = useI18n();
  if (!name) return <span className="muted">—</span>;
  const comma = name.indexOf(',');
  const person = comma >= 0 ? name.slice(0, comma) : name;
  const m = person.match(/^(.*?)\s*\(([^)]*[\u0600-\u06FF][^)]*)\)\s*$/);
  const shown = m ? (locale === 'ar' ? m[2] : m[1]) : person;
  return <span>{shown.trim()}</span>;
}
