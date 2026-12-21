// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { Badge, Button, Empty, ErrorBox, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { Person } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';
function size(n) {
    if (n > 1000000) return "".concat((n / 1000000).toFixed(1), " MB");
    return "".concat(Math.max(1, Math.round(n / 1000)), " KB");
}
export default function BackupsPage() {
    const { t, fmtDateTime, fmtNumber } = useI18n();
    const { toast } = useToast();
    const onError = useErrorToast();
    const list = useFetch('/admin/backups');
    const [busy, setBusy] = useState(null);
    const [report, setReport] = useState(null);
    async function create() {
        setBusy('create');
        try {
            await api('/admin/backups', {
                method: 'POST'
            });
            toast(t('backup.created'));
            list.reload();
        } catch (e) {
            onError(e);
        } finally{
            setBusy(null);
        }
    }
    async function test(id) {
        setBusy(id);
        try {
            const r = await api("/admin/backups/".concat(id, "/restore-test"), {
                method: 'POST'
            });
            setReport({
                id,
                ...r
            });
            toast(r.ok ? t('backup.testPassed') : t('backup.testFailed'), r.ok ? 'success' : 'danger');
            list.reload();
        } catch (e) {
            onError(e);
        } finally{
            setBusy(null);
        }
    }
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.admin'),
                title: t('backup.title'),
                lede: t('backup.lede'),
                actions: /*#__PURE__*/ _jsxs(Button, {
                    variant: "primary",
                    onClick: create,
                    disabled: busy === 'create',
                    children: [
                        /*#__PURE__*/ _jsx(Icon, {
                            name: "database"
                        }),
                        " ",
                        t('backup.create')
                    ]
                })
            }),
            /*#__PURE__*/ _jsx("div", {
                className: "banner",
                "data-tone": "info",
                role: "note",
                children: /*#__PURE__*/ _jsx("p", {
                    children: t('backup.keyNotice')
                })
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
            list.data && list.data.length === 0 ? /*#__PURE__*/ _jsx("div", {
                className: "bunyan-surface",
                children: /*#__PURE__*/ _jsx(Empty, {
                    children: t('backup.empty')
                })
            }) : null,
            list.data && list.data.length > 0 ? /*#__PURE__*/ _jsx("div", {
                className: "bunyan-surface table-scroll",
                children: /*#__PURE__*/ _jsxs("table", {
                    className: "data-table",
                    children: [
                        /*#__PURE__*/ _jsx("caption", {
                            className: "sr-only",
                            children: t('backup.title')
                        }),
                        /*#__PURE__*/ _jsx("thead", {
                            children: /*#__PURE__*/ _jsxs("tr", {
                                children: [
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('backup.file')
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
                                        className: "num",
                                        children: t('backup.size')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('backup.restoreTest')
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
                            children: list.data.map((b)=>/*#__PURE__*/ _jsxs("tr", {
                                    children: [
                                        /*#__PURE__*/ _jsxs("td", {
                                            children: [
                                                /*#__PURE__*/ _jsx("div", {
                                                    className: "mono",
                                                    children: b.filename
                                                }),
                                                /*#__PURE__*/ _jsxs("div", {
                                                    className: "small mono",
                                                    title: b.sha256,
                                                    children: [
                                                        "SHA-256 ",
                                                        b.sha256.slice(0, 16),
                                                        "…"
                                                    ]
                                                })
                                            ]
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: fmtDateTime(b.createdAt)
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: b.createdByName ? /*#__PURE__*/ _jsx(Person, {
                                                name: b.createdByName
                                            }) : /*#__PURE__*/ _jsxs(_Fragment, {
                                                children: [
                                                    t('source.system'),
                                                    " ",
                                                    /*#__PURE__*/ _jsx(Badge, { children: t('backup.auto') })
                                                ]
                                            })
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            className: "num",
                                            children: size(b.sizeBytes)
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: b.restoreTest ? /*#__PURE__*/ _jsxs(_Fragment, {
                                                children: [
                                                    /*#__PURE__*/ _jsx(Badge, {
                                                        tone: b.restoreTest.ok ? 'success' : 'danger',
                                                        children: b.restoreTest.ok ? t('backup.testPassed') : t('backup.testFailed')
                                                    }),
                                                    /*#__PURE__*/ _jsx("div", {
                                                        className: "small",
                                                        children: fmtDateTime(b.restoreTestedAt)
                                                    })
                                                ]
                                            }) : /*#__PURE__*/ _jsx(Badge, {
                                                tone: "warning",
                                                children: t('backup.notTested')
                                            })
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: /*#__PURE__*/ _jsxs("div", {
                                                className: "row",
                                                children: [
                                                    /*#__PURE__*/ _jsx(Button, {
                                                        size: "sm",
                                                        onClick: ()=>test(b.id),
                                                        disabled: busy === b.id,
                                                        children: busy === b.id ? t('common.loading') : t('backup.runTest')
                                                    }),
                                                    /*#__PURE__*/ _jsxs("a", {
                                                        className: "bunyan-btn",
                                                        "data-size": "sm",
                                                        href: "/api/proxy/admin/backups/".concat(b.id, "/download"),
                                                        download: true,
                                                        children: [
                                                            /*#__PURE__*/ _jsx(Icon, {
                                                                name: "download"
                                                            }),
                                                            " ",
                                                            t('common.download')
                                                        ]
                                                    })
                                                ]
                                            })
                                        })
                                    ]
                                }, b.id))
                        })
                    ]
                })
            }) : null,
            report ? /*#__PURE__*/ _jsxs("section", {
                className: "bunyan-surface section",
                "data-pad": "true",
                "aria-labelledby": "h-report",
                style: {
                    marginTop: 16
                },
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-report",
                        style: {
                            fontSize: 17
                        },
                        children: t('backup.report')
                    }),
                    /*#__PURE__*/ _jsx("ol", {
                        className: "stack",
                        style: {
                            paddingInlineStart: 20
                        },
                        children: report.steps.map((s)=>/*#__PURE__*/ _jsxs("li", {
                                className: "check-item",
                                "data-ok": s.ok,
                                children: [
                                    /*#__PURE__*/ _jsx("strong", {
                                        children: t("backup.step.".concat(s.name))
                                    }),
                                    " — ",
                                    s.ok ? t('backup.ok') : t('backup.fail'),
                                    s.detail ? /*#__PURE__*/ _jsxs("span", {
                                        className: "small",
                                        children: [
                                            " \xb7 ",
                                            s.detail
                                        ]
                                    }) : null
                                ]
                            }, s.name))
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "small",
                        children: t('backup.reportSummary', {
                            rows: fmtNumber(report.restoredRows),
                            ms: fmtNumber(report.durationMs)
                        })
                    })
                ]
            }) : null
        ]
    });
}
