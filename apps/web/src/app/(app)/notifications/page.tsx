// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button, Empty, ErrorBox, Loading, PageHead, Pager } from '@/components/ui';
import { notificationText } from '@/components/NotificationBell';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';
const LIMIT = 25;
export default function NotificationsPage() {
    var _list_data, _list_data1;
    const { t, fmtDateTime } = useI18n();
    const [unreadOnly, setUnreadOnly] = useState(false);
    const [offset, setOffset] = useState(0);
    const list = useFetch("/notifications?limit=".concat(LIMIT, "&offset=").concat(offset).concat(unreadOnly ? '&unread=true' : ''));
    async function readAll() {
        await api('/notifications/read-all', {
            method: 'POST'
        });
        list.reload();
    }
    async function read(id) {
        await api("/notifications/".concat(id, "/read"), {
            method: 'POST'
        });
        list.reload();
    }
    var _list_data_rows;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.governance'),
                title: t('notif.title'),
                lede: t('notif.lede'),
                actions: /*#__PURE__*/ _jsx(Button, {
                    onClick: readAll,
                    disabled: !((_list_data = list.data) === null || _list_data === void 0 ? void 0 : _list_data.unread),
                    children: t('notif.markAll')
                })
            }),
            /*#__PURE__*/ _jsxs("label", {
                className: "check",
                style: {
                    marginBottom: 12
                },
                children: [
                    /*#__PURE__*/ _jsx("input", {
                        type: "checkbox",
                        checked: unreadOnly,
                        onChange: (e)=>{
                            setUnreadOnly(e.target.checked);
                            setOffset(0);
                        }
                    }),
                    t('notif.unreadOnly')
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
                        children: t('notif.empty')
                    }) : null,
                    /*#__PURE__*/ _jsx("ul", {
                        className: "rel-list",
                        children: ((_list_data_rows = (_list_data1 = list.data) === null || _list_data1 === void 0 ? void 0 : _list_data1.rows) !== null && _list_data_rows !== void 0 ? _list_data_rows : []).map((n)=>{
                            const text = notificationText(t, n);
                            return /*#__PURE__*/ _jsxs("li", {
                                style: {
                                    background: n.readAt ? undefined : 'var(--accent-bg)'
                                },
                                children: [
                                    /*#__PURE__*/ _jsxs("div", {
                                        style: {
                                            flex: 1,
                                            minWidth: 220
                                        },
                                        children: [
                                            /*#__PURE__*/ _jsx("strong", {
                                                children: text.title
                                            }),
                                            /*#__PURE__*/ _jsx("div", {
                                                className: "small",
                                                children: text.body
                                            }),
                                            /*#__PURE__*/ _jsx("div", {
                                                className: "small",
                                                children: fmtDateTime(n.createdAt)
                                            })
                                        ]
                                    }),
                                    !n.readAt ? /*#__PURE__*/ _jsx(Badge, {
                                        tone: "accent",
                                        children: t('notif.new')
                                    }) : null,
                                    n.link ? /*#__PURE__*/ _jsx(Link, {
                                        className: "bunyan-btn",
                                        href: n.link,
                                        onClick: ()=>!n.readAt && read(n.id),
                                        children: t('approvals.open')
                                    }) : null,
                                    !n.readAt ? /*#__PURE__*/ _jsx(Button, {
                                        size: "sm",
                                        variant: "ghost",
                                        onClick: ()=>read(n.id),
                                        children: t('notif.markRead')
                                    }) : null
                                ]
                            }, n.id);
                        })
                    }),
                    list.data ? /*#__PURE__*/ _jsx(Pager, {
                        total: list.data.total,
                        offset: offset,
                        limit: LIMIT,
                        onChange: setOffset
                    }) : null
                ]
            })
        ]
    });
}
