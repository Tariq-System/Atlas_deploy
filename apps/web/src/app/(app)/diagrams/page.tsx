// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { TOP_VIEWPOINT_KEYS } from '@bunyan/metamodel';
import { Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast } from '@/components/ui';
import { Person } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';
export default function DiagramsPage() {
    const { t, loc, fmtDateTime } = useI18n();
    const { can } = useMe();
    const router = useRouter();
    const onError = useErrorToast();
    const list = useFetch('/diagrams');
    const viewpoints = useFetch('/metamodel/viewpoints');
    const [creating, setCreating] = useState(false);
    const [name, setName] = useState('');
    const [viewpoint, setViewpoint] = useState('');
    // diagrams with the same or a similar name, found while the name is typed
    const [nameMatches, setNameMatches] = useState([]);
    useEffect(()=>{
        const n = name.trim();
        if (!creating || !n) {
            setNameMatches([]);
            return;
        }
        let live = true;
        const timer = setTimeout(async ()=>{
            try {
                const r = await api("/diagrams/check-name?name=".concat(encodeURIComponent(n)));
                if (live) setNameMatches(r.matches);
            } catch  {}
        }, 300);
        return ()=>{
            live = false;
            clearTimeout(timer);
        };
    }, [
        name,
        creating
    ]);
    // the viewpoint catalogue links here with a viewpoint already chosen
    useEffect(()=>{
        const vp = new URLSearchParams(window.location.search).get('viewpoint');
        if (vp && can('diagram.write')) {
            setViewpoint(vp);
            setCreating(true);
        }
    }, []);
    const sameName = nameMatches.find((m)=>m.match === 'exact');
    async function create(e) {
        e.preventDefault();
        try {
            const r = await api('/diagrams', {
                method: 'POST',
                body: {
                    name,
                    viewpointKey: viewpoint || undefined
                }
            });
            router.push("/diagrams/".concat(r.id));
        } catch (err) {
            onError(err);
        }
    }
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                help: "g8",
                eyebrow: t('nav.sec.architecture'),
                title: t('diag.title'),
                lede: t('diag.lede'),
                actions: can('diagram.write') ? /*#__PURE__*/ _jsxs(Button, {
                    variant: "primary",
                    onClick: ()=>setCreating(true),
                    children: [
                        /*#__PURE__*/ _jsx(Icon, {
                            name: "plus"
                        }),
                        " ",
                        t('diag.new')
                    ]
                }) : null
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface table-scroll",
                children: [
                    list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
                    list.data && list.data.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('diag.empty')
                    }) : null,
                    list.data && list.data.length > 0 ? /*#__PURE__*/ _jsxs("table", {
                        className: "data-table",
                        children: [
                            /*#__PURE__*/ _jsx("caption", {
                                className: "sr-only",
                                children: t('diag.title')
                            }),
                            /*#__PURE__*/ _jsx("thead", {
                                children: /*#__PURE__*/ _jsxs("tr", {
                                    children: [
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('diag.name')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('mm.viewpoint')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            className: "num",
                                            children: t('diag.nodes')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            className: "num",
                                            children: t('diag.edges')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            className: "num",
                                            children: t('repo.version')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('repo.updated')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('repo.changedBy')
                                        })
                                    ]
                                })
                            }),
                            /*#__PURE__*/ _jsx("tbody", {
                                children: list.data.map((d)=>{
                                    var _viewpoints_data;
                                    const vp = (_viewpoints_data = viewpoints.data) === null || _viewpoints_data === void 0 ? void 0 : _viewpoints_data.find((v)=>v.key === d.viewpointKey);
                                    return /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsxs("td", {
                                                children: [
                                                    /*#__PURE__*/ _jsx(Link, {
                                                        href: "/diagrams/".concat(d.id),
                                                        children: d.name
                                                    }),
                                                    d.description ? /*#__PURE__*/ _jsx("div", {
                                                        className: "small",
                                                        children: d.description
                                                    }) : null
                                                ]
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: vp ? loc(vp.nameEn, vp.nameAr) : /*#__PURE__*/ _jsx("span", {
                                                    className: "muted",
                                                    children: "—"
                                                })
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                className: "num",
                                                children: d.nodeCount
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                className: "num",
                                                children: d.edgeCount
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                className: "num",
                                                children: d.version
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: fmtDateTime(d.updatedAt)
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: /*#__PURE__*/ _jsx(Person, {
                                                    name: d.updatedByName
                                                })
                                            })
                                        ]
                                    }, d.id);
                                })
                            })
                        ]
                    }) : null
                ]
            }),
            creating ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('diag.new'),
                onClose: ()=>setCreating(false),
                actions: /*#__PURE__*/ _jsx("button", {
                    type: "submit",
                    form: "diagram-form",
                    className: "bunyan-btn",
                    "data-variant": "primary",
                    disabled: !name.trim() || !!sameName,
                    children: t('common.create')
                }),
                children: /*#__PURE__*/ _jsxs("form", {
                    id: "diagram-form",
                    className: "stack",
                    onSubmit: create,
                    noValidate: true,
                    children: [
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('diag.name'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    value: name,
                                    onChange: (e)=>setName(e.target.value),
                                    maxLength: 200
                                })
                        }),
                        nameMatches.length ? /*#__PURE__*/ _jsxs("div", {
                            className: "banner",
                            "data-tone": sameName ? 'danger' : 'warning',
                            role: "status",
                            children: [
                                /*#__PURE__*/ _jsx("p", {
                                    children: /*#__PURE__*/ _jsx("strong", {
                                        children: sameName ? t('diag.dup.exact') : t('diag.dup.similar')
                                    })
                                }),
                                /*#__PURE__*/ _jsx("ul", {
                                    className: "plain-list",
                                    children: nameMatches.map((m)=>/*#__PURE__*/ _jsx("li", {
                                            children: /*#__PURE__*/ _jsx(Link, {
                                                href: "/diagrams/".concat(m.id),
                                                target: "_blank",
                                                children: m.name
                                            })
                                        }, m.id))
                                })
                            ]
                        }) : null,
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('mm.viewpoint'),
                            hint: t('diag.viewpointHint'),
                            children: (id)=>{
                                var _viewpoints_data;
                                return /*#__PURE__*/ _jsxs("select", {
                                    id: id,
                                    className: "field",
                                    value: viewpoint,
                                    onChange: (e)=>setViewpoint(e.target.value),
                                    children: [
                                        /*#__PURE__*/ _jsx("option", {
                                            value: "",
                                            children: "—"
                                        }),
                                        // only the 12 most used viewpoints are offered, in the order of TOP_VIEWPOINT_KEYS
                                        TOP_VIEWPOINT_KEYS.map((k)=>((_viewpoints_data = viewpoints.data) !== null && _viewpoints_data !== void 0 ? _viewpoints_data : []).find((v)=>v.key === k)).filter(Boolean).map((v)=>/*#__PURE__*/ _jsx("option", {
                                                value: v.key,
                                                children: loc(v.nameEn, v.nameAr)
                                            }, v.key))
                                    ]
                                });
                            }
                        })
                    ]
                })
            }) : null
        ]
    });
}
