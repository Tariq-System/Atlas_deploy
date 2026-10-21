'use client';

import '@xyflow/react/dist/style.css';
import {
  Background,
  Connection,
  ConnectionMode,
  Controls,
  Edge,
  EdgeChange,
  Handle,
  MarkerType,
  MiniMap,
  Node,
  NodeChange,
  NodeProps,
  Position,
  ReactFlow,
  ReactFlowProvider,
  applyEdgeChanges,
  applyNodeChanges,
  useReactFlow,
} from '@xyflow/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { autoLayout as layoutNodes } from '@atlas/metamodel';
import { ApiError, api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useMe } from '@/lib/me';
import { errorMessage, useI18n } from '@/i18n';
import { Badge, Button, Dialog, ErrorBox, Field, Icon, Loading, useErrorToast, useToast } from './ui';
import { WriteResult } from './ObjectForm';
import { Person } from './common';

interface DiagramObject {
  id: string;
  typeKey: string;
  name: string;
  nameAr: string | null;
  status: string;
}
interface DiagramData {
  id: string;
  name: string;
  description: string | null;
  viewpointKey: string | null;
  version: number;
  nodes: { objectId: string; x: number; y: number; object: DiagramObject }[];
  edges: { relation: string; sourceId: string; targetId: string; state: 'saved' | 'pending'; changeSetId: string | null; changeSetNumber: number | null }[];
  undrawnRelationships: { id: string; relation: string; sourceId: string; targetId: string }[];
}

type AtlasNode = Node<{ object: DiagramObject }, 'atlas'>;
type AtlasEdge = Edge<{ relation: string; state: 'saved' | 'pending'; changeSetId?: string | null }>;

function ObjectNode({ data, selected }: NodeProps<AtlasNode>) {
  const { loc } = useI18n();
  const { typeName, typeLayer } = useCatalog();
  const o = data.object;
  return (
    <div className="atlas-node" data-layer={typeLayer(o.typeKey)} style={selected ? { outline: '3px solid var(--accent-fill)', outlineOffset: 1 } : undefined}>
      <Handle type="source" position={Position.Top} id="t" />
      <Handle type="source" position={Position.Left} id="l" />
      <small>{typeName(o.typeKey)}</small>
      <strong>{loc(o.name, o.nameAr)}</strong>
      <Handle type="source" position={Position.Right} id="r" />
      <Handle type="source" position={Position.Bottom} id="b" />
    </div>
  );
}
const nodeTypes = { atlas: ObjectNode };

function toNode(n: DiagramData['nodes'][number]): AtlasNode {
  return { id: n.objectId, type: 'atlas', position: { x: n.x, y: n.y }, data: { object: n.object } };
}

export function DiagramEditor({ id }: { id: string }) {
  return (
    <ReactFlowProvider>
      <Editor id={id} />
    </ReactFlowProvider>
  );
}

