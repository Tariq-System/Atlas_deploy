// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useState } from 'react';
import { Empty, ErrorBox, Loading, PageHead, Tabs } from '@/components/ui';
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
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.departments'),
                title: t('req.title'),
                lede: t('req.lede')
            }),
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
                className: "atlas-surface",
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
