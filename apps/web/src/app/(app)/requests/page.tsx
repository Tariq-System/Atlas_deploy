// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, Tabs } from '@/components/ui';
import { Person } from '@/components/common';
import { RequestStatus } from '@/components/RequestBits';
import { useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';
export default function RequestsPage() {
    const { t, loc, fmtNumber, fmtDate } = useI18n();
    const { can } = useMe();
    const tabs = [
        {
            key: 'mine',
            label: t('req.tab.mine')
        },
        ...can('dept.advise') || can('dept.manage') ? [
            {
                key: 'consults',
                label: t('req.tab.consults')
            }
        ] : [],
        {
            key: 'all',
            label: t('req.tab.all')
        }
    ];
    const [scope, setScope] = useState(tabs[0].key);
    const list = useFetch("/requests?scope=".concat(scope));
    const router = useRouter();
    const depts = useFetch('/departments');
    const [picking, setPicking] = useState(false);
    const [pick, setPick] = useState('');
    // the departments for which this user may file a request (manager, or authorised by an administrator)
    const eligible = ((depts.data && depts.data.rows) || []).filter((x)=>x.canRequest);
    function startNew() {
        if (eligible.length === 1) router.push("/departments/".concat(eligible[0].id, "?new=1"));
        else {
            setPick(eligible[0] ? eligible[0].id : '');
            setPicking(true);
        }
    }
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                help: "g12",
                eyebrow: t('nav.sec.departments'),
                title: t('req.title'),
                lede: t('req.lede'),
                actions: /*#__PURE__*/ _jsxs(Button, {
                    variant: "primary",
                    onClick: startNew,
                    disabled: !eligible.length,
                    title: eligible.length ? undefined : t('req.newNotAllowed'),
                    children: [
                        /*#__PURE__*/ _jsx(Icon, {
                            name: "plus"
                        }),
                        " ",
                        t('dept.newRequest')
                    ]
                })
            }),
            picking ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('dept.newRequest'),
                onClose: ()=>setPicking(false),
                actions: /*#__PURE__*/ _jsx(Button, {
                    variant: "primary",
                    disabled: !pick,
                    onClick: ()=>router.push("/departments/".concat(pick, "?new=1")),
                    children: t('req.continue')
                }),
                children: /*#__PURE__*/ _jsx(Field, {
                    label: t('req.department'),
                    children: (id)=>/*#__PURE__*/ _jsx("select", {
                            id: id,
                            className: "field",
                            value: pick,
                            onChange: (e)=>setPick(e.target.value),
                            children: eligible.map((x)=>/*#__PURE__*/ _jsx("option", {
                                    value: x.id,
                                    children: loc(x.nameEn, x.nameAr)
                                }, x.id))
                        })
                })
            }) : null,
            depts.data && !eligible.length ? /*#__PURE__*/ _jsx("p", {
                className: "small muted",
                children: t('req.newNotAllowed')
            }) : null,
            /*#__PURE__*/ _jsx(Tabs, {
                label: t('req.title'),
                value: scope,
                onChange: setScope,
                tabs: tabs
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
                        children: scope === 'consults' ? t('req.consultsEmpty') : t('req.empty')
                    }) : null,
                    list.data && list.data.rows.length > 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('req.title')
                                }),
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.name')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.department')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.requester')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.amount')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.status')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.date')
                                            })
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsx("tbody", {
                                    children: list.data.rows.map((r)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Link, {
                                                        href: "/requests/".concat(r.id),
                                                        children: r.title
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: loc(r.departmentNameEn, r.departmentNameAr)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Person, {
                                                        name: r.requesterName
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtNumber(r.amount)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(RequestStatus, {
                                                        status: r.status
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtDate(r.createdAt)
                                                })
                                            ]
                                        }, r.id))
                                })
                            ]
                        })
                    }) : null
                ]
            })
        ]
    });
}
