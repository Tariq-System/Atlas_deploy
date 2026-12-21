// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, Pager, Tabs, useErrorToast } from '@/components/ui';
import { ChangeLog } from '@/components/ChangeLog';
import { Person, SourceBadge, StateBadge } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';
const LIMIT = 25;
const STATES = [
    'draft',
    'in_review',
    'review_1',
    'review_2',
    'impact_assessment',
    'approved',
    'applied',
    'rejected',
    'withdrawn'
];
function ChangeSetsList() {
    const { t, fmtDateTime } = useI18n();
    const { can } = useMe();
    const router = useRouter();
    const onError = useErrorToast();
    const [status, setStatus] = useState('');
    const [source, setSource] = useState('');
    const [mine, setMine] = useState(false);
    const [offset, setOffset] = useState(0);
    const [creating, setCreating] = useState(false);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const params = new URLSearchParams({
        limit: String(LIMIT),
        offset: String(offset)
    });
    if (status) params.set('status', status);
    if (source) params.set('source', source);
    if (mine) params.set('mine', 'true');
    const list = useFetch("/governance/change-sets?".concat(params));
    async function create(e) {
        e.preventDefault();
        try {
            const r = await api('/governance/change-sets', {
                method: 'POST',
                body: {
                    title,
                    description
                }
            });
            router.push("/governance/change-sets/".concat(r.id));
        } catch (err) {
            onError(err);
        }
    }
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                help: "g10",
                eyebrow: t('nav.sec.governance'),
                title: t('cs.title'),
                lede: t('cs.lede'),
                actions: can('changeset.create') ? /*#__PURE__*/ _jsxs(Button, {
                    variant: "primary",
                    onClick: ()=>setCreating(true),
                    children: [
                        /*#__PURE__*/ _jsx(Icon, {
                            name: "plus"
                        }),
                        " ",
                        t('cs.new')
                    ]
                }) : null
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "filter-bar",
                children: [
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('cs.status'),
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
                                    STATES.map((s)=>/*#__PURE__*/ _jsx("option", {
                                            value: s,
                                            children: t("state.".concat(s))
                                        }, s))
                                ]
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('cs.source'),
                        children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: source,
                                onChange: (e)=>{
                                    setSource(e.target.value);
                                    setOffset(0);
                                },
                                children: [
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "",
                                        children: t('common.all')
                                    }),
                                    [
                                        'user',
                                        'import',
                                        'ai',
                                        'questionnaire'
                                    ].map((s)=>/*#__PURE__*/ _jsx("option", {
                                            value: s,
                                            children: t("source.".concat(s))
                                        }, s))
                                ]
                            })
                    }),
                    /*#__PURE__*/ _jsxs("label", {
                        className: "check",
                        children: [
                            /*#__PURE__*/ _jsx("input", {
                                type: "checkbox",
                                checked: mine,
                                onChange: (e)=>{
                                    setMine(e.target.checked);
                                    setOffset(0);
                                }
                            }),
                            t('cs.onlyMine')
                        ]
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
                    list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
                    list.data && list.data.rows.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('cs.empty')
                    }) : null,
                    list.data && list.data.rows.length > 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('cs.title')
                                }),
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: "#"
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('cs.name')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('cs.status')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('cs.source')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('cs.author')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                className: "num",
                                                children: t('cs.items')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('common.date')
                                            })
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsx("tbody", {
                                    children: list.data.rows.map((c)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsx("td", {
                                                    className: "mono",
                                                    children: c.number
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Link, {
                                                        href: "/governance/change-sets/".concat(c.id),
                                                        children: c.title
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(StateBadge, {
                                                        state: c.status
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(SourceBadge, {
                                                        source: c.source
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Person, {
                                                        name: c.authorName
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    className: "num",
                                                    children: c.itemCount
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtDateTime(c.createdAt)
                                                })
                                            ]
                                        }, c.id))
                                })
                            ]
                        })
                    }) : null,
                    list.data ? /*#__PURE__*/ _jsx(Pager, {
                        total: list.data.total,
                        offset: offset,
                        limit: LIMIT,
                        onChange: setOffset
                    }) : null
                ]
            }),
            creating ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('cs.new'),
                onClose: ()=>setCreating(false),
                actions: /*#__PURE__*/ _jsx("button", {
                    type: "submit",
                    form: "cs-form",
                    className: "bunyan-btn",
                    "data-variant": "primary",
                    disabled: !title.trim() || description.trim().length < 10,
                    children: t('common.create')
                }),
                children: /*#__PURE__*/ _jsxs("form", {
                    id: "cs-form",
                    className: "stack",
                    onSubmit: create,
                    noValidate: true,
                    children: [
                        /*#__PURE__*/ _jsx("p", {
                            className: "small",
                            children: t('cs.newHelp')
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('cs.name'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    value: title,
                                    maxLength: 200,
                                    onChange: (e)=>setTitle(e.target.value)
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('cs.purpose'),
                            hint: t('cs.purposeHint'),
                            children: (id)=>/*#__PURE__*/ _jsx("textarea", {
                                    id: id,
                                    className: "field",
                                    value: description,
                                    onChange: (e)=>setDescription(e.target.value)
                                })
                        })
                    ]
                })
            }) : null
        ]
    });
}

/** Two views: the change sets (proposals that are reviewed and applied) and the change log (every action that changed the system). */
export default function ChangeSetsPage() {
    const { t } = useI18n();
    const [tab, setTab] = useState('sets');
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(Tabs, {
                label: t('cs.title'),
                value: tab,
                onChange: setTab,
                tabs: [
                    { key: 'sets', label: t('cs.title') },
                    { key: 'log', label: t('cl.title') }
                ]
            }),
            tab === 'sets' ? /*#__PURE__*/ _jsx(ChangeSetsList, {}) : /*#__PURE__*/ _jsx(ChangeLog, {})
        ]
    });
}
