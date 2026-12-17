'use client';
import { useEffect, useMemo, useState } from 'react';
import { GraphDiagram, type GEdge, type GNode } from '@/components/GraphDiagram';
import { RiskNotice } from '@/components/RiskNotice';
import { Badge, Button, Empty, Field, Icon, Loading, PageHead } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useI18n } from '@/i18n';

/**
 * Impact analysis as a service: pick any element of the repository, press the button, and the platform reads the
 * relationships from the database and draws what affects it and what it affects, up to the chosen distance.
 */
const DRAW_LIMIT = 40;
export default function ImpactPage() {
  const { t, loc, fmtNumber } = useI18n();
  const { typeName, typeLayer } = useCatalog();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [picked, setPicked] = useState<{ id: string; name: string; nameAr: string | null; typeKey: string } | null>(null);
  const [depth, setDepth] = useState(1);
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const h = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(h);
  }, [q]);
  const list = useFetch<{ total: number; rows: any[] }>(`/repository/objects?limit=60&status=active${debounced ? `&q=${encodeURIComponent(debounced)}` : ''}`);

  async function analyse() {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await api(`/repository/objects/${picked.id}/impact?depth=${depth}`));
    } catch (e: any) {
      setError(e?.message ?? 'error');
    } finally {
      setBusy(false);
    }
  }

  // columns: what points at the element sits on the left, what it points at on the right, farther ones outward
  const graph = useMemo(() => {
    if (!result) return null;
    const byId = new Map<string, any>(result.nodes.map((n: any) => [n.id, n]));
    const side = (n: any): number => {
      let cur = n;
      while (cur && cur.distance > 1) cur = byId.get(cur.from);
      return cur && cur.out === false ? -1 : 1;
    };
    // a drawing stays readable: the nearest elements are drawn, the rest are counted
    const near = result.nodes.slice(0, DRAW_LIMIT);
    const kept = new Set<string>([result.root.id, ...near.map((n: any) => n.id)]);
    const nodes: GNode[] = [
      { id: result.root.id, label: loc(result.root.name, result.root.nameAr), sub: typeName(result.root.typeKey), layer: typeLayer(result.root.typeKey), col: 0, focus: true, href: `/repository/${result.root.id}` },
      ...near.map((n: any) => ({ id: n.id, label: loc(n.name, n.nameAr), sub: typeName(n.typeKey), layer: typeLayer(n.typeKey), col: side(n) * n.distance, href: `/repository/${n.id}` })),
    ];
    const edges: GEdge[] = result.links.filter((l: any) => kept.has(l.source) && kept.has(l.target)).map((l: any) => ({ id: l.id, source: l.source, target: l.target, label: t(`rel.${l.relation}`) }));
    return { nodes, edges };
  }, [result, loc, typeName, typeLayer, t]);

  return (
    <>
      <PageHead eyebrow={t('nav.sec.architecture')} title={t('impact.page.title')} lede={t('impact.page.lede')} />
      <div className="impact-layout">
        <div className="bunyan-surface" data-pad="true">
          <Field label={t('common.search')}>
            {(id: string) => <input id={id} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('impact.page.search')} />}
          </Field>
          <p className="small muted">{t('impact.page.count', { n: fmtNumber(list.data?.total ?? 0), shown: fmtNumber(list.data?.rows.length ?? 0) })}</p>
          <ul className="pick-list" role="listbox" aria-label={t('impact.page.list')}>
            {(list.data?.rows ?? []).map((o) => (
              <li key={o.id}>
                <button type="button" role="option" aria-selected={picked?.id === o.id} onClick={() => { setPicked(o); setResult(null); }}>
                  <strong>{loc(o.name, o.nameAr)}</strong>
                  <span className="small muted">{typeName(o.typeKey)}</span>
                </button>
              </li>
            ))}
          </ul>
          {list.loading && !list.data ? <Loading /> : null}
        </div>
        <div>
          <div className="bunyan-surface impact-toolbar" data-pad="true">
            <div>
              <div className="small muted">{t('impact.page.chosen')}</div>
              <strong>{picked ? loc(picked.name, picked.nameAr) : t('impact.page.none')}</strong>
            </div>
            <Field label={t('impact.depth')}>
              {(id: string) => (
                <select id={id} className="field" value={depth} onChange={(e) => setDepth(Number(e.target.value))}>
                  {[1, 2, 3, 4].map((d) => (
                    <option key={d} value={d}>{fmtNumber(d)}</option>
                  ))}
                </select>
              )}
            </Field>
            <Button variant="primary" onClick={analyse} disabled={!picked || busy}>
              <Icon name="route" /> {t('impact.page.run')}
            </Button>
          </div>
          {error ? <p className="banner" data-tone="danger">{error}</p> : null}
          {busy ? <Loading /> : null}
          {result && graph ? (
            <>
              <div className="row" style={{ margin: '12px 0' }}>
                <Badge tone={result.total > 10 ? 'warning' : 'accent'}>{t('impact.total', { n: fmtNumber(result.total) })}</Badge>
                {Object.entries(result.byDistance).map(([d, n]) => (
                  <Badge key={d}>{Number(d) === 1 ? t('impact.direct') : t('impact.indirect', { n: fmtNumber(Number(d)) })}: {fmtNumber(n as number)}</Badge>
                ))}
              </div>
              {result.total === 0 ? <Empty>{t('impact.empty')}</Empty> : null}
              <p className="small muted">{t('impact.page.legend')}</p>
              {result.total > DRAW_LIMIT ? <p className="banner" data-tone="info">{t('impact.page.limit', { n: fmtNumber(DRAW_LIMIT), total: fmtNumber(result.total) })}</p> : null}
              <GraphDiagram nodes={graph.nodes} edges={graph.edges} ariaLabel={t('impact.page.title')} />
              <RiskNotice id={result.root.id} />
            </>
          ) : !busy ? (
            <p className="muted">{t('impact.page.hint')}</p>
          ) : null}
        </div>
      </div>
    </>
  );
}
