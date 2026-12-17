'use client';
import { useMemo, useState } from 'react';
import { GraphDiagram, type GEdge, type GNode } from '@/components/GraphDiagram';
import { Badge, Empty, Loading, PageHead } from '@/components/ui';
import { useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';

/**
 * Architecture views: twelve standard views, each a selection of elements and relationships for one purpose.
 * The drawing is generated from the repository when a view is opened, so it always matches the data.
 */
export default function ViewsPage() {
  const { t, loc, locale, fmtNumber } = useI18n();
  const { typeName, typeLayer, types } = useCatalog();
  const views = useFetch<any[]>('/architecture/views');
  const [key, setKey] = useState<string>('application_landscape');
  const view = useFetch<any>(`/architecture/views/${key}`);
  const d = view.data;

  const graph = useMemo(() => {
    if (!d) return null;
    // one column per type, ordered as the view lists its types
    const order: string[] = d.view.types;
    const used = order.filter((tk) => d.nodes.some((n: any) => n.typeKey === tk));
    const nodes: GNode[] = d.nodes.map((n: any) => ({ id: n.id, label: loc(n.name, n.nameAr), sub: typeName(n.typeKey), layer: typeLayer(n.typeKey), col: used.indexOf(n.typeKey), href: `/repository/${n.id}` }));
    const edges: GEdge[] = d.edges.map((e: any) => ({ id: e.id, source: e.source, target: e.target, label: t(`rel.${e.relation}`) }));
    return { nodes, edges };
  }, [d, loc, typeName, typeLayer, t]);

  const missing = (d?.missingTypes ?? []).map((tk: string) => types.find((x) => x.key === tk)).filter(Boolean);

  return (
    <>
      <PageHead eyebrow={t('nav.sec.architecture')} title={t('views.title')} lede={t('views.lede')} />
      <div className="views-grid" role="tablist" aria-label={t('views.title')}>
        {(views.data ?? []).map((v) => (
          <button key={v.key} type="button" role="tab" aria-selected={key === v.key} className="view-card" onClick={() => setKey(v.key)}>
            <strong>{locale === 'ar' ? v.ar : v.en}</strong>
            <span className="small">{locale === 'ar' ? v.purposeAr : v.purposeEn}</span>
            <span className="small muted">{t('views.objects', { n: fmtNumber(v.objects) })}</span>
          </button>
        ))}
      </div>
      {views.loading && !views.data ? <Loading /> : null}
      {d ? (
        <section className="section" aria-live="polite">
          <h2>{locale === 'ar' ? d.view.ar : d.view.en}</h2>
          <p className="lede">{locale === 'ar' ? d.view.purposeAr : d.view.purposeEn}</p>
          <div className="row">
            <Badge tone="accent">{t('views.shown', { shown: fmtNumber(d.shown), total: fmtNumber(d.total) })}</Badge>
            <Badge>{t('views.links', { n: fmtNumber(d.edges.length) })}</Badge>
          </div>
          {d.total > d.shown ? <p className="small muted">{t('views.limit', { n: fmtNumber(d.limit) })}</p> : null}
          {d.nodes.length === 0 ? <Empty>{t('views.empty')}</Empty> : <GraphDiagram nodes={graph!.nodes} edges={graph!.edges} ariaLabel={locale === 'ar' ? d.view.ar : d.view.en} />}
          {missing.length ? (
            <p className="small muted">
              {t('views.missing')}: {missing.map((x: any) => loc(x.nameEn, x.nameAr)).join('، ')}
            </p>
          ) : null}
        </section>
      ) : view.loading ? (
        <Loading />
      ) : null}
    </>
  );
}
