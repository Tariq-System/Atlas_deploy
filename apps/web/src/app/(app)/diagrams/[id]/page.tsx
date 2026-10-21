'use client';

import { useParams } from 'next/navigation';
import { DiagramEditor } from '@/components/DiagramEditor';

export default function DiagramPage() {
  const { id } = useParams<{ id: string }>();
  return <DiagramEditor id={id} />;
}