function Editor({ id }: { id: string }) {
  const { t, locale, loc } = useI18n();
  const { can } = useMe();
  const { typeName } = useCatalog();
  const router = useRouter();
  const { toast } = useToast();
  const onError = useErrorToast();
  const rf = useReactFlow<AtlasNode, AtlasEdge>();
  const editable = can('diagram.write');

  const [diagram, setDiagram] = useState<DiagramData | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [nodes, setNodes] = useState<AtlasNode[]>([]);
  const [edges, setEdges] = useState<AtlasEdge[]>([]);
  const [name, setName] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState(false);
  const [direction, setDirection] = useState<'TB' | 'LR'>('TB');
  const [connect, setConnect] = useState<{ source: string; target: string } | null>(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<DiagramObject[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const loaded = useRef(false);
  useEffect(() => {
    if (diagram) document.title = `${diagram.name} · ${t('app.name')}`;
  }, [diagram, t]);

  const edgeFrom = useCallback(
    (e: DiagramData['edges'][number]): AtlasEdge => ({
      id: `${e.relation}|${e.sourceId}|${e.targetId}`,
      source: e.sourceId,
      target: e.targetId,
      label: t(`rel.${e.relation}`),
      markerEnd: { type: MarkerType.ArrowClosed },
      animated: e.state === 'pending',
      style: e.state === 'pending' ? { strokeDasharray: '6 4', stroke: 'var(--brand-fill)' } : undefined,
      data: { relation: e.relation, state: e.state, changeSetId: e.changeSetId },
    }),
    [t],
  );

  const load = useCallback(async () => {
    try {
      const d = await api<DiagramData>(`/diagrams/${id}`);
      setDiagram(d);
      setName(d.name);
      setNodes(d.nodes.map(toNode));
      setEdges(d.edges.map(edgeFrom));
      setDirty(false);
      setError(null);
      loaded.current = true;
      setTimeout(() => rf.fitView({ padding: 0.2 }), 50);
    } catch (e) {
      setError(e as ApiError);
    }
  }, [id, edgeFrom, rf]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // relation labels follow the language
  useEffect(() => {
    setEdges((es) => es.map((e) => ({ ...e, label: t(`rel.${e.data?.relation}`) })));
  }, [t]);

  useEffect(() => {
    if (q.trim().length < 1) {
      setResults([]);
      return;
    }
    const h = setTimeout(() => {
      api<{ rows: DiagramObject[] }>(`/repository/objects?q=${encodeURIComponent(q)}&limit=15`)
        .then((r) => setResults(r.rows))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(h);
  }, [q]);

  const onNodesChange = useCallback(
    (changes: NodeChange<AtlasNode>[]) => {
      setNodes((n) => applyNodeChanges(changes, n));
      if (changes.some((c) => c.type === 'position' && c.dragging === false) || changes.some((c) => c.type === 'remove')) setDirty(true);
    },
    [],
  );
  const onEdgesChange = useCallback((changes: EdgeChange<AtlasEdge>[]) => {
    setEdges((e) => applyEdgeChanges(changes, e));
    if (changes.some((c) => c.type === 'remove')) setDirty(true);
  }, []);

  const onConnect = useCallback(
    (c: Connection) => {
      if (!editable || !c.source || !c.target) return;
      if (c.source === c.target) {
        toast(t('err.relationship_self_relationship'), 'danger');
        return;
      }
      setConnect({ source: c.source, target: c.target });
    },
    [editable, toast, t],
  );

  async function addObject(o: DiagramObject) {
    if (nodes.some((n) => n.id === o.id)) {
      toast(t('diag.alreadyOnCanvas'), 'danger');
      return;
    }
    const center = rf.screenToFlowPosition({ x: window.innerWidth / 2 - 100, y: window.innerHeight / 2 - 40 });
    const jitter = (nodes.length % 6) * 24;
    setNodes((n) => [...n, { id: o.id, type: 'atlas', position: { x: center.x + jitter, y: center.y + jitter }, data: { object: o } }]);
    // draw the relationships that already exist between this object and the others on the canvas
    try {
      const rels = await api<{ relation: string; sourceId: string; targetId: string }[]>(`/repository/relationships?objectId=${o.id}`);
      const present = new Set([...nodes.map((n) => n.id), o.id]);
      setEdges((es) => {
        const have = new Set(es.map((e) => e.id));
        const add = rels
          .filter((r) => present.has(r.sourceId) && present.has(r.targetId))
          .map((r) => edgeFrom({ ...r, state: 'saved', changeSetId: null, changeSetNumber: null }))
          .filter((e) => !have.has(e.id));
        return [...es, ...add];
      });
    } catch {
      /* the object is still added */
    }
    setDirty(true);
  }

  /** Layered automatic layout (the same function the API uses), applied to the canvas; saving is up to the user. */
  function autoLayout() {
    const pos = layoutNodes(
      nodes.map((n) => ({ id: n.id, width: 190, height: 58 })),
      edges.map((e) => ({ source: e.source, target: e.target })),
      { direction },
    );
    setNodes((ns) => ns.map((n) => ({ ...n, position: pos[n.id] ?? n.position })));
    setDirty(true);
    setTimeout(() => rf.fitView({ padding: 0.2 }), 60);
  }

  async function save(note?: string) {
    if (!diagram) return;
    setSaving(true);
    try {
      const content = {
        nodes: nodes.map((n) => ({ objectId: n.id, x: n.position.x, y: n.position.y })),
        edges: edges.map((e) => ({ relation: e.data!.relation, sourceId: e.source, targetId: e.target })),
      };
      const res = await api<{ version: number }>(`/diagrams/${id}`, { method: 'PUT', body: { name, content, expectedVersion: diagram.version, note } });
      toast(t('diag.saved', { v: res.version }));
      await load();
    } catch (e) {
      onError(e);
    } finally {
      setSaving(false);
    }
  }

  async function deleteDiagram() {
    try {
      await api(`/diagrams/${id}`, { method: 'DELETE' });
      toast(t('diag.deleted'));
      router.push('/diagrams');
    } catch (e) {
      onError(e);
    }
  }

  const selected = useMemo(() => edges.filter((e) => e.selected).length + nodes.filter((n) => n.selected).length, [edges, nodes]);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!diagram) return <Loading />;

  return (
    <div className="diagram-wrap">
      <div className="diagram-main">
        <div className="diagram-toolbar">
          <Link href="/diagrams" className="atlas-btn" data-variant="ghost">
            {t('nav.diagrams')}
          </Link>
          <label className="sr-only" htmlFor="diagram-name">
            {t('diag.name')}
          </label>
          <input id="diagram-name" className="field" style={{ width: 260, flex: '0 0 auto' }} value={name} disabled={!editable} onChange={(e) => (setName(e.target.value), setDirty(true))} />
          <Badge>{t('diag.version', { v: diagram.version })}</Badge>
          {dirty ? <Badge tone="warning">{t('diag.unsaved')}</Badge> : null}
          <span className="top-spacer" />
          {editable ? (
            <>
              <label className="sr-only" htmlFor="layout-dir">
                {t('diag.layoutDirection')}
              </label>
              <select id="layout-dir" className="field" style={{ maxWidth: 150, flex: '0 0 auto' }} value={direction} onChange={(e) => setDirection(e.target.value as 'TB' | 'LR')}>
                <option value="TB">{t('diag.topDown')}</option>
                <option value="LR">{t('diag.leftRight')}</option>
              </select>
              <Button onClick={autoLayout}>
                <Icon name="layout" /> {t('diag.autoLayout')}
              </Button>
            </>
          ) : null}
          <Button onClick={() => rf.fitView({ padding: 0.2 })}>{t('diag.fit')}</Button>
          <Button onClick={() => setHistory(true)}>
            <Icon name="history" /> {t('diag.history')}
          </Button>
          <a className="atlas-btn" href={`/api/proxy/diagrams/${id}/export?format=svg&lang=${locale}`} download>
            <Icon name="download" /> SVG
          </a>
          <a className="atlas-btn" href={`/api/proxy/diagrams/${id}/export?format=json`} download>
            <Icon name="download" /> JSON
          </a>
          {editable ? (
            <>
              <Button variant="primary" onClick={() => save()} disabled={saving || !dirty}>
                <Icon name="save" /> {t('common.save')}
              </Button>
              <Button variant="danger" onClick={() => setConfirmDelete(true)} aria-label={t('diag.delete')}>
                <Icon name="trash" />
              </Button>
            </>
          ) : null}
        </div>
        <div className="diagram-canvas" aria-label={t('diag.canvas')} role="application">
          <ReactFlow<AtlasNode, AtlasEdge>
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            connectionMode={ConnectionMode.Loose}
            nodesDraggable={editable}
            nodesConnectable={editable}
            elementsSelectable
            deleteKeyCode={editable ? ['Delete', 'Backspace'] : null}
            fitView
            minZoom={0.2}
            maxZoom={2}
            onlyRenderVisibleElements={nodes.length > 150}
          >
            <Background />
            <Controls showInteractive={false} />
            <MiniMap pannable zoomable />
          </ReactFlow>
        </div>
      </div>
      <aside className="diagram-side" aria-label={t('diag.palette')}>
        <h2 style={{ fontSize: 15 }}>{t('diag.addObjects')}</h2>
        <p className="small">{t('diag.tip')}</p>
        {editable ? (
          <>
            <Field label={t('common.search')}>{(fid) => <input id={fid} className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('repo.searchPlaceholder')} />}</Field>
            {results.length ? (
              <ul className="palette-list">
                {results.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => addObject(r)}>
                      <span>{loc(r.name, r.nameAr)}</span>
                      <span className="small">{typeName(r.typeKey)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : (
          <p className="small">{t('diag.readOnly')}</p>
        )}
        <div className="banner" data-tone="info" role="note" style={{ marginTop: 16 }}>
          <p>{t('diag.pendingLegend')}</p>
        </div>
        <p className="small" aria-live="polite">
          {selected ? t('diag.selected', { n: selected }) : ''}
        </p>
        {diagram.undrawnRelationships.length ? <p className="small">{t('diag.undrawn', { n: diagram.undrawnRelationships.length })}</p> : null}
      </aside>

      {connect ? (
        <ConnectDialog
          source={nodes.find((n) => n.id === connect.source)!.data.object}
          target={nodes.find((n) => n.id === connect.target)!.data.object}
          onClose={() => setConnect(null)}
          onCreated={(relation, res) => {
            setConnect(null);
            const e = edgeFrom({ relation, sourceId: connect.source, targetId: connect.target, state: res.routed ? 'pending' : 'saved', changeSetId: res.changeSetId ?? null, changeSetNumber: res.number ?? null });
            setEdges((es) => (es.some((x) => x.id === e.id) ? es : [...es, e]));
            setDirty(true);
          }}
        />
      ) : null}
      {history ? (
        <HistoryDialog
          id={id}
          editable={editable}
          onClose={() => setHistory(false)}
          onRestored={() => {
            setHistory(false);
            load();
          }}
        />
      ) : null}
      {confirmDelete ? (
        <Dialog
          title={t('diag.delete')}
          onClose={() => setConfirmDelete(false)}
          actions={
            <Button variant="danger" onClick={deleteDiagram}>
              {t('common.delete')}
            </Button>
          }
        >
          <p>{t('diag.deleteBody', { name: diagram.name })}</p>
        </Dialog>
      ) : null}
    </div>
  );
}

/** Choose the relation for a new connection: only relations the metamodel allows are offered. */
function ConnectDialog({ source, target, onClose, onCreated }: { source: DiagramObject; target: DiagramObject; onClose: () => void; onCreated: (relation: string, r: WriteResult) => void }) {
  const { t, loc } = useI18n();
  const { toast } = useToast();
  const [allowed, setAllowed] = useState<{ relation: string }[] | null>(null);
  const [relation, setRelation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ relations: { relation: string }[] }>('/metamodel/allowed-relations', { method: 'POST', body: { sourceId: source.id, targetId: target.id } })
      .then((r) => {
        setAllowed(r.relations);
        if (r.relations.length === 1) setRelation(r.relations[0].relation);
      })
      .catch(() => setAllowed([]));
  }, [source.id, target.id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api<WriteResult>('/repository/relationships', { method: 'POST', body: { relation, sourceId: source.id, targetId: target.id } });
      toast(res.routed ? t('repo.sentForApproval', { number: res.number ?? '' }) : t('repo.relationshipAdded'));
      onCreated(relation, res);
    } catch (err) {
      const e2 = err as ApiError;
      setError(errorMessage(t, e2.code, e2.params));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={t('diag.newConnection')}
      onClose={onClose}
      actions={
        <button type="submit" form="connect-form" className="atlas-btn" data-variant="primary" disabled={!relation || busy}>
          {t('common.create')}
        </button>
      }
    >
      <form id="connect-form" className="stack" onSubmit={submit} noValidate>
        <p>
          <strong>{loc(source.name, source.nameAr)}</strong> → <strong>{loc(target.name, target.nameAr)}</strong>
        </p>
        {allowed === null ? <Loading /> : null}
        {allowed && allowed.length === 0 ? (
          <div className="banner" data-tone="danger" role="alert">
            <p>{t('diag.notAllowed')}</p>
          </div>
        ) : null}
        {allowed && allowed.length > 0 ? (
          <Field label={t('repo.relation')}>
            {(id) => (
              <select id={id} className="field" value={relation} onChange={(e) => setRelation(e.target.value)}>
                <option value="">—</option>
                {allowed.map((a) => (
                  <option key={a.relation} value={a.relation}>
                    {t(`rel.${a.relation}`)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : null}
        {error ? (
          <div className="banner" data-tone="danger" role="alert">
            <p>{error}</p>
          </div>
        ) : null}
      </form>
    </Dialog>
  );
}

function HistoryDialog({ id, editable, onClose, onRestored }: { id: string; editable: boolean; onClose: () => void; onRestored: () => void }) {
  const { t, fmtDateTime } = useI18n();
  const { toast } = useToast();
  const onError = useErrorToast();
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    api<any[]>(`/diagrams/${id}/versions`)
      .then(setRows)
      .catch(() => setRows([]));
  }, [id]);
  async function restore(v: number) {
    try {
      await api(`/diagrams/${id}/restore/${v}`, { method: 'POST' });
      toast(t('diag.restored', { v }));
      onRestored();
    } catch (e) {
      onError(e);
    }
  }
  return (
    <Dialog title={t('diag.history')} onClose={onClose} wide>
      {rows === null ? <Loading /> : null}
      {rows ? (
        <div className="table-scroll">
          <table className="data-table">
            <caption className="sr-only">{t('diag.history')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('repo.version')}</th>
                <th scope="col">{t('common.date')}</th>
                <th scope="col">{t('repo.changedBy')}</th>
                <th scope="col">{t('diag.note')}</th>
                <th scope="col" className="num">
                  {t('diag.nodes')}
                </th>
                <th scope="col">
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((v, i) => (
                <tr key={v.version}>
                  <td className="num">{v.version}</td>
                  <td>{fmtDateTime(v.savedAt)}</td>
                  <td>
                    <Person name={v.savedByName} />
                  </td>
                  <td>{v.note ?? ''}</td>
                  <td className="num">{v.nodeCount}</td>
                  <td>
                    {editable && i > 0 ? (
                      <Button size="sm" onClick={() => restore(v.version)}>
                        {t('diag.restore')}
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Dialog>
  );
}
