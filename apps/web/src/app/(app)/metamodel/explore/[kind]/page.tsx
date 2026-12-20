'use client';

import { notFound, useParams } from 'next/navigation';
import { EXPLORE_KINDS, MetamodelExplorer } from '@/components/MetamodelExplorer';

export default function ExplorePage() {
  const { kind } = useParams<{ kind: string }>();
  if (!(EXPLORE_KINDS as string[]).includes(kind)) notFound();
  return <MetamodelExplorer kind={kind as any} />;
}
