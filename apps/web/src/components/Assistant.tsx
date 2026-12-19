// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ApiError, api } from '@/lib/api';
import { errorMessage, useI18n } from '@/i18n';
import { Icon } from './ui';
const SUGGESTIONS = [
    'assist.s1',
    'assist.s2',
    'assist.s3'
];
/** Help chat for the platform. Each question is answered on its own, in at most 80 words (enforced by the server). */ export function Assistant() {
    const { t } = useI18n();
    const pathname = usePathname();
    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState([]);
    const [question, setQuestion] = useState('');
    const [busy, setBusy] = useState(false);
    const end = useRef(null);
    const input = useRef(null);
    useEffect(()=>{
        var _end_current;
        (_end_current = end.current) === null || _end_current === void 0 ? void 0 : _end_current.scrollIntoView({
            block: 'end'
        });
    }, [
        messages,
        busy
    ]);
    useEffect(()=>{
        var _input_current;
        if (open) (_input_current = input.current) === null || _input_current === void 0 ? void 0 : _input_current.focus();
    }, [
        open
    ]);
    async function ask(text) {
        const q = text.trim();
        if (!q || busy) return;
        setMessages((m)=>[
                ...m,
                {
                    from: 'user',
                    text: q
                }
            ]);
        setQuestion('');
        setBusy(true);
        try {
            const r = await api('/assistant/ask', {
                method: 'POST',
                body: {
                    question: q,
                    page: pathname,
                    history: messages.filter((m)=>m.from !== 'error').slice(-6)
                }
            });
            setMessages((m)=>[
                    ...m,
                    {
                        from: 'assistant',
                        text: r.answer
                    }
                ]);
        } catch (e) {
            const err = e instanceof ApiError ? e : null;
            setMessages((m)=>[
                    ...m,
                    {
                        from: 'error',
                        text: errorMessage(t, err === null || err === void 0 ? void 0 : err.code, err === null || err === void 0 ? void 0 : err.params)
                    }
                ]);
        } finally{
            setBusy(false);
        }
    }
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            open ? /*#__PURE__*/ _jsxs("section", {
                className: "assistant-panel",
                role: "dialog",
                "aria-label": t('assist.title'),
                onKeyDown: (e)=>e.key === 'Escape' && setOpen(false),
                children: [
                    /*#__PURE__*/ _jsxs("header", {
                        className: "assistant-head",
                        children: [
                            /*#__PURE__*/ _jsx("strong", {
                                children: t('assist.title')
                            }),
                            /*#__PURE__*/ _jsx("button", {
                                type: "button",
                                className: "bunyan-btn",
                                "data-variant": "ghost",
                                "data-size": "sm",
                                onClick: ()=>setOpen(false),
                                "aria-label": t('common.close'),
                                children: /*#__PURE__*/ _jsx(Icon, {
                                    name: "close"
                                })
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsxs("div", {
                        className: "assistant-body",
                        "aria-live": "polite",
                        children: [
                            messages.length === 0 ? /*#__PURE__*/ _jsxs("div", {
                                className: "assistant-empty",
                                children: [
                                    /*#__PURE__*/ _jsx("p", {
                                        children: t('assist.empty')
                                    }),
                                    /*#__PURE__*/ _jsx("div", {
                                        className: "assistant-chips",
                                        children: SUGGESTIONS.map((k)=>/*#__PURE__*/ _jsx("button", {
                                                type: "button",
                                                className: "bunyan-btn",
                                                "data-size": "sm",
                                                onClick: ()=>ask(t(k)),
                                                children: t(k)
                                            }, k))
                                    })
                                ]
                            }) : null,
                            messages.map((m, i)=>/*#__PURE__*/ _jsx("p", {
                                    className: "assistant-msg",
                                    "data-from": m.from,
                                    children: m.text
                                }, i)),
                            busy ? /*#__PURE__*/ _jsx("p", {
                                className: "assistant-msg",
                                "data-from": "assistant",
                                children: t('assist.thinking')
                            }) : null,
                            /*#__PURE__*/ _jsx("div", {
                                ref: end
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsxs("form", {
                        className: "assistant-form",
                        onSubmit: (e)=>{
                            e.preventDefault();
                            ask(question);
                        },
                        children: [
                            /*#__PURE__*/ _jsx("textarea", {
                                ref: input,
                                id: "assistant-question",
                                className: "field",
                                rows: 3,
                                maxLength: 600,
                                value: question,
                                placeholder: t('assist.placeholder'),
                                "aria-label": t('assist.placeholder'),
                                onChange: (e)=>setQuestion(e.target.value),
                                onKeyDown: (e)=>{
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        ask(question);
                                    }
                                }
                            }),
                            /*#__PURE__*/ _jsx("button", {
                                type: "submit",
                                className: "bunyan-btn",
                                "data-variant": "primary",
                                disabled: busy || !question.trim(),
                                children: t('assist.send')
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "assistant-note",
                        children: t('assist.limit')
                    })
                ]
            }) : null,
            /*#__PURE__*/ _jsx("button", {
                type: "button",
                className: "assistant-fab",
                onClick: ()=>setOpen((o)=>!o),
                "aria-expanded": open,
                "aria-label": t('assist.open'),
                title: t('assist.open'),
                children: /*#__PURE__*/ _jsx(Icon, {
                    name: "help"
                })
            })
        ]
    });
}
