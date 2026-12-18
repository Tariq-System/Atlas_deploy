// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, Empty, ErrorBox, Field, Icon, Loading, PageHead, Pager } from '@/components/ui';
import { TypeBadge } from '@/components/common';
import { ObjectFormDialog } from '@/components/ObjectForm';
import { useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';
const LIMIT = 25;
export default function RepositoryPage() {
    var _list_data;
    const { t, loc, fmtDate } = useI18n();
    const { types, optionLabel, getType, typeLayer } = useCatalog();
    const layers = Array.from(new Set(types.map((x)=>x.layer)));
    const { can } = useMe();
    const router = useRouter();
    const [q, setQ] = useState('');
    const [debounced, setDebounced] = useState('');
    // the command centre links here with a filter already chosen
    const sp = useSearchParams();
    const [type, setType] = useState(sp.get('type') ?? '');
    const [status, setStatus] = useState('');
    const [owner, setOwner] = useState(sp.get('owner') ?? '');
    const [layer, setLayer] = useState(sp.get('layer') ?? '');
    const [unit, setUnit] = useState(sp.get('unit') ?? '');
    const [system, setSystem] = useState(sp.get('linkedTo') ?? '');
    const units = useFetch('/repository/units');
    const systems = useFetch('/repository/objects?type=application_component&limit=500');
    const owners = useFetch('/repository/owners');
    const [offset, setOffset] = useState(0);
    const [creating, setCreating] = useState(false);
    useEffect(()=>{
        const id = setTimeout(()=>{
            setDebounced(q);
            setOffset(0);
        }, 250);
        return ()=>clearTimeout(id);
    }, [
        q
    ]);
    const params = new URLSearchParams({
        limit: String(LIMIT),
        offset: String(offset)
    });
    if (debounced) params.set('q', debounced);
    if (type) params.set('type', type);
    if (status) params.set('status', status);
    if (owner) params.set('owner', owner);
    if (layer) params.set('layer', layer);
    if (unit) params.set('unit', unit);
    if (system) params.set('linkedTo', system);
    const list = useFetch("/repository/objects?".concat(params));
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.architecture'),
                title: t('repo.title'),
                lede: t('repo.lede'),
                actions: can('repo.write') ? /*#__PURE__*/ _jsxs(Button, {
                    variant: "primary",
                    onClick: ()=>router.push('/metamodel?new=object'),
                    children: [
                        /*#__PURE__*/ _jsx(Icon, {
                            name: "plus"
                        }),
                        " ",
                        t('repo.newObject')
                    ]
                }) : null
            }),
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
                                onChange: (e)=>setQ(e.target.value),
                                placeholder: t('repo.searchPlaceholder')
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('repo.type'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: type,
                                onChange: (e)=>{
                                    setType(e.target.value);
                                    setOffset(0);
                                },
                                children: [
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "",
                                        children: t('common.all')
                                    }),
                                    types.map((x)=>/*#__PURE__*/ _jsxs("option", {
                                            value: x.key,
                                            children: [
                                                loc(x.nameEn, x.nameAr),
                                                " (",
                                                x.objectCount,
                                                ")"
                                            ]
                                        }, x.key))
                                ]
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('repo.layer'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: layer,
                                onChange: (e)=>{
                                    setLayer(e.target.value);
                                    setOffset(0);
                                },
                                children: [
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "",
                                        children: t('common.all')
                                    }),
                                    layers.map((l)=>/*#__PURE__*/ _jsx("option", {
                                            value: l,
                                            children: t("layer.".concat(l))
                                        }, l))
                                ]
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('repo.unit'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: unit,
                                onChange: (e)=>{
                                    setUnit(e.target.value);
                                    setOffset(0);
                                },
                                children: [
                                    /*#__PURE__*/ _jsx("option", { value: "", children: t('common.all') }),
                                    /*#__PURE__*/ _jsx("option", { value: "-", children: t('repo.noUnit') }),
                                    (units.data || []).map((u)=>/*#__PURE__*/ _jsx("option", { value: u.id, children: loc(u.name, u.nameAr) + ' (' + u.n + ')' }, u.id))
                                ]
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('repo.system'),
                        hint: t('repo.systemHint'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: system,
                                onChange: (e)=>{
                                    setSystem(e.target.value);
                                    setOffset(0);
                                },
                                children: [
                                    /*#__PURE__*/ _jsx("option", { value: "", children: t('common.all') }),
                                    (systems.data?.rows || []).map((o)=>/*#__PURE__*/ _jsx("option", { value: o.id, children: loc(o.name, o.nameAr) }, o.id))
                                ]
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('repo.owner'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: owner,
                                onChange: (e)=>{
                                    setOwner(e.target.value);
                                    setOffset(0);
                                },
                                children: [
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "",
                                        children: t('common.all')
                                    }),
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "-",
                                        children: t('repo.noOwner')
                                    }),
                                    (owners.data || []).map((o)=>/*#__PURE__*/ _jsxs("option", {
                                            value: o.owner,
                                            children: [
                                                o.owner,
                                                " (",
                                                o.n,
                                                ")"
                                            ]
                                        }, o.owner))
                                ]
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('repo.status'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: status,
                                onChange: (e)=>{
                                    setStatus(e.target.value);
                                    setOffset(0);
                                },
                                children: [
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "",
                                        children: t('common.all')
                                    }),
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "active",
                                        children: t('status.active')
                                    }),
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "retired",
                                        children: t('status.retired')
                                    })
                                ]
                            })
                    })
                ]
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface",
                children: [
                    list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : list.data && list.data.rows.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('repo.empty')
                    }) : /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('repo.title')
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
                                                children: t('repo.type')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('repo.layer')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('attr.owner')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('attr.lifecycle')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                className: "num",
                                                children: t('repo.version')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('repo.updated')
                                            })
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsx("tbody", {
                                    children: (_list_data = list.data) === null || _list_data === void 0 ? void 0 : _list_data.rows.map((o)=>{
                                        var _getType;
                                        const lifecycle = (_getType = getType(o.typeKey)) === null || _getType === void 0 ? void 0 : _getType.attributes.find((a)=>a.key === 'lifecycle');
                                        var _o_attributes_owner;
                                        return /*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        /*#__PURE__*/ _jsx(Link, {
                                                            href: "/repository/".concat(o.id),
                                                            children: loc(o.name, o.nameAr)
                                                        }),
                                                        o.status === 'retired' ? /*#__PURE__*/ _jsxs("span", {
                                                            className: "small",
                                                            children: [
                                                                " \xb7 ",
                                                                t('status.retired')
                                                            ]
                                                        }) : null
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(TypeBadge, {
                                                        type: o.typeKey
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: t("layer.".concat(typeLayer(o.typeKey)))
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: (_o_attributes_owner = o.attributes.owner) !== null && _o_attributes_owner !== void 0 ? _o_attributes_owner : /*#__PURE__*/ _jsx("span", {
                                                        className: "muted",
                                                        children: "—"
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: lifecycle && o.attributes.lifecycle ? optionLabel(lifecycle, o.attributes.lifecycle) : /*#__PURE__*/ _jsx("span", {
                                                        className: "muted",
                                                        children: "—"
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    className: "num",
                                                    children: o.version
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtDate(o.updatedAt)
                                                })
                                            ]
                                        }, o.id);
                                    })
                                })
                            ]
                        })
                    }),
                    list.data ? /*#__PURE__*/ _jsx(Pager, {
                        total: list.data.total,
                        offset: offset,
                        limit: LIMIT,
                        onChange: setOffset
                    }) : null
                ]
            }),
            creating ? /*#__PURE__*/ _jsx(ObjectFormDialog, {
                mode: "create",
                onClose: ()=>setCreating(false),
                onDone: (r)=>{
                    setCreating(false);
                    if (r.routed && r.changeSetId) router.push("/governance/change-sets/".concat(r.changeSetId));
                    else if (r.id) router.push("/repository/".concat(r.id));
                    else list.reload();
                }
            }) : null
        ]
    });
}
