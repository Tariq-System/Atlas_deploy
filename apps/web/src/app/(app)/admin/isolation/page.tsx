// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { Badge, Button, ErrorBox, Loading, Metric, PageHead, useErrorToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';
export default function IsolationPage() {
    const { t, fmtNumber, fmtDateTime } = useI18n();
    const onError = useErrorToast();
    const status = useFetch('/admin/isolation');
    const [check, setCheck] = useState(null);
    const [busy, setBusy] = useState(false);
    async function run() {
        setBusy(true);
        try {
            setCheck(await api('/admin/isolation/check', {
                method: 'POST'
            }));
        } catch (e) {
            onError(e);
        } finally{
            setBusy(false);
        }
    }
    const s = status.data;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.admin'),
                title: t('iso.title'),
                lede: t('iso.lede'),
                actions: /*#__PURE__*/ _jsx(Button, {
                    variant: "primary",
                    onClick: run,
                    disabled: busy,
                    children: t('iso.run')
                })
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: status.error,
                onRetry: status.reload
            }),
            status.loading && !s ? /*#__PURE__*/ _jsx(Loading, {}) : null,
            s ? /*#__PURE__*/ _jsxs(_Fragment, {
                children: [
                    /*#__PURE__*/ _jsxs("div", {
                        className: "grid-3",
                        children: [
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('iso.tables'),
                                value: fmtNumber(s.tables.length),
                                hint: t('iso.tablesHint')
                            }),
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('iso.rls'),
                                value: s.allProtected ? t('iso.enforced') : t('iso.notEnforced'),
                                tone: s.allProtected ? 'success' : 'danger',
                                hint: t('iso.rlsHint')
                            }),
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('iso.role'),
                                value: !s.applicationRole.superuser && !s.applicationRole.bypassRls ? t('iso.restricted') : t('iso.privileged'),
                                tone: !s.applicationRole.superuser && !s.applicationRole.bypassRls ? 'success' : 'danger',
                                hint: t('iso.roleHint')
                            }),
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('iso.audit'),
                                value: !s.auditLog.update && !s.auditLog.delete && !s.auditLog.truncate ? t('iso.appendOnly') : t('iso.modifiable'),
                                tone: !s.auditLog.update && !s.auditLog.delete && !s.auditLog.truncate ? 'success' : 'danger',
                                hint: t('iso.auditHint')
                            })
                        ]
                    }),
                    check ? /*#__PURE__*/ _jsxs("section", {
                        className: "bunyan-surface section",
                        "data-pad": "true",
                        "aria-labelledby": "h-check",
                        children: [
                            /*#__PURE__*/ _jsxs("div", {
                                className: "row-between",
                                children: [
                                    /*#__PURE__*/ _jsx("h2", {
                                        id: "h-check",
                                        style: {
                                            fontSize: 17
                                        },
                                        children: t('iso.checkResult')
                                    }),
                                    /*#__PURE__*/ _jsx(Badge, {
                                        tone: check.ok ? 'success' : 'danger',
                                        children: check.ok ? t('iso.allPassed') : t('iso.failed')
                                    })
                                ]
                            }),
                            /*#__PURE__*/ _jsx("ul", {
                                className: "stack",
                                style: {
                                    paddingInlineStart: 20
                                },
                                children: check.checks.map((c)=>/*#__PURE__*/ _jsxs("li", {
                                        className: "check-item",
                                        "data-ok": c.ok,
                                        children: [
                                            /*#__PURE__*/ _jsx("strong", {
                                                children: t("iso.check.".concat(c.name))
                                            }),
                                            " — ",
                                            c.ok ? t('backup.ok') : t('backup.fail'),
                                            c.detail ? /*#__PURE__*/ _jsxs("span", {
                                                className: "small",
                                                children: [
                                                    " \xb7 ",
                                                    c.detail
                                                ]
                                            }) : null
                                        ]
                                    }, c.name))
                            }),
                            /*#__PURE__*/ _jsx("p", {
                                className: "small",
                                children: fmtDateTime(check.ranAt)
                            })
                        ]
                    }) : null,
                    /*#__PURE__*/ _jsxs("section", {
                        className: "section",
                        "aria-labelledby": "h-tables",
                        children: [
                            /*#__PURE__*/ _jsx("h2", {
                                id: "h-tables",
                                children: t('iso.tableList')
                            }),
                            /*#__PURE__*/ _jsx("div", {
                                className: "bunyan-surface table-scroll",
                                children: /*#__PURE__*/ _jsxs("table", {
                                    className: "data-table",
                                    children: [
                                        /*#__PURE__*/ _jsx("caption", {
                                            className: "sr-only",
                                            children: t('iso.tableList')
                                        }),
                                        /*#__PURE__*/ _jsx("thead", {
                                            children: /*#__PURE__*/ _jsxs("tr", {
                                                children: [
                                                    /*#__PURE__*/ _jsx("th", {
                                                        scope: "col",
                                                        children: t('iso.table')
                                                    }),
                                                    /*#__PURE__*/ _jsx("th", {
                                                        scope: "col",
                                                        children: t('iso.rlsEnabled')
                                                    }),
                                                    /*#__PURE__*/ _jsx("th", {
                                                        scope: "col",
                                                        className: "num",
                                                        children: t('iso.policies')
                                                    })
                                                ]
                                            })
                                        }),
                                        /*#__PURE__*/ _jsx("tbody", {
                                            children: s.tables.map((row)=>/*#__PURE__*/ _jsxs("tr", {
                                                    children: [
                                                        /*#__PURE__*/ _jsx("td", {
                                                            className: "mono",
                                                            children: row.table
                                                        }),
                                                        /*#__PURE__*/ _jsx("td", {
                                                            children: /*#__PURE__*/ _jsx(Badge, {
                                                                tone: row.rls ? 'success' : 'danger',
                                                                children: row.rls ? t('common.yes') : t('common.no')
                                                            })
                                                        }),
                                                        /*#__PURE__*/ _jsx("td", {
                                                            className: "num",
                                                            children: row.policies
                                                        })
                                                    ]
                                                }, row.table))
                                        })
                                    ]
                                })
                            })
                        ]
                    })
                ]
            }) : null
        ]
    });
}
