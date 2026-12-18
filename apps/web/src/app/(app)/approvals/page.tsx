// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useState } from 'react';
import { Button, Dialog, Empty, ErrorBox, Field, Loading, PageHead, Tabs, useErrorToast, useToast } from '@/components/ui';
import { Person, SourceBadge, StateBadge } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';
/** What the reviewer is about to decide on: the purpose and the items of the change, read before the decision can be confirmed. */
function DecisionPreview({ id, reviewed, onReviewed }) {
    const { t } = useI18n();
    const cs = useFetch("/governance/change-sets/".concat(id));
    const items = cs.data?.items ?? [];
    const shown = items.slice(0, 12);
    if (cs.error) return /*#__PURE__*/ _jsx("p", { className: "small", role: "alert", children: t('approvals.previewFailed') });
    if (!cs.data) return /*#__PURE__*/ _jsx(Loading, {});
    return /*#__PURE__*/ _jsxs("div", {
        className: "stack",
        children: [
            /*#__PURE__*/ _jsx("h3", { style: { fontSize: 14 }, children: t('approvals.previewTitle') }),
            cs.data.description ? /*#__PURE__*/ _jsxs("p", { className: "small", children: [ /*#__PURE__*/ _jsx("strong", { children: t('approvals.purpose') }), ": ", cs.data.description ] }) : null,
            items.length ? /*#__PURE__*/ _jsx("ol", {
                className: "small",
                children: shown.map((i)=>/*#__PURE__*/ _jsx("li", { children: i.summary }, i.id))
            }) : /*#__PURE__*/ _jsx("p", { className: "small muted", children: t('approvals.noItems') }),
            items.length > shown.length ? /*#__PURE__*/ _jsx("p", { className: "small muted", children: t('approvals.previewMore', { n: items.length - shown.length }) }) : null,
            /*#__PURE__*/ _jsxs("label", {
                className: "check-row",
                children: [
                    /*#__PURE__*/ _jsx("input", { type: "checkbox", checked: reviewed, onChange: (e)=>onReviewed(e.target.checked) }),
                    " ",
                    t('approvals.reviewedConfirm')
                ]
            })
        ]
    });
}
export default function ApprovalsPage() {
    const { t, loc, fmtDateTime } = useI18n();
    const { toast } = useToast();
    const onError = useErrorToast();
    const inbox = useFetch('/governance/inbox');
    const [tab, setTab] = useState('awaiting');
    const [deciding, setDeciding] = useState(null);
    const [comment, setComment] = useState('');
    const [reviewed, setReviewed] = useState(false);
    const [q, setQ] = useState('');
    const data = inbox.data;
    var _ref;
    const rows = (_ref = tab === 'awaiting' ? data === null || data === void 0 ? void 0 : data.awaitingMe : tab === 'mine' ? data === null || data === void 0 ? void 0 : data.mine : data === null || data === void 0 ? void 0 : data.recent) !== null && _ref !== void 0 ? _ref : [];
    const filtered = rows.filter((c)=>!q || "".concat(c.title, " ").concat(c.number).toLowerCase().includes(q.toLowerCase()));
    async function decide() {
        if (!deciding) return;
        try {
            await api("/governance/change-sets/".concat(deciding.cs.id, "/transition"), {
                method: 'POST',
                body: {
                    transition: deciding.action.key,
                    comment
                }
            });
            toast(t('approvals.done'));
            setDeciding(null);
            setComment('');
            setReviewed(false);
            inbox.reload();
        } catch (e) {
            onError(e);
        }
    }
    var _data_awaitingMe_length, _data_mine_length, _data_recent_length;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                help: "g12",
                eyebrow: t('nav.sec.governance'),
                title: t('approvals.title'),
                lede: t('approvals.lede')
            }),
            /*#__PURE__*/ _jsx(Tabs, {
                label: t('approvals.title'),
                value: tab,
                onChange: setTab,
                tabs: [
                    {
                        key: 'awaiting',
                        label: t('approvals.awaiting', {
                            n: (_data_awaitingMe_length = data === null || data === void 0 ? void 0 : data.awaitingMe.length) !== null && _data_awaitingMe_length !== void 0 ? _data_awaitingMe_length : 0
                        })
                    },
                    {
                        key: 'mine',
                        label: t('approvals.mine', {
                            n: (_data_mine_length = data === null || data === void 0 ? void 0 : data.mine.length) !== null && _data_mine_length !== void 0 ? _data_mine_length : 0
                        })
                    },
                    {
                        key: 'recent',
                        label: t('approvals.recent', {
                            n: (_data_recent_length = data === null || data === void 0 ? void 0 : data.recent.length) !== null && _data_recent_length !== void 0 ? _data_recent_length : 0
                        })
                    }
                ]
            }),
            /*#__PURE__*/ _jsx("div", {
                className: "filter-bar",
                role: "search",
                children: /*#__PURE__*/ _jsx(Field, {
                    label: t('common.search'),
                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                            id: id,
                            className: "field",
                            type: "search",
                            value: q,
                            onChange: (e)=>setQ(e.target.value)
                        })
                })
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: inbox.error,
                onRetry: inbox.reload
            }),
            inbox.loading && !data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
            data && filtered.length === 0 ? /*#__PURE__*/ _jsx("div", {
                className: "bunyan-surface",
                children: /*#__PURE__*/ _jsx(Empty, {
                    children: tab === 'awaiting' ? t('approvals.emptyAwaiting') : t('approvals.empty')
                })
            }) : null,
            /*#__PURE__*/ _jsx("div", {
                className: "stack",
                children: filtered.map((c)=>{
                    var _c_submittedAt, _c_actions;
                    return /*#__PURE__*/ _jsxs("article", {
                        className: "bunyan-surface",
                        "data-pad": "true",
                        "aria-labelledby": "cs-".concat(c.id),
                        children: [
                            /*#__PURE__*/ _jsxs("div", {
                                className: "row-between",
                                children: [
                                    /*#__PURE__*/ _jsxs("h2", {
                                        id: "cs-".concat(c.id),
                                        style: {
                                            fontSize: 16
                                        },
                                        children: [
                                            /*#__PURE__*/ _jsxs("span", {
                                                className: "mono",
                                                children: [
                                                    "#",
                                                    c.number
                                                ]
                                            }),
                                            " ",
                                            /*#__PURE__*/ _jsx(Link, {
                                                href: "/governance/change-sets/".concat(c.id),
                                                children: c.title
                                            })
                                        ]
                                    }),
                                    /*#__PURE__*/ _jsxs("div", {
                                        className: "row",
                                        children: [
                                            /*#__PURE__*/ _jsx(StateBadge, {
                                                state: c.status
                                            }),
                                            /*#__PURE__*/ _jsx(SourceBadge, {
                                                source: c.source
                                            })
                                        ]
                                    })
                                ]
                            }),
                            /*#__PURE__*/ _jsxs("p", {
                                className: "small",
                                children: [
                                    t('approvals.by'),
                                    " ",
                                    /*#__PURE__*/ _jsx(Person, {
                                        name: c.authorName
                                    }),
                                    " \xb7 ",
                                    fmtDateTime((_c_submittedAt = c.submittedAt) !== null && _c_submittedAt !== void 0 ? _c_submittedAt : c.createdAt),
                                    " \xb7 ",
                                    t('approvals.itemsCount', {
                                        n: c.itemCount
                                    })
                                ]
                            }),
                            /*#__PURE__*/ _jsxs("div", {
                                className: "row",
                                children: [
                                    /*#__PURE__*/ _jsx(Link, {
                                        className: "bunyan-btn",
                                        href: "/governance/change-sets/".concat(c.id),
                                        children: t('approvals.open')
                                    }),
                                    ((_c_actions = c.actions) !== null && _c_actions !== void 0 ? _c_actions : []).map((a)=>/*#__PURE__*/ _jsx(Button, {
                                            variant: "primary",
                                            onClick: ()=>{
                                                setReviewed(false);
                                                setDeciding({
                                                    cs: c,
                                                    action: a
                                                });
                                            },
                                            children: loc(a.en, a.ar)
                                        }, a.key))
                                ]
                            })
                        ]
                    }, c.id);
                })
            }),
            deciding ? /*#__PURE__*/ _jsxs(Dialog, {
                title: "".concat(loc(deciding.action.en, deciding.action.ar), " \xb7 #").concat(deciding.cs.number),
                onClose: ()=>setDeciding(null),
                actions: /*#__PURE__*/ _jsx(Button, {
                    variant: "primary",
                    onClick: decide,
                    disabled: !reviewed,
                    children: t('common.confirm')
                }),
                children: [
                    /*#__PURE__*/ _jsx("p", {
                        children: deciding.cs.title
                    }),
                    /*#__PURE__*/ _jsx(DecisionPreview, {
                        id: deciding.cs.id,
                        reviewed: reviewed,
                        onReviewed: setReviewed
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('cs.comment'),
                        hint: t('cs.commentHint'),
                        children: (id)=>/*#__PURE__*/ _jsx("textarea", {
                                id: id,
                                className: "field",
                                value: comment,
                                onChange: (e)=>setComment(e.target.value)
                            })
                    })
                ]
            }) : null
        ]
    });
}
