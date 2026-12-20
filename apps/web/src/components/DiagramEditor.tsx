// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import '@xyflow/react/dist/style.css';
import { Background, ConnectionMode, Controls, Handle, MarkerType, MiniMap, Position, ReactFlow, ReactFlowProvider, applyEdgeChanges, applyNodeChanges, useReactFlow } from '@xyflow/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { autoLayout as layoutNodes } from '@bunyan/metamodel';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useMe } from '@/lib/me';
import { errorMessage, useI18n } from '@/i18n';
import { Badge, Button, Dialog, ErrorBox, Field, Icon, Loading, useErrorToast, useToast } from './ui';
import { Person } from './common';
function ObjectNode(param) {
    let { data, selected } = param;
    const { loc } = useI18n();
    const { typeName, typeLayer } = useCatalog();
    const o = data.object;
    return /*#__PURE__*/ _jsxs("div", {
        className: "bunyan-node",
        "data-layer": typeLayer(o.typeKey),
        style: selected ? {
            outline: '3px solid var(--accent-fill)',
            outlineOffset: 1
        } : undefined,
        children: [
            /*#__PURE__*/ _jsx(Handle, {
                type: "source",
                position: Position.Top,
                id: "t"
            }),
            /*#__PURE__*/ _jsx(Handle, {
                type: "source",
                position: Position.Left,
                id: "l"
            }),
            /*#__PURE__*/ _jsx("small", {
                children: typeName(o.typeKey)
            }),
            /*#__PURE__*/ _jsx("strong", {
                children: loc(o.name, o.nameAr)
            }),
            /*#__PURE__*/ _jsx(Handle, {
                type: "source",
                position: Position.Right,
                id: "r"
            }),
            /*#__PURE__*/ _jsx(Handle, {
                type: "source",
                position: Position.Bottom,
                id: "b"
            })
        ]
    });
}
const nodeTypes = {
    bunyan: ObjectNode
};
const LEGEND_LAYERS = ['motivation', 'strategy', 'business', 'application', 'data', 'technology', 'implementation', 'other'];
/** The colour key of the canvas: each colour in use, what the layer means, and the element types of that layer drawn here. */
function DiagramLegend({ objects }) {
    const { t } = useI18n();
    const { typeLayer, typeName } = useCatalog();
    const groups = useMemo(()=>{
        const by = new Map();
        for (const o of objects){
            const layer = typeLayer(o.typeKey) || 'other';
            if (!by.has(layer)) by.set(layer, new Set());
            by.get(layer).add(o.typeKey);
        }
        return LEGEND_LAYERS.filter((l)=>by.has(l)).map((l)=>({ layer: l, types: [...by.get(l)] }));
    }, [objects, typeLayer]);
    return /*#__PURE__*/ _jsxs("section", {
        className: "diagram-legend",
        "aria-label": t('diag.legendTitle'),
        children: [
            /*#__PURE__*/ _jsx("h2", { style: { fontSize: 15 }, children: t('diag.legendTitle') }),
            /*#__PURE__*/ _jsx("p", { className: "small muted", children: t('diag.legendIntro') }),
            groups.length ? /*#__PURE__*/ _jsx("ul", {
                className: "diagram-legend-list",
                children: groups.map((g)=>/*#__PURE__*/ _jsxs("li", {
                        children: [
                            /*#__PURE__*/ _jsx("span", { className: "bunyan-node legend-swatch", "data-layer": g.layer, "aria-hidden": "true" }),
                            /*#__PURE__*/ _jsxs("div", {
                                children: [
                                    /*#__PURE__*/ _jsx("strong", { children: t(`layer.${g.layer}`) }),
                                    /*#__PURE__*/ _jsx("p", { className: "small", children: t(`layer.hint.${g.layer}`) }),
                                    /*#__PURE__*/ _jsx("p", { className: "small muted", children: g.types.map((k)=>typeName(k)).join(' · ') })
                                ]
                            })
                        ]
                    }, g.layer))
            }) : /*#__PURE__*/ _jsx("p", { className: "small muted", children: t('diag.legendEmpty') }),
            /*#__PURE__*/ _jsxs("ul", {
                className: "diagram-legend-list diagram-legend-marks",
                children: [
                    /*#__PURE__*/ _jsxs("li", { children: [ /*#__PURE__*/ _jsx("span", { className: "legend-line", "aria-hidden": "true" }), /*#__PURE__*/ _jsx("span", { className: "small", children: t('diag.legendEdge') }) ] }),
                    /*#__PURE__*/ _jsxs("li", { children: [ /*#__PURE__*/ _jsx("span", { className: "legend-line legend-line-dashed", "aria-hidden": "true" }), /*#__PURE__*/ _jsx("span", { className: "small", children: t('diag.legendPending') }) ] }),
                    /*#__PURE__*/ _jsxs("li", { children: [ /*#__PURE__*/ _jsx("span", { className: "legend-node-sample", "aria-hidden": "true", children: [ /*#__PURE__*/ _jsx("small", { children: t('diag.legendSampleType') }), /*#__PURE__*/ _jsx("strong", { children: t('diag.legendSampleName') }) ] }), /*#__PURE__*/ _jsx("span", { className: "small", children: t('diag.legendNode') }) ] })
                ]
            })
        ]
    });
}
function toNode(n) {
    return {
        id: n.objectId,
        type: 'bunyan',
        position: {
            x: n.x,
            y: n.y
        },
        data: {
            object: n.object
        }
    };
}
export function DiagramEditor(param) {
    let { id } = param;
    return /*#__PURE__*/ _jsx(ReactFlowProvider, {
        children: /*#__PURE__*/ _jsx(Editor, {
            id: id
        })
    });
}
function Editor(param) {
    let { id } = param;
    const { t, locale, loc } = useI18n();
    const { can } = useMe();
    const { typeName } = useCatalog();
    const router = useRouter();
    const { toast } = useToast();
    const onError = useErrorToast();
    const rf = useReactFlow();
    const editable = can('diagram.write');
    const [diagram, setDiagram] = useState(null);
    const [error, setError] = useState(null);
    const [nodes, setNodes] = useState([]);
    const [edges, setEdges] = useState([]);
    const [name, setName] = useState('');
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [history, setHistory] = useState(false);
    const [direction, setDirection] = useState('TB');
    const [connect, setConnect] = useState(null);
    const [q, setQ] = useState('');
    const [results, setResults] = useState([]);
    const [confirmDelete, setConfirmDelete] = useState(false);
    // what deleting the diagram would take with it, and whether the person chose to take the unshared elements too
    const [impact, setImpact] = useState(null);
    const [withElements, setWithElements] = useState(false);
    const loaded = useRef(false);
    useEffect(()=>{
        if (diagram) document.title = "".concat(diagram.name, " \xb7 ").concat(t('app.name'));
    }, [
        diagram,
        t
    ]);
    const edgeFrom = useCallback((e)=>({
            id: "".concat(e.relation, "|").concat(e.sourceId, "|").concat(e.targetId),
            source: e.sourceId,
            target: e.targetId,
            label: t("rel.".concat(e.relation)),
            markerEnd: {
                type: MarkerType.ArrowClosed
            },
            animated: e.state === 'pending',
            style: e.state === 'pending' ? {
                strokeDasharray: '6 4',
                stroke: 'var(--brand-fill)'
            } : undefined,
            data: {
                relation: e.relation,
                state: e.state,
                changeSetId: e.changeSetId
            }
        }), [
        t
    ]);
    const load = useCallback(async ()=>{
        try {
            const d = await api("/diagrams/".concat(id));
            setDiagram(d);
            setName(d.name);
            setNodes(d.nodes.map(toNode));
            setEdges(d.edges.map(edgeFrom));
            setDirty(false);
            setError(null);
            loaded.current = true;
            setTimeout(()=>rf.fitView({
                    padding: 0.2
                }), 50);
        } catch (e) {
            setError(e);
        }
    }, [
        id,
        edgeFrom,
        rf
    ]);
    useEffect(()=>{
        load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        id
    ]);
    // relation labels follow the language
    useEffect(()=>{
        setEdges((es)=>es.map((e)=>{
                var _e_data;
                return {
                    ...e,
                    label: t("rel.".concat((_e_data = e.data) === null || _e_data === void 0 ? void 0 : _e_data.relation))
                };
            }));
    }, [
        t
    ]);
    useEffect(()=>{
        const h = setTimeout(()=>{
            // with nothing typed the list shows the first objects of the repository, so there is always something to pick
            api("/repository/objects?q=".concat(encodeURIComponent(q.trim()), "&limit=").concat(q.trim() ? 15 : 30)).then((r)=>setResults(r.rows)).catch(()=>setResults([]));
        }, 250);
        return ()=>clearTimeout(h);
    }, [
        q
    ]);
    const onNodesChange = useCallback((changes)=>{
        setNodes((n)=>applyNodeChanges(changes, n));
        if (changes.some((c)=>c.type === 'position' && c.dragging === false) || changes.some((c)=>c.type === 'remove')) setDirty(true);
    }, []);
    const onEdgesChange = useCallback((changes)=>{
        setEdges((e)=>applyEdgeChanges(changes, e));
        if (changes.some((c)=>c.type === 'remove')) setDirty(true);
    }, []);
    const onConnect = useCallback((c)=>{
        if (!editable || !c.source || !c.target) return;
        if (c.source === c.target) {
            toast(t('err.relationship_self_relationship'), 'danger');
            return;
        }
        setConnect({
            source: c.source,
            target: c.target
        });
    }, [
        editable,
        toast,
        t
    ]);
    async function addObject(o) {
        if (nodes.some((n)=>n.id === o.id)) {
            toast(t('diag.alreadyOnCanvas'), 'danger');
            return;
        }
        const center = rf.screenToFlowPosition({
            x: window.innerWidth / 2 - 100,
            y: window.innerHeight / 2 - 40
        });
        const jitter = nodes.length % 6 * 24;
        setNodes((n)=>[
                ...n,
                {
                    id: o.id,
                    type: 'bunyan',
                    position: {
                        x: center.x + jitter,
                        y: center.y + jitter
                    },
                    data: {
                        object: o
                    }
                }
            ]);
        // draw the relationships that already exist between this object and the others on the canvas
        try {
            const rels = await api("/repository/relationships?objectId=".concat(o.id));
            const present = new Set([
                ...nodes.map((n)=>n.id),
                o.id
            ]);
            setEdges((es)=>{
                const have = new Set(es.map((e)=>e.id));
                const add = rels.filter((r)=>present.has(r.sourceId) && present.has(r.targetId)).map((r)=>edgeFrom({
                        ...r,
                        state: 'saved',
                        changeSetId: null,
                        changeSetNumber: null
                    })).filter((e)=>!have.has(e.id));
                return [
                    ...es,
                    ...add
                ];
            });
        } catch (e) {
        /* the object is still added */ }
        setDirty(true);
    }
    /** Layered automatic layout (the same function the API uses), applied to the canvas; saving is up to the user. */ function autoLayout() {
        const pos = layoutNodes(nodes.map((n)=>({
                id: n.id,
                width: 190,
                height: 58
            })), edges.map((e)=>({
                source: e.source,
                target: e.target
            })), {
            direction
        });
        setNodes((ns)=>ns.map((n)=>{
                var _pos_n_id;
                return {
                    ...n,
                    position: (_pos_n_id = pos[n.id]) !== null && _pos_n_id !== void 0 ? _pos_n_id : n.position
                };
            }));
        setDirty(true);
        setTimeout(()=>rf.fitView({
                padding: 0.2
            }), 60);
    }
    async function save(note) {
        if (!diagram) return;
        setSaving(true);
        try {
            const content = {
                nodes: nodes.map((n)=>({
                        objectId: n.id,
                        x: n.position.x,
                        y: n.position.y
                    })),
                edges: edges.map((e)=>({
                        relation: e.data.relation,
                        sourceId: e.source,
                        targetId: e.target
                    }))
            };
            const res = await api("/diagrams/".concat(id), {
                method: 'PUT',
                body: {
                    name,
                    content,
                    expectedVersion: diagram.version,
                    note
                }
            });
            toast(t('diag.saved', {
                v: res.version
            }));
            await load();
        } catch (e) {
            onError(e);
        } finally{
            setSaving(false);
        }
    }
    useEffect(()=>{
        if (!confirmDelete) {
            setImpact(null);
            setWithElements(false);
            return;
        }
        let live = true;
        api("/diagrams/".concat(id, "/deletion-impact")).then((r)=>live && setImpact(r)).catch(()=>live && setImpact(null));
        return ()=>{
            live = false;
        };
    }, [
        confirmDelete,
        id
    ]);
    async function deleteDiagram() {
        try {
            const r = await api("/diagrams/".concat(id).concat(withElements ? '?withElements=true' : ''), {
                method: 'DELETE'
            });
            const csGone = r.changeSetsDeleted && r.changeSetsDeleted.length ? ' ' + t('diag.deletedCs', {
                n: r.changeSetsDeleted.length,
                list: r.changeSetsDeleted.map((x)=>'#' + x).join(', ')
            }) : '';
            toast((withElements ? t('diag.deletedWith', {
                n: r.deleted.length,
                m: r.sentForApproval.length,
                k: r.kept.length
            }) : t('diag.deleted')) + csGone);
            router.push('/diagrams');
        } catch (e) {
            onError(e);
        }
    }
    const selected = useMemo(()=>edges.filter((e)=>e.selected).length + nodes.filter((n)=>n.selected).length, [
        edges,
        nodes
    ]);
    // clicking an element shows what it is connected to: its neighbours and the lines to them stay bright, the rest fades
    const focus = useMemo(()=>{
        const n = nodes.find((x)=>x.selected);
        return n ? n.id : null;
    }, [
        nodes
    ]);
    const view = useMemo(()=>{
        if (!focus) return {
            nodes,
            edges,
            links: []
        };
        const near = new Set([
            focus
        ]);
        const links = [];
        for (const e of edges){
            if (e.source !== focus && e.target !== focus) continue;
            const other = e.source === focus ? e.target : e.source;
            near.add(other);
            links.push({
                id: other,
                relation: e.data && e.data.relation,
                out: e.source === focus
            });
        }
        return {
            nodes: nodes.map((n)=>({
                    ...n,
                    style: {
                        ...n.style,
                        opacity: near.has(n.id) ? 1 : 0.2,
                        transition: 'opacity .2s'
                    }
                })),
            edges: edges.map((e)=>{
                const on = e.source === focus || e.target === focus;
                return {
                    ...e,
                    animated: on || e.animated,
                    zIndex: on ? 10 : 0,
                    style: {
                        ...e.style,
                        stroke: on ? 'var(--accent-fill)' : e.style && e.style.stroke,
                        strokeWidth: on ? 3 : 1.5,
                        opacity: on ? 1 : 0.12
                    },
                    labelStyle: {
                        fontWeight: on ? 700 : 400,
                        opacity: on ? 1 : 0.15
                    }
                };
            }),
            links
        };
    }, [
        nodes,
        edges,
        focus
    ]);
    const byId = useMemo(()=>new Map(nodes.map((n)=>[
                n.id,
                n.data && n.data.object
            ])), [
        nodes
    ]);
    if (error) return /*#__PURE__*/ _jsx(ErrorBox, {
        error: error,
        onRetry: load
    });
    if (!diagram) return /*#__PURE__*/ _jsx(Loading, {});
    return /*#__PURE__*/ _jsxs("div", {
        className: "diagram-wrap",
        children: [
            /*#__PURE__*/ _jsxs("div", {
                className: "diagram-main",
                children: [
                    /*#__PURE__*/ _jsxs("div", {
                        className: "diagram-toolbar",
                        children: [
                            /*#__PURE__*/ _jsx(Link, {
                                href: "/diagrams",
                                className: "bunyan-btn",
                                "data-variant": "ghost",
                                children: t('nav.diagrams')
                            }),
                            /*#__PURE__*/ _jsx("label", {
                                className: "sr-only",
                                htmlFor: "diagram-name",
                                children: t('diag.name')
                            }),
                            /*#__PURE__*/ _jsx("input", {
                                id: "diagram-name",
                                className: "field",
                                style: {
                                    width: 260,
                                    flex: '0 0 auto'
                                },
                                value: name,
                                disabled: !editable,
                                onChange: (e)=>(setName(e.target.value), setDirty(true))
                            }),
                            /*#__PURE__*/ _jsx(Badge, {
                                children: t('diag.version', {
                                    v: diagram.version
                                })
                            }),
                            dirty ? /*#__PURE__*/ _jsx(Badge, {
                                tone: "warning",
                                children: t('diag.unsaved')
                            }) : null,
                            /*#__PURE__*/ _jsx("span", {
                                className: "top-spacer"
                            }),
                            editable ? /*#__PURE__*/ _jsxs(_Fragment, {
                                children: [
                                    /*#__PURE__*/ _jsx("label", {
                                        className: "sr-only",
                                        htmlFor: "layout-dir",
                                        children: t('diag.layoutDirection')
                                    }),
                                    /*#__PURE__*/ _jsxs("select", {
                                        id: "layout-dir",
                                        className: "field",
                                        style: {
                                            maxWidth: 150,
                                            flex: '0 0 auto'
                                        },
                                        value: direction,
                                        onChange: (e)=>setDirection(e.target.value),
                                        children: [
                                            /*#__PURE__*/ _jsx("option", {
                                                value: "TB",
                                                children: t('diag.topDown')
                                            }),
                                            /*#__PURE__*/ _jsx("option", {
                                                value: "LR",
                                                children: t('diag.leftRight')
                                            })
                                        ]
                                    }),
                                    /*#__PURE__*/ _jsxs(Button, {
                                        onClick: autoLayout,
                                        children: [
                                            /*#__PURE__*/ _jsx(Icon, {
                                                name: "layout"
                                            }),
                                            " ",
                                            t('diag.autoLayout')
                                        ]
                                    })
                                ]
                            }) : null,
                            /*#__PURE__*/ _jsx(Button, {
                                onClick: ()=>rf.fitView({
                                        padding: 0.2
                                    }),
                                children: t('diag.fit')
                            }),
                            /*#__PURE__*/ _jsxs(Button, {
                                onClick: ()=>setHistory(true),
                                children: [
                                    /*#__PURE__*/ _jsx(Icon, {
                                        name: "history"
                                    }),
                                    " ",
                                    t('diag.history')
                                ]
                            }),
                            /*#__PURE__*/ _jsxs("a", {
                                className: "bunyan-btn",
                                href: "/api/proxy/diagrams/".concat(id, "/export?format=svg&lang=").concat(locale),
                                download: true,
                                children: [
                                    /*#__PURE__*/ _jsx(Icon, {
                                        name: "download"
                                    }),
                                    " SVG"
                                ]
                            }),
                            /*#__PURE__*/ _jsxs("a", {
                                className: "bunyan-btn",
                                href: "/api/proxy/diagrams/".concat(id, "/export?format=json"),
                                download: true,
                                children: [
                                    /*#__PURE__*/ _jsx(Icon, {
                                        name: "download"
                                    }),
                                    " JSON"
                                ]
                            }),
                            editable ? /*#__PURE__*/ _jsxs(_Fragment, {
                                children: [
                                    /*#__PURE__*/ _jsxs(Button, {
                                        variant: "primary",
                                        onClick: ()=>save(),
                                        disabled: saving || !dirty,
                                        children: [
                                            /*#__PURE__*/ _jsx(Icon, {
                                                name: "save"
                                            }),
                                            " ",
                                            t('common.save')
                                        ]
                                    }),
                                    /*#__PURE__*/ _jsx(Button, {
                                        variant: "danger",
                                        onClick: ()=>setConfirmDelete(true),
                                        "aria-label": t('diag.delete'),
                                        children: /*#__PURE__*/ _jsx(Icon, {
                                            name: "trash"
                                        })
                                    })
                                ]
                            }) : null
                        ]
                    }),
                    focus ? /*#__PURE__*/ _jsxs("div", {
                        className: "focus-bar",
                        role: "status",
                        children: [
                            /*#__PURE__*/ _jsx("strong", {
                                children: byId.get(focus) ? loc(byId.get(focus).name, byId.get(focus).nameAr) : ''
                            }),
                            /*#__PURE__*/ _jsx("span", {
                                className: "muted",
                                children: view.links.length ? t('diag.linkedCount', {
                                    n: view.links.length
                                }) : t('diag.noLinks')
                            }),
                            view.links.map((l, i)=>{
                                const o = byId.get(l.id);
                                return /*#__PURE__*/ _jsxs("span", {
                                    className: "focus-chip",
                                    children: [
                                        /*#__PURE__*/ _jsx("em", {
                                            children: (l.out ? '\u2192 ' : '\u2190 ') + t("rel.".concat(l.relation))
                                        }),
                                        ' ',
                                        o ? loc(o.name, o.nameAr) : ''
                                    ]
                                }, i);
                            })
                        ]
                    }) : null,
                    /*#__PURE__*/ _jsx("div", {
                        className: "diagram-canvas",
                        style: {
                            position: 'relative'
                        },
                        "aria-label": t('diag.canvas'),
                        role: "application",
                        children: [
                            nodes.length === 0 ? /*#__PURE__*/ _jsx("div", {
                                className: "diagram-empty-hint",
                                children: /*#__PURE__*/ _jsxs("div", {
                                    children: [
                                        /*#__PURE__*/ _jsx("strong", {
                                            children: t('diag.emptyTitle')
                                        }),
                                        /*#__PURE__*/ _jsx("p", {
                                            className: "small",
                                            children: t('diag.emptyBody')
                                        })
                                    ]
                                })
                            }, "empty") : null,
                            /*#__PURE__*/ _jsxs(ReactFlow, {
                            nodes: view.nodes,
                            edges: view.edges,
                            nodeTypes: nodeTypes,
                            onNodesChange: onNodesChange,
                            onEdgesChange: onEdgesChange,
                            onConnect: onConnect,
                            connectionMode: ConnectionMode.Loose,
                            nodesDraggable: editable,
                            nodesConnectable: editable,
                            elementsSelectable: true,
                            deleteKeyCode: editable ? [
                                'Delete',
                                'Backspace'
                            ] : null,
                            fitView: true,
                            minZoom: 0.2,
                            maxZoom: 2,
                            onlyRenderVisibleElements: nodes.length > 150,
                            children: [
                                /*#__PURE__*/ _jsx(Background, {}),
                                /*#__PURE__*/ _jsx(Controls, {
                                    showInteractive: false
                                }),
                                /*#__PURE__*/ _jsx(MiniMap, {
                                    pannable: true,
                                    zoomable: true
                                })
                            ]
                            }, "flow")
                        ]
                    })
                ]
            }),
            /*#__PURE__*/ _jsxs("aside", {
                className: "diagram-side",
                "aria-label": t('diag.palette'),
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        style: {
                            fontSize: 15
                        },
                        children: t('diag.addObjects')
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "small",
                        children: t('diag.tip')
                    }),
                    editable ? /*#__PURE__*/ _jsxs(_Fragment, {
                        children: [
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('common.search'),
                                children: (fid)=>/*#__PURE__*/ _jsx("input", {
                                        id: fid,
                                        className: "field",
                                        type: "search",
                                        value: q,
                                        onChange: (e)=>setQ(e.target.value),
                                        placeholder: t('repo.searchPlaceholder')
                                    })
                            }),
                            /*#__PURE__*/ _jsx("p", {
                                className: "small muted",
                                children: q.trim() ? t('diag.resultsFor') : t('diag.resultsDefault')
                            }),
                            results.length ? /*#__PURE__*/ _jsx("ul", {
                                className: "palette-list",
                                children: results.map((r)=>/*#__PURE__*/ _jsx("li", {
                                        children: /*#__PURE__*/ _jsxs("button", {
                                            type: "button",
                                            onClick: ()=>addObject(r),
                                            children: [
                                                /*#__PURE__*/ _jsx("span", {
                                                    children: loc(r.name, r.nameAr)
                                                }),
                                                /*#__PURE__*/ _jsx("span", {
                                                    className: "small",
                                                    children: typeName(r.typeKey)
                                                })
                                            ]
                                        })
                                    }, r.id))
                            }) : null
                        ]
                    }) : /*#__PURE__*/ _jsx("p", {
                        className: "small",
                        children: t('diag.readOnly')
                    }),
                    /*#__PURE__*/ _jsx(DiagramLegend, {
                        objects: nodes.map((n)=>n.data.object)
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "banner",
                        "data-tone": "info",
                        role: "note",
                        style: {
                            marginTop: 16
                        },
                        children: /*#__PURE__*/ _jsx("p", {
                            children: t('diag.pendingLegend')
                        })
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "small",
                        "aria-live": "polite",
                        children: selected ? t('diag.selected', {
                            n: selected
                        }) : ''
                    }),
                    diagram.undrawnRelationships.length ? /*#__PURE__*/ _jsx("p", {
                        className: "small",
                        children: t('diag.undrawn', {
                            n: diagram.undrawnRelationships.length
                        })
                    }) : null
                ]
            }),
            connect ? /*#__PURE__*/ _jsx(ConnectDialog, {
                diagramId: id,
                source: nodes.find((n)=>n.id === connect.source).data.object,
                target: nodes.find((n)=>n.id === connect.target).data.object,
                onClose: ()=>setConnect(null),
                onCreated: (relation, res)=>{
                    setConnect(null);
                    var _res_changeSetId, _res_number;
                    const e = edgeFrom({
                        relation,
                        sourceId: connect.source,
                        targetId: connect.target,
                        state: res.routed ? 'pending' : 'saved',
                        changeSetId: (_res_changeSetId = res.changeSetId) !== null && _res_changeSetId !== void 0 ? _res_changeSetId : null,
                        changeSetNumber: (_res_number = res.number) !== null && _res_number !== void 0 ? _res_number : null
                    });
                    setEdges((es)=>es.some((x)=>x.id === e.id) ? es : [
                            ...es,
                            e
                        ]);
                    setDirty(true);
                }
            }) : null,
            history ? /*#__PURE__*/ _jsx(HistoryDialog, {
                id: id,
                editable: editable,
                onClose: ()=>setHistory(false),
                onRestored: ()=>{
                    setHistory(false);
                    load();
                }
            }) : null,
            confirmDelete ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('diag.delete'),
                onClose: ()=>setConfirmDelete(false),
                actions: /*#__PURE__*/ _jsx(Button, {
                    variant: "danger",
                    onClick: deleteDiagram,
                    children: t('common.delete')
                }),
                children: /*#__PURE__*/ _jsxs("div", {
                    className: "diag-delete",
                    children: [
                        /*#__PURE__*/ _jsx("p", {
                            children: t('diag.deleteBody', {
                                name: diagram.name
                            })
                        }),
                        impact ? impact.summary.removable > 0 ? /*#__PURE__*/ _jsxs("div", {
                            className: "banner",
                            "data-tone": withElements ? 'danger' : 'warning',
                            role: "group",
                            children: [
                                /*#__PURE__*/ _jsxs("label", {
                                    className: "check-row",
                                    children: [
                                        /*#__PURE__*/ _jsx("input", {
                                            type: "checkbox",
                                            checked: withElements,
                                            disabled: !can('repo.write'),
                                            onChange: (e)=>setWithElements(e.target.checked)
                                        }),
                                        ' ',
                                        t('diag.deleteWith', {
                                            n: impact.summary.removable,
                                            m: impact.summary.relationshipsOfRemovable
                                        })
                                    ]
                                }),
                                /*#__PURE__*/ _jsx("ul", {
                                    className: "small",
                                    children: impact.elements.filter((e)=>e.exclusive && !e.blocked).map((e)=>/*#__PURE__*/ _jsxs("li", {
                                            children: [
                                                loc(e.name, e.nameAr),
                                                ' · ',
                                                t('diag.deleteRels', {
                                                    n: e.relationships
                                                })
                                            ]
                                        }, e.id))
                                }),
                                /*#__PURE__*/ _jsx("p", {
                                    className: "small",
                                    children: t('diag.deleteWithNote')
                                })
                            ]
                        }) : /*#__PURE__*/ _jsx("p", {
                            className: "small",
                            children: t('diag.deleteNothing', {
                                n: impact.summary.elements
                            })
                        }) : null,
                        impact && impact.summary.shared + impact.summary.blocked > 0 ? /*#__PURE__*/ _jsx("p", {
                            className: "small",
                            children: t('diag.deleteShared', {
                                n: impact.summary.shared + impact.summary.blocked
                            })
                        }) : null
                    ]
                })
            }) : null
        ]
    });
}
const ALL_RELATIONS = ['composition', 'aggregation', 'assignment', 'realization', 'serving', 'access', 'influence', 'association', 'triggering', 'flow', 'specialization'];
/** Choose the relation for a new connection: only relations the metamodel allows are offered. */ function ConnectDialog(param) {
    let { source, target, onClose, onCreated, diagramId } = param;
    const { t, loc } = useI18n();
    const { toast } = useToast();
    const [allowed, setAllowed] = useState(null);
    const [relation, setRelation] = useState('');
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    useEffect(()=>{
        api('/metamodel/allowed-relations', {
            method: 'POST',
            body: {
                sourceId: source.id,
                targetId: target.id
            }
        }).then((r)=>{
            setAllowed(r.relations);
            if (r.relations.length === 1) setRelation(r.relations[0].relation);
        }).catch(()=>setAllowed([]));
    }, [
        source.id,
        target.id
    ]);
    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
            const res = await api('/repository/relationships', {
                method: 'POST',
                body: {
                    relation,
                    sourceId: source.id,
                    targetId: target.id,
                    // the change set this connection may create belongs to the diagram, and goes when the diagram is deleted
                    diagramId
                }
            });
            var _res_number;
            toast(res.routed ? t('repo.sentForApproval', {
                number: (_res_number = res.number) !== null && _res_number !== void 0 ? _res_number : ''
            }) : t('repo.relationshipAdded'));
            onCreated(relation, res);
        } catch (err) {
            const e2 = err;
            setError(errorMessage(t, e2.code, e2.params));
        } finally{
            setBusy(false);
        }
    }
    return /*#__PURE__*/ _jsx(Dialog, {
        title: t('diag.newConnection'),
        onClose: onClose,
        actions: /*#__PURE__*/ _jsx("button", {
            type: "submit",
            form: "connect-form",
            className: "bunyan-btn",
            "data-variant": "primary",
            disabled: !relation || busy,
            children: t('common.create')
        }),
        children: /*#__PURE__*/ _jsxs("form", {
            id: "connect-form",
            className: "stack",
            onSubmit: submit,
            noValidate: true,
            children: [
                /*#__PURE__*/ _jsxs("p", {
                    children: [
                        /*#__PURE__*/ _jsx("strong", {
                            children: loc(source.name, source.nameAr)
                        }),
                        " → ",
                        /*#__PURE__*/ _jsx("strong", {
                            children: loc(target.name, target.nameAr)
                        })
                    ]
                }),
                allowed === null ? /*#__PURE__*/ _jsx(Loading, {}) : null,
                allowed && allowed.length === 0 ? /*#__PURE__*/ _jsx("div", {
                    className: "banner",
                    "data-tone": "danger",
                    role: "alert",
                    children: /*#__PURE__*/ _jsx("p", {
                        children: t('diag.notAllowed')
                    })
                }) : null,
                allowed && allowed.length > 0 ? /*#__PURE__*/ _jsx(Field, {
                    label: t('repo.relation'),
                    children: (id)=>/*#__PURE__*/ _jsxs("select", {
                            id: id,
                            className: "field",
                            value: relation,
                            onChange: (e)=>setRelation(e.target.value),
                            children: [
                                /*#__PURE__*/ _jsx("option", {
                                    value: "",
                                    children: "—"
                                }),
                                // every kind is listed (composition included); the ones the metamodel does not allow between these two types are greyed out
                                ALL_RELATIONS.map((rel)=>{
                                    const ok = allowed.some((a)=>a.relation === rel);
                                    return /*#__PURE__*/ _jsx("option", {
                                        value: rel,
                                        disabled: !ok,
                                        children: ok ? t("rel.".concat(rel)) : t('rel.notAllowed', { name: t("rel.".concat(rel)) })
                                    }, rel);
                                })
                            ]
                        })
                }) : null,
                allowed && allowed.length > 0 && !allowed.some((a)=>a.relation === 'composition') ? /*#__PURE__*/ _jsx("p", {
                    className: "small muted",
                    children: t('rel.compositionNote')
                }) : null,
                error ? /*#__PURE__*/ _jsx("div", {
                    className: "banner",
                    "data-tone": "danger",
                    role: "alert",
                    children: /*#__PURE__*/ _jsx("p", {
                        children: error
                    })
                }) : null
            ]
        })
    });
}
function HistoryDialog(param) {
    let { id, editable, onClose, onRestored } = param;
    const { t, fmtDateTime } = useI18n();
    const { toast } = useToast();
    const onError = useErrorToast();
    const [rows, setRows] = useState(null);
    useEffect(()=>{
        api("/diagrams/".concat(id, "/versions")).then(setRows).catch(()=>setRows([]));
    }, [
        id
    ]);
    async function restore(v) {
        try {
            await api("/diagrams/".concat(id, "/restore/").concat(v), {
                method: 'POST'
            });
            toast(t('diag.restored', {
                v
            }));
            onRestored();
        } catch (e) {
            onError(e);
        }
    }
    return /*#__PURE__*/ _jsxs(Dialog, {
        title: t('diag.history'),
        onClose: onClose,
        wide: true,
        children: [
            rows === null ? /*#__PURE__*/ _jsx(Loading, {}) : null,
            rows ? /*#__PURE__*/ _jsx("div", {
                className: "table-scroll",
                children: /*#__PURE__*/ _jsxs("table", {
                    className: "data-table",
                    children: [
                        /*#__PURE__*/ _jsx("caption", {
                            className: "sr-only",
                            children: t('diag.history')
                        }),
                        /*#__PURE__*/ _jsx("thead", {
                            children: /*#__PURE__*/ _jsxs("tr", {
                                children: [
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('repo.version')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('common.date')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('repo.changedBy')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('diag.note')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        className: "num",
                                        children: t('diag.nodes')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: /*#__PURE__*/ _jsx("span", {
                                            className: "sr-only",
                                            children: t('common.actions')
                                        })
                                    })
                                ]
                            })
                        }),
                        /*#__PURE__*/ _jsx("tbody", {
                            children: rows.map((v, i)=>{
                                var _v_note;
                                return /*#__PURE__*/ _jsxs("tr", {
                                    children: [
                                        /*#__PURE__*/ _jsx("td", {
                                            className: "num",
                                            children: v.version
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: fmtDateTime(v.savedAt)
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: /*#__PURE__*/ _jsx(Person, {
                                                name: v.savedByName
                                            })
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: (_v_note = v.note) !== null && _v_note !== void 0 ? _v_note : ''
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            className: "num",
                                            children: v.nodeCount
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: editable && i > 0 ? /*#__PURE__*/ _jsx(Button, {
                                                size: "sm",
                                                onClick: ()=>restore(v.version),
                                                children: t('diag.restore')
                                            }) : null
                                        })
                                    ]
                                }, v.version);
                            })
                        })
                    ]
                })
            }) : null
        ]
    });
}
