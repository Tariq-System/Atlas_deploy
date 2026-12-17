// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, Pager, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';
const LIMIT = 50;
function download(filename, content) {
    let type = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : 'application/json';
    const url = URL.createObjectURL(new Blob([
        content
    ], {
        type
    }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}
export default function AuditPage() {
    const { t, fmtDateTime, fmtNumber } = useI18n();
    const { toast } = useToast();
    const onError = useErrorToast();
    const [filters, setFilters] = useState({
        from: '',
        to: '',
        actor: '',
        action: '',
        result: '',
        q: ''
    });
    const [applied, setApplied] = useState(filters);
    const [offset, setOffset] = useState(0);
    const [detail, setDetail] = useState(null);
    const [verifying, setVerifying] = useState(false);
    const [verification, setVerification] = useState(null);
    const [retiring, setRetiring] = useState(null);
    const [retireReason, setRetireReason] = useState('');
    const params = new URLSearchParams({
        limit: String(LIMIT),
        offset: String(offset)
    });
    for (const [k, v] of Object.entries(applied))if (v) params.set(k, v);
    const log = useFetch("/admin/audit?".concat(params));
    const actions = useFetch('/admin/audit/actions');
    const initial = useFetch('/admin/audit/verify');
    const state = verification !== null && verification !== void 0 ? verification : initial.data;
    async function verify() {
        setVerifying(true);
        try {
            setVerification(await api('/admin/audit/verify'));
        } catch (e) {
            onError(e);
        } finally{
            setVerifying(false);
        }
    }
    async function checkpoint() {
        try {
            const r = await api('/admin/audit/checkpoints', {
                method: 'POST'
            });
            var _r_seq;
            toast(t('audit.checkpointCreated', {
                n: (_r_seq = r === null || r === void 0 ? void 0 : r.seq) !== null && _r_seq !== void 0 ? _r_seq : ''
            }));
            setVerification(await api('/admin/audit/verify'));
        } catch (e) {
            onError(e);
        }
    }
    async function retire() {
        try {
            await api("/admin/audit/checkpoints/".concat(retiring.id, "/retire"), {
                method: 'POST',
                body: { reason: retireReason }
            });
            toast(t('audit.retired'));
            setRetiring(null);
            setRetireReason('');
            setVerification(await api('/admin/audit/verify'));
        } catch (e) {
            onError(e);
        }
    }
    async function downloadCheckpoints() {
        try {
            const data = await api('/admin/audit/checkpoints');
            download('bunyan-audit-checkpoints.json', JSON.stringify(data, null, 2));
        } catch (e) {
            onError(e);
        }
    }
    async function downloadKey() {
        try {
            const data = await api('/admin/audit/checkpoints');
            download('bunyan-audit-public-key.pem', data.publicKeyPem, 'application/x-pem-file');
        } catch (e) {
            onError(e);
        }
    }
    const csvParams = new URLSearchParams();
    for (const [k, v] of Object.entries(applied))if (v) csvParams.set(k, v);
    var _state_firstBadSeq, _state_reason, _detail_actor_name, _detail_entity_type, _detail_entity_id, _detail_ip;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.admin'),
                title: t('audit.title'),
                lede: t('audit.lede')
            }),
            /*#__PURE__*/ _jsxs("section", {
                className: "bunyan-surface section",
                "data-pad": "true",
                "aria-labelledby": "h-chain",
                children: [
                    /*#__PURE__*/ _jsxs("div", {
                        className: "row-between",
                        children: [
                            /*#__PURE__*/ _jsx("h2", {
                                id: "h-chain",
                                style: {
                                    fontSize: 17
                                },
                                children: t('audit.chainStatus')
                            }),
                            state ? /*#__PURE__*/ _jsx(Badge, {
                                tone: state.ok ? 'success' : 'danger',
                                children: state.ok ? t('audit.chainOk') : t('audit.chainBroken')
                            }) : null
                        ]
                    }),
                    state ? /*#__PURE__*/ _jsxs(_Fragment, {
                        children: [
                            /*#__PURE__*/ _jsx("p", {
                                children: state.ok ? t('audit.verifiedUntil', {
                                    seq: fmtNumber(state.headSeq),
                                    time: fmtDateTime(state.verifiedAt),
                                    n: fmtNumber(state.entries)
                                }) : t(state.firstBadCheckpointId ? 'audit.brokenAtCheckpoint' : 'audit.brokenAt', {
                                    seq: (_state_firstBadSeq = state.firstBadSeq) !== null && _state_firstBadSeq !== void 0 ? _state_firstBadSeq : '—',
                                    reason: t("audit.reason.".concat((_state_reason = state.reason) !== null && _state_reason !== void 0 ? _state_reason : 'checkpoint_mismatch'))
                                })
                            }),
                            /*#__PURE__*/ _jsx("p", {
                                className: "small",
                                children: state.lastCheckpoint ? t('audit.lastCheckpoint', {
                                    seq: fmtNumber(state.lastCheckpoint.seq),
                                    time: fmtDateTime(state.lastCheckpoint.signedAt)
                                }) : t('audit.noCheckpoint')
                            })
                        ]
                    }) : /*#__PURE__*/ _jsx(Loading, {}),
                    /*#__PURE__*/ _jsx("p", {
                        className: "small",
                        children: t('audit.checkpointHelp')
                    }),
                    state && state.checkpoints && state.checkpoints.length ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", { scope: "col", children: t('audit.entry') }),
                                            /*#__PURE__*/ _jsx("th", { scope: "col", children: t('audit.cpSigned') }),
                                            /*#__PURE__*/ _jsx("th", { scope: "col", children: t('audit.cpStatus') }),
                                            /*#__PURE__*/ _jsx("th", { scope: "col", children: /*#__PURE__*/ _jsx("span", { className: "sr-only", children: t('common.actions') }) })
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsx("tbody", {
                                    children: state.checkpoints.map((c)=>/*#__PURE__*/ _jsxs("tr", {
                                            id: "cp-".concat(c.id),
                                            children: [
                                                /*#__PURE__*/ _jsx("td", { children: fmtNumber(c.seq) }),
                                                /*#__PURE__*/ _jsx("td", { children: fmtDateTime(c.signedAt) }),
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        /*#__PURE__*/ _jsx(Badge, {
                                                            tone: c.status === 'ok' ? 'success' : c.status === 'retired' ? 'neutral' : 'danger',
                                                            children: t("audit.cp.".concat(c.status))
                                                        }),
                                                        c.retiredReason ? /*#__PURE__*/ _jsxs("span", { className: "small", children: [' ', c.retiredReason] }) : null
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: c.status === 'bad_signature' && state.chainOk ? /*#__PURE__*/ _jsx(Button, {
                                                        onClick: ()=>setRetiring(c),
                                                        children: t('audit.retire')
                                                    }) : null
                                                })
                                            ]
                                        }, c.id))
                                })
                            ]
                        })
                    }) : null,
                    retiring ? /*#__PURE__*/ _jsx(Dialog, {
                        title: t('audit.retireTitle', { n: fmtNumber(retiring.seq) }),
                        onClose: ()=>setRetiring(null),
                        children: /*#__PURE__*/ _jsxs("div", {
                            className: "stack",
                            children: [
                                /*#__PURE__*/ _jsx("p", { className: "small", children: t('audit.retireHelp') }),
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('audit.retireReason'),
                                    children: (id)=>/*#__PURE__*/ _jsx("textarea", {
                                            id: id,
                                            className: "field",
                                            rows: 3,
                                            value: retireReason,
                                            onChange: (e)=>setRetireReason(e.target.value)
                                        })
                                }),
                                /*#__PURE__*/ _jsx(Button, {
                                    variant: "primary",
                                    onClick: retire,
                                    disabled: retireReason.trim().length < 10,
                                    children: t('audit.retire')
                                })
                            ]
                        })
                    }) : null,
                    /*#__PURE__*/ _jsxs("div", {
                        className: "row",
                        children: [
                            /*#__PURE__*/ _jsx(Button, {
                                variant: "primary",
                                onClick: verify,
                                disabled: verifying,
                                children: t('audit.verifyNow')
                            }),
                            /*#__PURE__*/ _jsx(Button, {
                                onClick: checkpoint,
                                children: t('audit.takeCheckpoint')
                            }),
                            /*#__PURE__*/ _jsxs(Button, {
                                onClick: downloadCheckpoints,
                                children: [
                                    /*#__PURE__*/ _jsx(Icon, {
                                        name: "download"
                                    }),
                                    " ",
                                    t('audit.downloadCheckpoints')
                                ]
                            }),
                            /*#__PURE__*/ _jsxs(Button, {
                                onClick: downloadKey,
                                children: [
                                    /*#__PURE__*/ _jsx(Icon, {
                                        name: "key"
                                    }),
                                    " ",
                                    t('audit.publicKey')
                                ]
                            })
                        ]
                    })
                ]
            }),
            /*#__PURE__*/ _jsxs("details", {
                className: "section",
                open: true,
                children: [
                    /*#__PURE__*/ _jsx("summary", {
                        style: {
                            cursor: 'pointer',
                            fontWeight: 600,
                            marginBottom: 12
                        },
                        children: t('audit.filters')
                    }),
                    /*#__PURE__*/ _jsxs("form", {
                        className: "filter-bar",
                        onSubmit: (e)=>{
                            e.preventDefault();
                            setApplied(filters);
                            setOffset(0);
                        },
                        children: [
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('audit.from'),
                                children: (id)=>/*#__PURE__*/ _jsx("input", {
                                        id: id,
                                        className: "field",
                                        type: "date",
                                        value: filters.from,
                                        onChange: (e)=>setFilters({
                                                ...filters,
                                                from: e.target.value
                                            })
                                    })
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('audit.to'),
                                children: (id)=>/*#__PURE__*/ _jsx("input", {
                                        id: id,
                                        className: "field",
                                        type: "date",
                                        value: filters.to,
                                        onChange: (e)=>setFilters({
                                                ...filters,
                                                to: e.target.value
                                            })
                                    })
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('audit.actor'),
                                children: (id)=>/*#__PURE__*/ _jsx("input", {
                                        id: id,
                                        className: "field",
                                        value: filters.actor,
                                        onChange: (e)=>setFilters({
                                                ...filters,
                                                actor: e.target.value
                                            })
                                    })
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('audit.action'),
                                children: (id)=>{
                                    var _actions_data;
                                    return /*#__PURE__*/ _jsxs("select", {
                                        id: id,
                                        className: "field",
                                        value: filters.action,
                                        onChange: (e)=>setFilters({
                                                ...filters,
                                                action: e.target.value
                                            }),
                                        children: [
                                            /*#__PURE__*/ _jsx("option", {
                                                value: "",
                                                children: t('common.all')
                                            }),
                                            ((_actions_data = actions.data) !== null && _actions_data !== void 0 ? _actions_data : []).map((a)=>/*#__PURE__*/ _jsx("option", {
                                                    value: a,
                                                    children: a
                                                }, a))
                                        ]
                                    });
                                }
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('audit.result'),
                                children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                        id: id,
                                        className: "field",
                                        value: filters.result,
                                        onChange: (e)=>setFilters({
                                                ...filters,
                                                result: e.target.value
                                            }),
                                        children: [
                                            /*#__PURE__*/ _jsx("option", {
                                                value: "",
                                                children: t('common.all')
                                            }),
                                            [
                                                'success',
                                                'failure',
                                                'denied'
                                            ].map((r)=>/*#__PURE__*/ _jsx("option", {
                                                    value: r,
                                                    children: t("audit.result.".concat(r))
                                                }, r))
                                        ]
                                    })
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('common.search'),
                                hint: t('audit.searchHint'),
                                children: (id)=>/*#__PURE__*/ _jsx("input", {
                                        id: id,
                                        className: "field",
                                        type: "search",
                                        value: filters.q,
                                        onChange: (e)=>setFilters({
                                                ...filters,
                                                q: e.target.value
                                            })
                                    })
                            }),
                            /*#__PURE__*/ _jsxs("div", {
                                className: "row",
                                children: [
                                    /*#__PURE__*/ _jsx(Button, {
                                        variant: "primary",
                                        type: "submit",
                                        children: t('audit.apply')
                                    }),
                                    /*#__PURE__*/ _jsx(Button, {
                                        onClick: ()=>{
                                            const empty = {
                                                from: '',
                                                to: '',
                                                actor: '',
                                                action: '',
                                                result: '',
                                                q: ''
                                            };
                                            setFilters(empty);
                                            setApplied(empty);
                                            setOffset(0);
                                        },
                                        children: t('audit.clear')
                                    }),
                                    /*#__PURE__*/ _jsxs("a", {
                                        className: "bunyan-btn",
                                        href: "/api/proxy/admin/audit/export?".concat(csvParams),
                                        download: true,
                                        children: [
                                            /*#__PURE__*/ _jsx(Icon, {
                                                name: "download"
                                            }),
                                            " CSV"
                                        ]
                                    })
                                ]
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "small",
                        children: t('audit.csvHelp')
                    })
                ]
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: log.error,
                onRetry: log.reload
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface",
                children: [
                    log.loading && !log.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
                    log.data && log.data.rows.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('common.noResults')
                    }) : null,
                    log.data && log.data.rows.length > 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table audit-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('audit.title')
                                }),
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                className: "num",
                                                children: "#"
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('audit.time')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('audit.actor')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('audit.action')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('audit.entity')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('audit.result')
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
                                    children: log.data.rows.map((r)=>{
                                        var _r_actor_name, _r_entity_type;
                                        return /*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsx("td", {
                                                    className: "num mono",
                                                    children: r.seq
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtDateTime(r.ts)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: (_r_actor_name = r.actor_name) !== null && _r_actor_name !== void 0 ? _r_actor_name : '—'
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    className: "mono",
                                                    children: r.action
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: (_r_entity_type = r.entity_type) !== null && _r_entity_type !== void 0 ? _r_entity_type : '—'
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Badge, {
                                                        tone: r.result === 'success' ? 'success' : r.result === 'denied' ? 'warning' : 'danger',
                                                        children: t("audit.result.".concat(r.result))
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx("button", {
                                                        type: "button",
                                                        className: "link-btn",
                                                        onClick: ()=>setDetail(r),
                                                        children: t('audit.details')
                                                    })
                                                })
                                            ]
                                        }, r.seq);
                                    })
                                })
                            ]
                        })
                    }) : null,
                    log.data ? /*#__PURE__*/ _jsx(Pager, {
                        total: log.data.total,
                        offset: offset,
                        limit: LIMIT,
                        onChange: setOffset
                    }) : null
                ]
            }),
            detail ? /*#__PURE__*/ _jsxs(Dialog, {
                title: "".concat(t('audit.entry'), " #").concat(detail.seq),
                wide: true,
                onClose: ()=>setDetail(null),
                children: [
                    /*#__PURE__*/ _jsxs("dl", {
                        className: "kv",
                        children: [
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('audit.time')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                children: fmtDateTime(detail.ts)
                            }),
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('audit.actor')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                children: (_detail_actor_name = detail.actor_name) !== null && _detail_actor_name !== void 0 ? _detail_actor_name : '—'
                            }),
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('audit.action')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                className: "mono",
                                children: detail.action
                            }),
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('audit.entity')
                            }),
                            /*#__PURE__*/ _jsxs("dd", {
                                className: "mono",
                                children: [
                                    (_detail_entity_type = detail.entity_type) !== null && _detail_entity_type !== void 0 ? _detail_entity_type : '—',
                                    " ",
                                    (_detail_entity_id = detail.entity_id) !== null && _detail_entity_id !== void 0 ? _detail_entity_id : ''
                                ]
                            }),
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('audit.address')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                className: "mono",
                                children: (_detail_ip = detail.ip) !== null && _detail_ip !== void 0 ? _detail_ip : '—'
                            }),
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('audit.prevHash')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                className: "mono",
                                children: detail.prev_hash
                            }),
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('audit.hash')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                className: "mono",
                                children: detail.hash
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsx("h3", {
                        style: {
                            margin: '12px 0 6px'
                        },
                        children: t('audit.details')
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "code-box",
                        children: JSON.stringify(detail.details, null, 2)
                    })
                ]
            }) : null
        ]
    });
}
