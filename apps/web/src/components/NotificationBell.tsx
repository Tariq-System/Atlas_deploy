// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';
import { Icon } from './ui';
export function notificationText(t, n) {
    var _n_params_number, _n_params_title, _n_params_actor, _n_params_count;
    const p = {
        number: (_n_params_number = n.params.number) !== null && _n_params_number !== void 0 ? _n_params_number : '',
        title: (_n_params_title = n.params.title) !== null && _n_params_title !== void 0 ? _n_params_title : '',
        actor: (_n_params_actor = n.params.actor) !== null && _n_params_actor !== void 0 ? _n_params_actor : '',
        count: (_n_params_count = n.params.count) !== null && _n_params_count !== void 0 ? _n_params_count : ''
    };
    return {
        title: t("notif.".concat(n.kind, ".title"), p),
        body: t("notif.".concat(n.kind, ".body"), p)
    };
}
export function NotificationBell() {
    const { t, fmtDateTime } = useI18n();
    const router = useRouter();
    const [unread, setUnread] = useState(0);
    const [open, setOpen] = useState(false);
    const [rows, setRows] = useState([]);
    const box = useRef(null);
    const count = useCallback(()=>{
        api('/notifications/unread-count').then((r)=>setUnread(r.unread)).catch(()=>undefined);
    }, []);
    useEffect(()=>{
        count();
        const id = setInterval(count, 30000);
        return ()=>clearInterval(id);
    }, [
        count
    ]);
    useEffect(()=>{
        if (!open) return;
        api('/notifications?limit=8').then((r)=>{
            setRows(r.rows);
            setUnread(r.unread);
        }).catch(()=>undefined);
        const onDoc = (e)=>{
            if (box.current && !box.current.contains(e.target)) setOpen(false);
        };
        const onKey = (e)=>e.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', onDoc);
        document.addEventListener('keydown', onKey);
        return ()=>{
            document.removeEventListener('mousedown', onDoc);
            document.removeEventListener('keydown', onKey);
        };
    }, [
        open
    ]);
    async function openItem(n) {
        await api("/notifications/".concat(n.id, "/read"), {
            method: 'POST'
        }).catch(()=>undefined);
        setOpen(false);
        count();
        if (n.link) router.push(n.link);
    }
    async function readAll() {
        await api('/notifications/read-all', {
            method: 'POST'
        }).catch(()=>undefined);
        setRows((x)=>x.map((r)=>{
                var _r_readAt;
                return {
                    ...r,
                    readAt: (_r_readAt = r.readAt) !== null && _r_readAt !== void 0 ? _r_readAt : new Date().toISOString()
                };
            }));
        setUnread(0);
    }
    return /*#__PURE__*/ _jsxs("div", {
        className: "notif",
        ref: box,
        children: [
            /*#__PURE__*/ _jsxs("button", {
                type: "button",
                className: "icon-btn",
                "aria-label": unread ? t('notif.bellUnread', {
                    n: unread
                }) : t('notif.bell'),
                "aria-expanded": open,
                "aria-haspopup": "true",
                onClick: ()=>setOpen(!open),
                children: [
                    /*#__PURE__*/ _jsx(Icon, {
                        name: "bell"
                    }),
                    unread > 0 ? /*#__PURE__*/ _jsx("span", {
                        className: "notif-badge",
                        "aria-hidden": "true",
                        children: unread > 99 ? '99+' : unread
                    }) : null
                ]
            }),
            open ? /*#__PURE__*/ _jsxs("div", {
                className: "notif-panel",
                role: "dialog",
                "aria-label": t('notif.title'),
                children: [
                    /*#__PURE__*/ _jsxs("div", {
                        className: "notif-head",
                        children: [
                            /*#__PURE__*/ _jsx("strong", {
                                children: t('notif.title')
                            }),
                            /*#__PURE__*/ _jsx("button", {
                                type: "button",
                                className: "link-btn",
                                onClick: readAll,
                                disabled: !unread,
                                children: t('notif.markAll')
                            })
                        ]
                    }),
                    rows.length === 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "empty",
                        children: t('notif.empty')
                    }) : /*#__PURE__*/ _jsx("ul", {
                        className: "notif-list",
                        children: rows.map((n)=>{
                            const text = notificationText(t, n);
                            return /*#__PURE__*/ _jsx("li", {
                                "data-unread": !n.readAt,
                                children: /*#__PURE__*/ _jsxs("button", {
                                    type: "button",
                                    className: "notif-item",
                                    onClick: ()=>openItem(n),
                                    children: [
                                        /*#__PURE__*/ _jsx("span", {
                                            className: "notif-title",
                                            children: text.title
                                        }),
                                        /*#__PURE__*/ _jsx("span", {
                                            className: "notif-body",
                                            children: text.body
                                        }),
                                        /*#__PURE__*/ _jsx("span", {
                                            className: "small",
                                            children: fmtDateTime(n.createdAt)
                                        })
                                    ]
                                })
                            }, n.id);
                        })
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "notif-foot",
                        children: /*#__PURE__*/ _jsx(Link, {
                            href: "/notifications",
                            onClick: ()=>setOpen(false),
                            children: t('notif.viewAll')
                        })
                    })
                ]
            }) : null
        ]
    });
}
