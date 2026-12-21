// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Fragment, Suspense, useEffect, useState } from 'react';
import { ObjectFormDialog } from '@/components/ObjectForm';
import { MetricDetail } from '@/components/MetricDetail';
import { ViewpointGaps } from '@/components/ViewpointGaps';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, Metric, PageHead, Tabs, useErrorToast, useToast } from '@/components/ui';
import { LayerBadge, TypeBadge } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useMe } from '@/lib/me';
import { LayerLegend } from '@/components/LayerLegend';
import { DeleteDialog, EditAttributeDialog, EditRelationshipTypeDialog, EditTypeDialog, GroupDialog } from '@/components/MetamodelManage';
import { useI18n } from '@/i18n';
const LAYERS = [
    'motivation',
    'strategy',
    'business',
    'application',
    'data',
    'technology',
    'implementation',
    'other'
];
const RELATIONS = [
    'composition',
    'aggregation',
    'assignment',
    'realization',
    'serving',
    'access',
    'influence',
    'association',
    'triggering',
    'flow',
    'specialization'
];
function MetamodelInner() {
    var _overview_data, _overview_data1, _overview_data2, _overview_data3;
    const { t, fmtNumber } = useI18n();
    const router = useRouter();
    const pathname = usePathname();
    const params = useSearchParams();
    var _params_get;
    const tab = (_params_get = params.get('tab')) !== null && _params_get !== void 0 ? _params_get : 'types';
    const overview = useFetch('/metamodel/overview');
    const { can } = useMe();
    const [newObject, setNewObject] = useState(false);
    const [detail, setDetail] = useState(null);
    const templates = useFetch('/metamodel/templates');
    useEffect(()=>{
        if (params.get('new') === 'object' && can('repo.write')) setNewObject(true);
    }, [
        params
    ]);
    const setTab = (k)=>router.replace("".concat(pathname, "?tab=").concat(k));
    var _overview_data_objectTypes, _overview_data_relationshipTypes, _overview_data_viewpoints, _overview_data_definitionComponents;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.architecture'),
                title: t('mm.title'),
                lede: t('mm.lede'),
                actions: can('repo.write') ? /*#__PURE__*/ _jsxs(Button, {
                    variant: "primary",
                    onClick: ()=>setNewObject(true),
                    children: [
                        /*#__PURE__*/ _jsx(Icon, {
                            name: "plus"
                        }),
                        " ",
                        t('mm.newObject')
                    ]
                }) : null
            }),
            newObject ? /*#__PURE__*/ _jsx(ObjectFormDialog, {
                mode: "create",
                onClose: ()=>setNewObject(false),
                onDone: (r)=>{
                    setNewObject(false);
                    router.push(r && r.routed && r.changeSetId && !r.seq ? "/governance/change-sets/".concat(r.changeSetId) : r && r.id ? "/repository/".concat(r.id) : '/repository');
                }
            }) : null,
            detail ? /*#__PURE__*/ _jsx(MetricDetail, {
                kind: detail,
                onClose: ()=>setDetail(null)
            }) : null,
            /*#__PURE__*/ _jsxs("div", {
                className: "grid-5",
                children: [
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('mm.objectTypes'),
                        onClick: ()=>router.push('/metamodel/explore/types'),
                        value: fmtNumber((_overview_data_objectTypes = (_overview_data = overview.data) === null || _overview_data === void 0 ? void 0 : _overview_data.objectTypes) !== null && _overview_data_objectTypes !== void 0 ? _overview_data_objectTypes : 0),
                        hint: t('mm.objectTypesHint'),
                        tone: "accent"
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('mm.relationshipTypes'),
                        onClick: ()=>router.push('/metamodel/explore/relationships'),
                        value: fmtNumber((_overview_data_relationshipTypes = (_overview_data1 = overview.data) === null || _overview_data1 === void 0 ? void 0 : _overview_data1.relationshipTypes) !== null && _overview_data_relationshipTypes !== void 0 ? _overview_data_relationshipTypes : 0),
                        hint: t('mm.relationshipTypesHint')
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('mm.viewpoints'),
                        onClick: ()=>router.push('/metamodel/explore/viewpoints'),
                        value: fmtNumber((_overview_data_viewpoints = (_overview_data2 = overview.data) === null || _overview_data2 === void 0 ? void 0 : _overview_data2.viewpoints) !== null && _overview_data_viewpoints !== void 0 ? _overview_data_viewpoints : 0),
                        hint: t('mm.viewpointsHint')
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('mm.components'),
                        onClick: ()=>router.push('/metamodel/explore/components'),
                        value: fmtNumber((_overview_data_definitionComponents = (_overview_data3 = overview.data) === null || _overview_data3 === void 0 ? void 0 : _overview_data3.definitionComponents) !== null && _overview_data_definitionComponents !== void 0 ? _overview_data_definitionComponents : 0),
                        hint: t('mm.componentsHint')
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('mm.tabTemplates'),
                        onClick: ()=>router.push('/metamodel/explore/templates'),
                        value: fmtNumber(templates.data ? templates.data.filter((x)=>x.appliedAt).length : 0) + ' / ' + fmtNumber(templates.data ? templates.data.length : 0),
                        hint: t('mm.templatesHint')
                    })
                ]
            }),
            /*#__PURE__*/ _jsx("div", {
                className: "banner",
                "data-tone": "info",
                role: "note",
                children: /*#__PURE__*/ _jsx("p", {
                    children: t('mm.standards')
                })
            }),
            /*#__PURE__*/ _jsx(Tabs, {
                label: t('mm.title'),
                value: tab,
                onChange: setTab,
                tabs: [
                    {
                        key: 'types',
                        label: t('mm.tabTypes')
                    },
                    {
                        key: 'relationships',
                        label: t('mm.tabRelationships')
                    },
                    {
                        key: 'viewpoints',
                        label: t('mm.tabViewpoints')
                    },
                    {
                        key: 'definition',
                        label: t('mm.tabDefinition')
                    },
                    {
                        key: 'templates',
                        label: t('mm.tabTemplates')
                    }
                ]
            }),
            tab === 'types' ? /*#__PURE__*/ _jsx(TypesTab, {
                onChanged: overview.reload
            }) : null,
            tab === 'relationships' ? /*#__PURE__*/ _jsx(RelationshipsTab, {
                onChanged: overview.reload
            }) : null,
            tab === 'viewpoints' ? /*#__PURE__*/ _jsx(ViewpointsTab, {}) : null,
            tab === 'definition' ? /*#__PURE__*/ _jsx(DefinitionTab, {}) : null,
            tab === 'templates' ? /*#__PURE__*/ _jsx(TemplatesTab, {
                onChanged: overview.reload
            }) : null
        ]
    });
}
export default function MetamodelPage() {
    return /*#__PURE__*/ _jsx(Suspense, {
        fallback: /*#__PURE__*/ _jsx(Loading, {}),
        children: /*#__PURE__*/ _jsx(MetamodelInner, {})
    });
}
/* ----------------------------------------------------------- object types */ function TypesTab(param) {
    let { onChanged } = param;
    const { t, loc } = useI18n();
    const { can } = useMe();
    const { types, reload, attrLabel } = useCatalog();
    const [layer, setLayer] = useState('');
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(null);
    const [adding, setAdding] = useState(null);
    const [creating, setCreating] = useState(false);
    const [usage, setUsage] = useState('');
    const [editType, setEditType] = useState(null);
    const [editAttr, setEditAttr] = useState(null);
    const [del, setDel] = useState(null);
    const [sort, setSort] = useState('name');
    const emptyTypes = types.filter((x)=>x.objectCount === 0).length;
    const rows = types.filter((x)=>(!layer || x.layer === layer) && (!usage || (usage === 'none' ? x.objectCount === 0 : x.objectCount > 0)) && (!q || "".concat(x.nameEn, " ").concat(x.nameAr, " ").concat(x.key).toLowerCase().includes(q.toLowerCase()))).sort((a, b)=>sort === 'fewest' ? a.objectCount - b.objectCount || loc(a.nameEn, a.nameAr).localeCompare(loc(b.nameEn, b.nameAr)) : sort === 'most' ? b.objectCount - a.objectCount || loc(a.nameEn, a.nameAr).localeCompare(loc(b.nameEn, b.nameAr)) : 0);
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsxs("div", {
                className: "filter-bar",
                role: "search",
                children: [
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('common.search'),
                        children: (id)=>/*#__PURE__*/ _jsx("input", {
                                id: id,
                                className: "field",
                                type: "search",
                                value: q,
                                onChange: (e)=>setQ(e.target.value)
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('mm.layer'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: layer,
                                onChange: (e)=>setLayer(e.target.value),
                                children: [
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "",
                                        children: t('common.all')
                                    }),
                                    LAYERS.map((l)=>/*#__PURE__*/ _jsx("option", {
                                            value: l,
                                            children: t("layer.".concat(l))
                                        }, l))
                                ]
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('mm.usage'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: usage,
                                onChange: (e)=>setUsage(e.target.value),
                                children: [
                                    /*#__PURE__*/ _jsx("option", { value: "", children: t('common.all') }),
                                    /*#__PURE__*/ _jsx("option", { value: "with", children: t('mm.usage.with') }),
                                    /*#__PURE__*/ _jsx("option", { value: "none", children: t('mm.usage.none', { n: emptyTypes }) })
                                ]
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('mm.sort'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: sort,
                                onChange: (e)=>setSort(e.target.value),
                                children: [
                                    /*#__PURE__*/ _jsx("option", { value: "name", children: t('mm.sort.name') }),
                                    /*#__PURE__*/ _jsx("option", { value: "fewest", children: t('mm.sort.fewest') }),
                                    /*#__PURE__*/ _jsx("option", { value: "most", children: t('mm.sort.most') })
                                ]
                            })
                    }),
                    can('metamodel.manage') ? /*#__PURE__*/ _jsxs(Button, {
                        variant: "primary",
                        onClick: ()=>setCreating(true),
                        children: [
                            /*#__PURE__*/ _jsx(Icon, {
                                name: "plus"
                            }),
                            " ",
                            t('mm.newType')
                        ]
                    }) : null
                ]
            }),
            /*#__PURE__*/ _jsx(LayerLegend, {}),
            /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface table-scroll",
                children: [
                    /*#__PURE__*/ _jsxs("table", {
                        className: "data-table",
                        children: [
                            /*#__PURE__*/ _jsx("caption", {
                                className: "sr-only",
                                children: t('mm.tabTypes')
                            }),
                            /*#__PURE__*/ _jsx("thead", {
                                children: /*#__PURE__*/ _jsxs("tr", {
                                    children: [
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('repo.name')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('mm.layer')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: "ArchiMate"
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            className: "num",
                                            children: t('mm.attributes')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            className: "num",
                                            children: t('mm.objects')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('mm.origin')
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
                                children: rows.map((x)=>{
                                    var _x_archimate;
                                    return /*#__PURE__*/ _jsxs(Fragment, {
                                        children: [
                                            /*#__PURE__*/ _jsxs("tr", {
                                                children: [
                                                    /*#__PURE__*/ _jsxs("td", {
                                                        children: [
                                                            /*#__PURE__*/ _jsx("button", {
                                                                type: "button",
                                                                className: "link-btn",
                                                                "aria-expanded": open === x.key,
                                                                onClick: ()=>setOpen(open === x.key ? null : x.key),
                                                                children: loc(x.nameEn, x.nameAr)
                                                            }),
                                                            /*#__PURE__*/ _jsx("div", {
                                                                className: "small mono",
                                                                children: x.key
                                                            })
                                                        ]
                                                    }),
                                                    /*#__PURE__*/ _jsx("td", {
                                                        children: /*#__PURE__*/ _jsx(LayerBadge, {
                                                            layer: x.layer
                                                        })
                                                    }),
                                                    /*#__PURE__*/ _jsx("td", {
                                                        children: (_x_archimate = x.archimate) !== null && _x_archimate !== void 0 ? _x_archimate : /*#__PURE__*/ _jsx("span", {
                                                            className: "muted",
                                                            children: "—"
                                                        })
                                                    }),
                                                    /*#__PURE__*/ _jsx("td", {
                                                        className: "num",
                                                        children: x.attributes.length
                                                    }),
                                                    /*#__PURE__*/ _jsx("td", {
                                                        className: "num",
                                                        children: x.objectCount
                                                    }),
                                                    /*#__PURE__*/ _jsx("td", {
                                                        children: x.isStandard ? /*#__PURE__*/ _jsx(Badge, {
                                                            children: t('mm.standard')
                                                        }) : /*#__PURE__*/ _jsx(Badge, {
                                                            tone: "brand",
                                                            children: x.source === 'custom' ? t('mm.custom') : t('mm.extension')
                                                        })
                                                    }),
                                                    /*#__PURE__*/ _jsx("td", {
                                                        children: can('metamodel.manage') ? /*#__PURE__*/ _jsxs("div", {
                                                            className: "row",
                                                            children: [
                                                                /*#__PURE__*/ _jsx(Button, { size: "sm", onClick: ()=>setAdding(x), children: t('mm.addAttribute') }),
                                                                /*#__PURE__*/ _jsx(Button, { size: "sm", onClick: ()=>setEditType(x), "aria-label": t('mm.editItem', { name: loc(x.nameEn, x.nameAr) }), children: t('common.edit') }),
                                                                !x.isStandard ? /*#__PURE__*/ _jsx(Button, { size: "sm", variant: "danger", onClick: ()=>setDel({ title: t('mm.deleteType'), body: t('mm.deleteBody', { name: loc(x.nameEn, x.nameAr) }), path: "/metamodel/object-types/" + encodeURIComponent(x.key) }), "aria-label": t('mm.deleteItem', { name: loc(x.nameEn, x.nameAr) }), children: t('common.delete') }) : null
                                                            ]
                                                        }) : null
                                                    })
                                                ]
                                            }),
                                            open === x.key ? /*#__PURE__*/ _jsx("tr", {
                                                children: /*#__PURE__*/ _jsx("td", {
                                                    colSpan: 7,
                                                    children: /*#__PURE__*/ _jsx("div", {
                                                        className: "pill-list",
                                                        children: x.attributes.map((a)=>/*#__PURE__*/ _jsxs("span", {
                                                                className: "attr-chip",
                                                                children: [
                                                                    /*#__PURE__*/ _jsxs(Badge, {
                                                                        title: a.key,
                                                                        children: [
                                                                            attrLabel(a),
                                                                            " \xb7 ",
                                                                            t("attrtype.".concat(a.type))
                                                                        ]
                                                                    }),
                                                                    can('metamodel.manage') ? /*#__PURE__*/ _jsxs(_Fragment, {
                                                                        children: [
                                                                            /*#__PURE__*/ _jsx("button", { type: "button", className: "link-btn", onClick: ()=>setEditAttr({ type: x, attr: a }), "aria-label": t('mm.editItem', { name: attrLabel(a) }), children: t('common.edit') }),
                                                                            a.key !== 'owner' ? /*#__PURE__*/ _jsx("button", { type: "button", className: "link-btn", onClick: ()=>setDel({ title: t('mm.deleteAttr'), body: t('mm.deleteBody', { name: attrLabel(a) }), path: "/metamodel/object-types/" + encodeURIComponent(x.key) + "/attributes/" + encodeURIComponent(a.key) }), "aria-label": t('mm.deleteItem', { name: attrLabel(a) }), children: t('common.delete') }) : null
                                                                        ]
                                                                    }) : null
                                                                ]
                                                            }, a.key))
                                                    })
                                                })
                                            }) : null
                                        ]
                                    }, x.key);
                                })
                            })
                        ]
                    }),
                    rows.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('common.noResults')
                    }) : null
                ]
            }),
            adding ? /*#__PURE__*/ _jsx(AttributeDialog, {
                type: adding,
                onClose: ()=>setAdding(null),
                onDone: ()=>{
                    setAdding(null);
                    reload();
                    onChanged();
                }
            }) : null,
            creating ? /*#__PURE__*/ _jsx(TypeDialog, {
                onClose: ()=>setCreating(false),
                onDone: ()=>{
                    setCreating(false);
                    reload();
                    onChanged();
                }
            }) : null,
            editType ? /*#__PURE__*/ _jsx(EditTypeDialog, { type: editType, onClose: ()=>setEditType(null), onDone: ()=>{ setEditType(null); reload(); onChanged(); } }) : null,
            editAttr ? /*#__PURE__*/ _jsx(EditAttributeDialog, { type: editAttr.type, attr: editAttr.attr, onClose: ()=>setEditAttr(null), onDone: ()=>{ setEditAttr(null); reload(); onChanged(); } }) : null,
            del ? /*#__PURE__*/ _jsx(DeleteDialog, { ...del, onClose: ()=>setDel(null), onDone: ()=>{ setDel(null); reload(); onChanged(); } }) : null
        ]
    });
}
function TypeDialog(param) {
    let { onClose, onDone } = param;
    const { t } = useI18n();
    const { toast } = useToast();
    const onError = useErrorToast();
    const [key, setKey] = useState('');
    const [nameEn, setNameEn] = useState('');
    const [nameAr, setNameAr] = useState('');
    const [layer, setLayer] = useState('business');
    async function submit(e) {
        e.preventDefault();
        try {
            await api('/metamodel/object-types', {
                method: 'POST',
                body: {
                    key,
                    nameEn,
                    nameAr,
                    layer
                }
            });
            toast(t('mm.typeCreated'));
            onDone();
        } catch (err) {
            onError(err);
        }
    }
    return /*#__PURE__*/ _jsx(Dialog, {
        title: t('mm.newType'),
        onClose: onClose,
        actions: /*#__PURE__*/ _jsx("button", {
            type: "submit",
            form: "type-form",
            className: "bunyan-btn",
            "data-variant": "primary",
            disabled: !key || !nameEn || !nameAr,
            children: t('common.create')
        }),
        children: /*#__PURE__*/ _jsxs("form", {
            id: "type-form",
            className: "stack",
            onSubmit: submit,
            noValidate: true,
            children: [
                /*#__PURE__*/ _jsx(Field, {
                    label: t('mm.key'),
                    hint: t('mm.keyHint'),
                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                            id: id,
                            className: "field mono",
                            dir: "ltr",
                            value: key,
                            onChange: (e)=>setKey(e.target.value.toLowerCase()),
                            pattern: "[a-z][a-z0-9_]{1,48}"
                        })
                }),
                /*#__PURE__*/ _jsx(Field, {
                    label: t('mm.nameEn'),
                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                            id: id,
                            className: "field",
                            dir: "ltr",
                            value: nameEn,
                            onChange: (e)=>setNameEn(e.target.value)
                        })
                }),
                /*#__PURE__*/ _jsx(Field, {
                    label: t('mm.nameAr'),
                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                            id: id,
                            className: "field",
                            dir: "rtl",
                            value: nameAr,
                            onChange: (e)=>setNameAr(e.target.value)
                        })
                }),
                /*#__PURE__*/ _jsx(Field, {
                    label: t('mm.layer'),
                    children: (id)=>/*#__PURE__*/ _jsx("select", {
                            id: id,
                            className: "field",
                            value: layer,
                            onChange: (e)=>setLayer(e.target.value),
                            children: LAYERS.map((l)=>/*#__PURE__*/ _jsx("option", {
                                    value: l,
                                    children: t("layer.".concat(l))
                                }, l))
                        })
                }),
                /*#__PURE__*/ _jsx(LayerLegend, {})
            ]
        })
    });
}
function AttributeDialog(param) {
    let { type, onClose, onDone } = param;
    const { t, loc } = useI18n();
    const { toast } = useToast();
    const onError = useErrorToast();
    const [key, setKey] = useState('');
    const [en, setEn] = useState('');
    const [ar, setAr] = useState('');
    const [kind, setKind] = useState('text');
    const [options, setOptions] = useState('');
    async function submit(e) {
        e.preventDefault();
        try {
            const opts = kind === 'enum' ? options.split(',').map((s)=>s.trim()).filter(Boolean).map((s)=>({
                    value: s.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
                    en: s,
                    ar: s
                })) : undefined;
            await api("/metamodel/object-types/".concat(type.key, "/attributes"), {
                method: 'POST',
                body: {
                    key,
                    en,
                    ar,
                    type: kind,
                    options: opts
                }
            });
            toast(t('mm.attributeAdded'));
            onDone();
        } catch (err) {
            onError(err);
        }
    }
    return /*#__PURE__*/ _jsx(Dialog, {
        title: "".concat(t('mm.addAttribute'), " \xb7 ").concat(loc(type.nameEn, type.nameAr)),
        onClose: onClose,
        actions: /*#__PURE__*/ _jsx("button", {
            type: "submit",
            form: "attr-form",
            className: "bunyan-btn",
            "data-variant": "primary",
            disabled: !key || !en || !ar,
            children: t('common.create')
        }),
        children: /*#__PURE__*/ _jsxs("form", {
            id: "attr-form",
            className: "stack",
            onSubmit: submit,
            noValidate: true,
            children: [
                /*#__PURE__*/ _jsx(Field, {
                    label: t('mm.key'),
                    hint: t('mm.keyHint'),
                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                            id: id,
                            className: "field mono",
                            dir: "ltr",
                            value: key,
                            onChange: (e)=>setKey(e.target.value.toLowerCase())
                        })
                }),
                /*#__PURE__*/ _jsx(Field, {
                    label: t('mm.nameEn'),
                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                            id: id,
                            className: "field",
                            dir: "ltr",
                            value: en,
                            onChange: (e)=>setEn(e.target.value)
                        })
                }),
                /*#__PURE__*/ _jsx(Field, {
                    label: t('mm.nameAr'),
                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                            id: id,
                            className: "field",
                            dir: "rtl",
                            value: ar,
                            onChange: (e)=>setAr(e.target.value)
                        })
                }),
                /*#__PURE__*/ _jsx(Field, {
                    label: t('mm.attrType'),
                    children: (id)=>/*#__PURE__*/ _jsx("select", {
                            id: id,
                            className: "field",
                            value: kind,
                            onChange: (e)=>setKind(e.target.value),
                            children: [
                                'text',
                                'longtext',
                                'number',
                                'date',
                                'boolean',
                                'enum'
                            ].map((k)=>/*#__PURE__*/ _jsx("option", {
                                    value: k,
                                    children: t("attrtype.".concat(k))
                                }, k))
                        })
                }),
                kind === 'enum' ? /*#__PURE__*/ _jsx(Field, {
                    label: t('mm.options'),
                    hint: t('mm.optionsHint'),
                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                            id: id,
                            className: "field",
                            value: options,
                            onChange: (e)=>setOptions(e.target.value)
                        })
                }) : null
            ]
        })
    });
}
/* ------------------------------------------------------ relationship types */ function RelationshipsTab(param) {
    let { onChanged } = param;
    const { t, loc } = useI18n();
    const { can } = useMe();
    const { types, typeName } = useCatalog();
    const [relation, setRelation] = useState('');
    const [type, setType] = useState('');
    const [q, setQ] = useState('');
    const [creating, setCreating] = useState(false);
    const [editRel, setEditRel] = useState(null);
    const [delRel, setDelRel] = useState(null);
    const path = "/metamodel/relationship-types?".concat(new URLSearchParams({
        ...relation ? {
            relation
        } : {},
        ...type ? {
            type
        } : {}
    }));
    const list = useFetch(path);
    var _list_data;
    const rows = ((_list_data = list.data) !== null && _list_data !== void 0 ? _list_data : []).filter((r)=>!q || "".concat(r.nameEn, " ").concat(r.nameAr).toLowerCase().includes(q.toLowerCase()));
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsxs("div", {
                className: "filter-bar",
                role: "search",
                children: [
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('common.search'),
                        children: (id)=>/*#__PURE__*/ _jsx("input", {
                                id: id,
                                className: "field",
                                type: "search",
                                value: q,
                                onChange: (e)=>setQ(e.target.value)
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('mm.relation'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: relation,
                                onChange: (e)=>setRelation(e.target.value),
                                children: [
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "",
                                        children: t('common.all')
                                    }),
                                    RELATIONS.map((r)=>/*#__PURE__*/ _jsx("option", {
                                            value: r,
                                            children: t("rel.".concat(r))
                                        }, r))
                                ]
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('mm.involvesType'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: type,
                                onChange: (e)=>setType(e.target.value),
                                children: [
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "",
                                        children: t('common.all')
                                    }),
                                    types.map((x)=>/*#__PURE__*/ _jsx("option", {
                                            value: x.key,
                                            children: loc(x.nameEn, x.nameAr)
                                        }, x.key))
                                ]
                            })
                    }),
                    can('metamodel.manage') ? /*#__PURE__*/ _jsxs(Button, {
                        variant: "primary",
                        onClick: ()=>setCreating(true),
                        children: [
                            /*#__PURE__*/ _jsx(Icon, {
                                name: "plus"
                            }),
                            " ",
                            t('mm.newRelationshipType')
                        ]
                    }) : null
                ]
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface table-scroll",
                children: [
                    list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
                    /*#__PURE__*/ _jsxs("table", {
                        className: "data-table",
                        children: [
                            /*#__PURE__*/ _jsx("caption", {
                                className: "sr-only",
                                children: t('mm.tabRelationships')
                            }),
                            /*#__PURE__*/ _jsx("thead", {
                                children: /*#__PURE__*/ _jsxs("tr", {
                                    children: [
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('mm.relationshipType')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('mm.source')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('mm.relation')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('mm.target')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('mm.origin')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: /*#__PURE__*/ _jsx("span", { className: "sr-only", children: t('common.actions') })
                                        })
                                    ]
                                })
                            }),
                            /*#__PURE__*/ _jsx("tbody", {
                                children: rows.map((r)=>/*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("td", {
                                                children: loc(r.nameEn, r.nameAr)
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: /*#__PURE__*/ _jsx(TypeBadge, {
                                                    type: r.sourceType
                                                })
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: t("rel.".concat(r.relation))
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: /*#__PURE__*/ _jsx(TypeBadge, {
                                                    type: r.targetType
                                                })
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: r.isStandard ? /*#__PURE__*/ _jsx(Badge, {
                                                    children: t('mm.standard')
                                                }) : /*#__PURE__*/ _jsx(Badge, {
                                                    tone: "brand",
                                                    children: r.source === 'custom' ? t('mm.custom') : t('mm.extension')
                                                })
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: can('metamodel.manage') ? /*#__PURE__*/ _jsxs("div", {
                                                    className: "row",
                                                    children: [
                                                        /*#__PURE__*/ _jsx(Button, { size: "sm", onClick: ()=>setEditRel(r), "aria-label": t('mm.editItem', { name: loc(r.nameEn, r.nameAr) }), children: t('common.edit') }),
                                                        !r.isStandard ? /*#__PURE__*/ _jsx(Button, { size: "sm", variant: "danger", onClick: ()=>setDelRel({ title: t('mm.deleteRel'), body: t('mm.deleteBody', { name: loc(r.nameEn, r.nameAr) }), path: "/metamodel/relationship-types/" + encodeURIComponent(r.key) }), "aria-label": t('mm.deleteItem', { name: loc(r.nameEn, r.nameAr) }), children: t('common.delete') }) : null
                                                    ]
                                                }) : null
                                            })
                                        ]
                                    }, r.key))
                            })
                        ]
                    }),
                    list.data && rows.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('common.noResults')
                    }) : null,
                    /*#__PURE__*/ _jsx("div", {
                        className: "pager",
                        children: /*#__PURE__*/ _jsx("span", {
                            children: t('mm.countShown', {
                                n: rows.length
                            })
                        })
                    })
                ]
            }),
            editRel ? /*#__PURE__*/ _jsx(EditRelationshipTypeDialog, { row: editRel, onClose: ()=>setEditRel(null), onDone: ()=>{ setEditRel(null); list.reload(); } }) : null,
            delRel ? /*#__PURE__*/ _jsx(DeleteDialog, { ...delRel, onClose: ()=>setDelRel(null), onDone: ()=>{ setDelRel(null); list.reload(); } }) : null,
            creating ? /*#__PURE__*/ _jsx(RelationshipTypeDialog, {
                onClose: ()=>setCreating(false),
                onDone: ()=>{
                    setCreating(false);
                    list.reload();
                    onChanged();
                },
                typeName: typeName
            }) : null
        ]
    });
}
function RelationshipTypeDialog(param) {
    let { onClose, onDone, typeName } = param;
    var _types_, _types_1;
    const { t } = useI18n();
    const { types } = useCatalog();
    const { toast } = useToast();
    const onError = useErrorToast();
    const [relation, setRelation] = useState('association');
    var _types__key;
    const [source, setSource] = useState((_types__key = (_types_ = types[0]) === null || _types_ === void 0 ? void 0 : _types_.key) !== null && _types__key !== void 0 ? _types__key : '');
    var _types__key1;
    const [target, setTarget] = useState((_types__key1 = (_types_1 = types[0]) === null || _types_1 === void 0 ? void 0 : _types_1.key) !== null && _types__key1 !== void 0 ? _types__key1 : '');
    async function submit(e) {
        e.preventDefault();
        try {
            await api('/metamodel/relationship-types', {
                method: 'POST',
                body: {
                    relation,
                    source,
                    target
                }
            });
            toast(t('mm.relationshipTypeCreated'));
            onDone();
        } catch (err) {
            onError(err);
        }
    }
    const options = /*#__PURE__*/ _jsx(_Fragment, {
        children: types.map((x)=>/*#__PURE__*/ _jsx("option", {
                value: x.key,
                children: typeName(x.key)
            }, x.key))
    });
    return /*#__PURE__*/ _jsx(Dialog, {
        title: t('mm.newRelationshipType'),
        onClose: onClose,
        actions: /*#__PURE__*/ _jsx("button", {
            type: "submit",
            form: "rt-form",
            className: "bunyan-btn",
            "data-variant": "primary",
            children: t('common.create')
        }),
        children: /*#__PURE__*/ _jsxs("form", {
            id: "rt-form",
            className: "stack",
            onSubmit: submit,
            children: [
                /*#__PURE__*/ _jsx(Field, {
                    label: t('mm.source'),
                    children: (id)=>/*#__PURE__*/ _jsx("select", {
                            id: id,
                            className: "field",
                            value: source,
                            onChange: (e)=>setSource(e.target.value),
                            children: options
                        })
                }),
                /*#__PURE__*/ _jsx(Field, {
                    label: t('mm.relation'),
                    children: (id)=>/*#__PURE__*/ _jsx("select", {
                            id: id,
                            className: "field",
                            value: relation,
                            onChange: (e)=>setRelation(e.target.value),
                            children: RELATIONS.map((r)=>/*#__PURE__*/ _jsx("option", {
                                    value: r,
                                    children: t("rel.".concat(r))
                                }, r))
                        })
                }),
                /*#__PURE__*/ _jsx(Field, {
                    label: t('mm.target'),
                    children: (id)=>/*#__PURE__*/ _jsx("select", {
                            id: id,
                            className: "field",
                            value: target,
                            onChange: (e)=>setTarget(e.target.value),
                            children: options
                        })
                })
            ]
        })
    });
}
/* --------------------------------------------------------------- viewpoints */ function ViewpointsTab() {
    const [det, setDet] = useState(null);
    const [showGaps, setShowGaps] = useState(true);
    var _list_data, _list_data1;
    const { t, loc, fmtNumber } = useI18n();
    const { typeName } = useCatalog();
    const list = useFetch('/metamodel/viewpoints');
    const [origin, setOrigin] = useState('');
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(null);
    const { can } = useMe();
    const [group, setGroup] = useState(null);
    const [delVp, setDelVp] = useState(null);
    var _list_data2;
    const rows = ((_list_data2 = list.data) !== null && _list_data2 !== void 0 ? _list_data2 : []).filter((v)=>(!origin || v.origin === origin) && (!q || "".concat(v.nameEn, " ").concat(v.nameAr).toLowerCase().includes(q.toLowerCase())));
    var _list_data3;
    const covered = ((_list_data3 = list.data) !== null && _list_data3 !== void 0 ? _list_data3 : []).filter((v)=>v.typesWithoutObjects === 0).length;
    var _list_data_length, _list_data_length1;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            det ? /*#__PURE__*/ _jsx(MetricDetail, {
                kind: det,
                onClose: ()=>setDet(null)
            }) : null,
            /*#__PURE__*/ _jsxs("div", {
                className: "grid-3",
                children: [
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('mm.vpCatalogue'),
                        onClick: ()=>setDet('viewpoints'),
                        value: fmtNumber((_list_data_length = (_list_data = list.data) === null || _list_data === void 0 ? void 0 : _list_data.length) !== null && _list_data_length !== void 0 ? _list_data_length : 0)
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('mm.vpFullyCovered'),
                        onClick: ()=>setDet('covered'),
                        value: fmtNumber(covered),
                        tone: "success",
                        hint: t('mm.vpFullyCoveredHint')
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('mm.vpGaps'),
                        onClick: ()=>setShowGaps((v)=>!v),
                        value: fmtNumber(((_list_data_length1 = (_list_data1 = list.data) === null || _list_data1 === void 0 ? void 0 : _list_data1.length) !== null && _list_data_length1 !== void 0 ? _list_data_length1 : 0) - covered),
                        tone: "warning",
                        hint: t('mm.vpGapsHint')
                    })
                ]
            }),
            showGaps ? /*#__PURE__*/ _jsx(ViewpointGaps, { onClose: ()=>setShowGaps(false), onChanged: ()=>list.reload() }) : null,
            /*#__PURE__*/ _jsxs("div", {
                className: "filter-bar",
                role: "search",
                children: [
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('common.search'),
                        children: (id)=>/*#__PURE__*/ _jsx("input", {
                                id: id,
                                className: "field",
                                type: "search",
                                value: q,
                                onChange: (e)=>setQ(e.target.value)
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('mm.vpOrigin'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: origin,
                                onChange: (e)=>setOrigin(e.target.value),
                                children: [
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "",
                                        children: t('common.all')
                                    }),
                                    [
                                        'archimate',
                                        'togaf',
                                        'nora',
                                        'custom'
                                    ].map((o)=>/*#__PURE__*/ _jsx("option", {
                                            value: o,
                                            children: t("origin.".concat(o))
                                        }, o))
                                ]
                            })
                    }),
                    covered < ((_list_data_length = (_list_data = list.data) === null || _list_data === void 0 ? void 0 : _list_data.length) !== null && _list_data_length !== void 0 ? _list_data_length : 0) ? /*#__PURE__*/ _jsxs(Button, { variant: "primary", "aria-expanded": showGaps, onClick: ()=>setShowGaps((v)=>!v), children: [ /*#__PURE__*/ _jsx(Icon, { name: "flow" }), " ", t('mm.gapsOpen') ] }) : null,
                    can('metamodel.manage') ? /*#__PURE__*/ _jsxs(Button, { variant: "primary", onClick: ()=>setGroup({ kind: 'viewpoint' }), children: [ /*#__PURE__*/ _jsx(Icon, { name: "plus" }), " ", t('mm.newViewpoint') ] }) : null
                ]
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface table-scroll",
                children: [
                    list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
                    /*#__PURE__*/ _jsxs("table", {
                        className: "data-table",
                        children: [
                            /*#__PURE__*/ _jsx("caption", {
                                className: "sr-only",
                                children: t('mm.tabViewpoints')
                            }),
                            /*#__PURE__*/ _jsx("thead", {
                                children: /*#__PURE__*/ _jsxs("tr", {
                                    children: [
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('mm.viewpoint')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('mm.vpOrigin')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('mm.layer')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            className: "num",
                                            children: t('mm.vpTypes')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            className: "num",
                                            children: t('mm.objects')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('mm.vpCoverage')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: /*#__PURE__*/ _jsx("span", { className: "sr-only", children: t('common.actions') })
                                        })
                                    ]
                                })
                            }),
                            /*#__PURE__*/ _jsx("tbody", {
                                children: rows.map((v)=>/*#__PURE__*/ _jsxs(Fragment, {
                                        children: [
                                            /*#__PURE__*/ _jsxs("tr", {
                                                children: [
                                                    /*#__PURE__*/ _jsx("td", {
                                                        children: /*#__PURE__*/ _jsx("button", {
                                                            type: "button",
                                                            className: "link-btn",
                                                            "aria-expanded": open === v.key,
                                                            onClick: ()=>setOpen(open === v.key ? null : v.key),
                                                            children: loc(v.nameEn, v.nameAr)
                                                        })
                                                    }),
                                                    /*#__PURE__*/ _jsx("td", {
                                                        children: /*#__PURE__*/ _jsx(Badge, {
                                                            children: t("origin.".concat(v.origin))
                                                        })
                                                    }),
                                                    /*#__PURE__*/ _jsx("td", {
                                                        children: v.domain === 'cross' ? /*#__PURE__*/ _jsx(Badge, {
                                                            children: t('layer.cross')
                                                        }) : /*#__PURE__*/ _jsx(LayerBadge, {
                                                            layer: v.domain
                                                        })
                                                    }),
                                                    /*#__PURE__*/ _jsx("td", {
                                                        className: "num",
                                                        children: v.types.length
                                                    }),
                                                    /*#__PURE__*/ _jsx("td", {
                                                        className: "num",
                                                        children: v.instanceCount
                                                    }),
                                                    /*#__PURE__*/ _jsx("td", {
                                                        children: v.typesWithoutObjects === 0 ? /*#__PURE__*/ _jsx(Badge, {
                                                            tone: "success",
                                                            children: t('mm.vpCovered')
                                                        }) : /*#__PURE__*/ _jsx(Badge, {
                                                            tone: "warning",
                                                            children: t('mm.vpMissing', {
                                                                n: v.typesWithoutObjects
                                                            })
                                                        })
                                                    }),
                                                    /*#__PURE__*/ _jsx("td", {
                                                        children: can('metamodel.manage') ? /*#__PURE__*/ _jsxs("div", {
                                                            className: "row",
                                                            children: [
                                                                /*#__PURE__*/ _jsx(Button, { size: "sm", onClick: ()=>setGroup({ kind: 'viewpoint', item: v }), "aria-label": t('mm.editItem', { name: loc(v.nameEn, v.nameAr) }), children: t('common.edit') }),
                                                                !v.isStandard ? /*#__PURE__*/ _jsx(Button, { size: "sm", variant: "danger", onClick: ()=>setDelVp({ title: t('mm.deleteViewpoint'), body: t('mm.deleteBody', { name: loc(v.nameEn, v.nameAr) }), path: "/metamodel/viewpoints/" + encodeURIComponent(v.key) }), "aria-label": t('mm.deleteItem', { name: loc(v.nameEn, v.nameAr) }), children: t('common.delete') }) : null
                                                            ]
                                                        }) : null
                                                    })
                                                ]
                                            }),
                                            open === v.key ? /*#__PURE__*/ _jsx("tr", {
                                                children: /*#__PURE__*/ _jsxs("td", {
                                                    colSpan: 7,
                                                    children: [
                                                        /*#__PURE__*/ _jsx("div", {
                                                            className: "pill-list",
                                                            children: v.types.map((k)=>/*#__PURE__*/ _jsx(TypeBadge, {
                                                                    type: k
                                                                }, k))
                                                        }),
                                                        /*#__PURE__*/ _jsx("p", {
                                                            className: "small",
                                                            children: typeName(v.types[0])
                                                        })
                                                    ]
                                                })
                                            }) : null
                                        ]
                                    }, v.key))
                            })
                        ]
                    }),
                    list.data && rows.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('common.noResults')
                    }) : null
                ]
            }),
            group ? /*#__PURE__*/ _jsx(GroupDialog, { kind: group.kind, item: group.item, onClose: ()=>setGroup(null), onDone: ()=>{ setGroup(null); list.reload(); } }) : null,
            delVp ? /*#__PURE__*/ _jsx(DeleteDialog, { ...delVp, onClose: ()=>setDelVp(null), onDone: ()=>{ setDelVp(null); list.reload(); } }) : null
        ]
    });
}
/* ---------------------------------------------------------- definition model */ function DefinitionTab() {
    const [det, setDet] = useState(null);
    const { can } = useMe();
    const [group, setGroup] = useState(null);
    const [delCmp, setDelCmp] = useState(null);
    const { t, loc, fmtNumber } = useI18n();
    const list = useFetch('/metamodel/definition-model');
    var _list_data;
    const data = (_list_data = list.data) !== null && _list_data !== void 0 ? _list_data : [];
    const byDomain = LAYERS.map((l)=>({
            layer: l,
            items: data.filter((c)=>c.domain === l)
        })).filter((g)=>g.items.length);
    const populated = data.filter((c)=>c.instanceCount > 0).length;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            det ? /*#__PURE__*/ _jsx(MetricDetail, {
                kind: det,
                onClose: ()=>setDet(null)
            }) : null,
            /*#__PURE__*/ _jsxs("div", {
                className: "grid-3",
                children: [
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('mm.components'),
                        onClick: ()=>setDet('components'),
                        value: fmtNumber(data.length)
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('mm.populated'),
                        onClick: ()=>setDet('populated'),
                        value: fmtNumber(populated),
                        tone: "success",
                        hint: t('mm.populatedHint')
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('mm.notModelled'),
                        onClick: ()=>setDet('unmodelled'),
                        value: fmtNumber(data.length - populated),
                        tone: "warning",
                        hint: t('mm.notModelledHint')
                    })
                ]
            }),
            can('metamodel.manage') ? /*#__PURE__*/ _jsx("div", { className: "row", children: /*#__PURE__*/ _jsxs(Button, { variant: "primary", onClick: ()=>setGroup({ kind: 'component' }), children: [ /*#__PURE__*/ _jsx(Icon, { name: "plus" }), " ", t('mm.newComponent') ] }) }) : null,
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
            byDomain.map((g)=>/*#__PURE__*/ _jsxs("section", {
                    className: "section",
                    "aria-labelledby": "dm-".concat(g.layer),
                    children: [
                        /*#__PURE__*/ _jsxs("h2", {
                            id: "dm-".concat(g.layer),
                            children: [
                                /*#__PURE__*/ _jsx(LayerBadge, {
                                    layer: g.layer
                                }),
                                " ",
                                /*#__PURE__*/ _jsx("span", {
                                    className: "small",
                                    children: t('mm.componentCount', {
                                        n: g.items.length
                                    })
                                })
                            ]
                        }),
                        /*#__PURE__*/ _jsx("div", {
                            className: "grid-3",
                            style: {
                                marginBottom: 0
                            },
                            children: g.items.map((c)=>/*#__PURE__*/ _jsxs("div", {
                                    className: "bunyan-metric",
                                    "data-tone": c.instanceCount ? 'success' : 'warning',
                                    children: [
                                        /*#__PURE__*/ _jsx("p", {
                                            className: "bunyan-metric-label",
                                            children: loc(c.nameEn, c.nameAr)
                                        }),
                                        /*#__PURE__*/ _jsx("p", {
                                            className: "bunyan-metric-value",
                                            children: fmtNumber(c.instanceCount)
                                        }),
                                        /*#__PURE__*/ _jsx("div", {
                                            className: "pill-list",
                                            children: c.types.map((k)=>/*#__PURE__*/ _jsx(TypeBadge, {
                                                    type: k
                                                }, k))
                                        }),
                                        can('metamodel.manage') ? /*#__PURE__*/ _jsxs("div", {
                                            className: "row",
                                            children: [
                                                /*#__PURE__*/ _jsx(Button, { size: "sm", onClick: ()=>setGroup({ kind: 'component', item: c }), "aria-label": t('mm.editItem', { name: loc(c.nameEn, c.nameAr) }), children: t('common.edit') }),
                                                !c.isStandard ? /*#__PURE__*/ _jsx(Button, { size: "sm", variant: "danger", onClick: ()=>setDelCmp({ title: t('mm.deleteComponent'), body: t('mm.deleteBody', { name: loc(c.nameEn, c.nameAr) }), path: "/metamodel/definition-model/" + encodeURIComponent(c.key) }), "aria-label": t('mm.deleteItem', { name: loc(c.nameEn, c.nameAr) }), children: t('common.delete') }) : null
                                            ]
                                        }) : null
                                    ]
                                }, c.key))
                        })
                    ]
                }, g.layer)),
            group ? /*#__PURE__*/ _jsx(GroupDialog, { kind: group.kind, item: group.item, onClose: ()=>setGroup(null), onDone: ()=>{ setGroup(null); list.reload(); } }) : null,
            delCmp ? /*#__PURE__*/ _jsx(DeleteDialog, { ...delCmp, onClose: ()=>setDelCmp(null), onDone: ()=>{ setDelCmp(null); list.reload(); } }) : null
        ]
    });
}/* ---------------------------------------------------------------- templates */ function TemplatesTab(param) {
    let { onChanged } = param;
    const { t, loc, fmtDate } = useI18n();
    const { can } = useMe();
    const { reload } = useCatalog();
    const { toast } = useToast();
    const onError = useErrorToast();
    const list = useFetch('/metamodel/templates');
    const [busy, setBusy] = useState(null);
    async function apply(key) {
        setBusy(key);
        try {
            await api("/metamodel/templates/".concat(key, "/apply"), {
                method: 'POST'
            });
            toast(t('mm.templateApplied'));
            list.reload();
            reload();
            onChanged();
        } catch (e) {
            onError(e);
        } finally{
            setBusy(null);
        }
    }
    var _list_data;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx("p", {
                className: "small",
                style: {
                    marginBottom: 12
                },
                children: t('mm.templatesLede')
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
            /*#__PURE__*/ _jsx("div", {
                className: "grid-2",
                children: ((_list_data = list.data) !== null && _list_data !== void 0 ? _list_data : []).map((tpl)=>/*#__PURE__*/ _jsxs("div", {
                        className: "bunyan-surface",
                        "data-pad": "true",
                        children: [
                            /*#__PURE__*/ _jsxs("div", {
                                className: "row-between",
                                children: [
                                    /*#__PURE__*/ _jsx("h3", {
                                        children: loc(tpl.nameEn, tpl.nameAr)
                                    }),
                                    tpl.appliedAt ? /*#__PURE__*/ _jsx(Badge, {
                                        tone: "success",
                                        children: t('mm.applied', {
                                            date: fmtDate(tpl.appliedAt)
                                        })
                                    }) : null
                                ]
                            }),
                            /*#__PURE__*/ _jsx("p", {
                                className: "small",
                                children: loc(tpl.descriptionEn, tpl.descriptionAr)
                            }),
                            /*#__PURE__*/ _jsx("div", {
                                className: "pill-list",
                                style: {
                                    margin: '8px 0 12px'
                                },
                                children: tpl.objectTypes.map((o)=>/*#__PURE__*/ _jsx(Badge, {
                                        children: loc(o.nameEn, o.nameAr)
                                    }, o.key))
                            }),
                            /*#__PURE__*/ _jsx("p", {
                                className: "small",
                                children: t('mm.templateStats', {
                                    rels: tpl.relationshipTypeCount,
                                    attrs: tpl.extraAttributeCount
                                })
                            }),
                            can('metamodel.manage') && !tpl.appliedAt ? /*#__PURE__*/ _jsx(Button, {
                                variant: "primary",
                                disabled: busy === tpl.key,
                                onClick: ()=>apply(tpl.key),
                                children: t('mm.applyTemplate')
                            }) : null
                        ]
                    }, tpl.key))
            })
        ]
    });
}
