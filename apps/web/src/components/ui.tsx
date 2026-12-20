// @ts-nocheck
'use client';
import { createPortal } from 'react-dom';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { errorMessage, useI18n } from '@/i18n';
/* ------------------------------------------------------------------ icons */ const ICONS = {
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3-12-2 5-5 2 2-5 5-2Z',
    building: 'M4 20V6l8-3 8 3v14M9 20v-4h6v4M8 9h.01M12 9h.01M16 9h.01M8 13h.01M12 13h.01M16 13h.01',
    inbox: 'M4 13l2-8h12l2 8M4 13v6h16v-6M4 13h5l1 2h4l1-2h5',
    wallet: 'M4 7h15a1 1 0 0 1 1 1v11H5a1 1 0 0 1-1-1V7Zm0 0V6a2 2 0 0 1 2-2h11M16 14h.01',
    route: 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm12-10a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM8 17h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6',
    home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10',
    layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5',
    diagram: 'M4 4h6v5H4zM14 4h6v5h-6zM9 15h6v5H9zM7 9v3h10V9M12 12v3',
    book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h11',
    shield: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Zm-3 9 2.2 2.2L15.5 10',
    check: 'm5 12 4.5 4.5L19 7',
    list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 4a2 2 0 0 0 4 0',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
    users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5a6 6 0 0 1 3 5.5',
    key: 'M14 10a5 5 0 1 1-2.2-4.1M14 10h7v3m-3-3v3M9 10h.01',
    log: 'M6 3h9l4 4v14H6V3Zm9 0v4h4M9 12h7M9 16h7',
    database: 'M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3Zm0 0v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6m-14 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6',
    task: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
    clipboard: 'M9 4h6l1 2h3v15H5V6h3l1-2Zm-1 8h8M8 16h5',
    flow: 'M5 5h5v5H5zM14 14h5v5h-5zM10 7.5h4a2 2 0 0 1 2 2V14',
    globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-9 9h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9Z',
    sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-13v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4',
    moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z',
    menu: 'M4 7h16M4 12h16M4 17h16',
    plus: 'M12 5v14M5 12h14',
    mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-7 8a7 7 0 0 0 14 0M12 18v3M8 21h8',
    stop: 'M7 7h10v10H7z',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 3-4.5-4.5',
    download: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14',
    trash: 'M5 7h14M10 7V4h4v3m-7 0 1 13h8l1-13M10 11v6m4-6v6',
    edit: 'm4 20 4-1L19 8l-3-3L5 16l-1 4Zm10-13 3 3',
    lock: 'M6 11h12v9H6v-9Zm3 0V8a3 3 0 0 1 6 0v3',
    logout: 'M10 4H5v16h5M15 8l4 4-4 4m4-4H9',
    history: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4M12 8v4l3 2',
    layout: 'M4 4h16v6H4zM4 14h7v6H4zM15 14h5v6h-5z',
    save: 'M5 4h11l3 3v13H5V4Zm3 0v5h7V4M8 20v-6h8v6',
    close: 'm6 6 12 12M18 6 6 18',
    alert: 'M12 4 3 20h18L12 4Zm0 6v5m0 3h.01',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',
    eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
    copy: 'M9 9h10v11H9V9Zm-4 6V4h10',
    chevron: 'm6 9 6 6 6-6',
    panel: 'M4 5h16v14H4zM9 5v14',
    help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4.5v.01M9.6 9.4a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2.9-1.2 1.9'
};
export function Icon(param) {
    let { name } = param;
    var _ICONS_name;
    return /*#__PURE__*/ _jsx("svg", {
        className: "bunyan-icon",
        viewBox: "0 0 24 24",
        "aria-hidden": "true",
        focusable: "false",
        children: /*#__PURE__*/ _jsx("path", {
            d: (_ICONS_name = ICONS[name]) !== null && _ICONS_name !== void 0 ? _ICONS_name : ICONS.list
        })
    });
}
export function Logo(param) {
    let { size = 40, tone = 'dark' } = param;
    const light = tone === 'light';
    return /*#__PURE__*/ _jsx("svg", {
        viewBox: "128 118 924 935",
        width: size,
        height: size,
        "aria-hidden": "true",
        focusable: "false",
        children: light ? [
            /*#__PURE__*/ _jsx("polygon", { fill: "#1E4A9A", points: "363,265 590,133 818,265 708,328 590,265 475,328" }, "p0"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#2F6EC4", points: "363,268 475,328 475,605 363,545" }, "p1"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#B8872F", points: "525,418 590,452 818,322 818,445 590,580 525,545" }, "p2"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#2F6EC4", points: "708,570 818,510 818,610 708,665" }, "p3"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#B8872F", points: "363,605 590,735 818,600 818,730 590,855 363,735" }, "p4"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#2F6EC4", points: "363,785 590,905 818,785 818,915 590,1035 363,915" }, "p5"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#1E4A9A", points: "200,362 312,425 312,878 200,815" }, "p6"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#1E4A9A", points: "868,425 980,362 980,815 868,878" }, "p7"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#B8872F", points: "200,362 312,298 312,425" }, "p8"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#B8872F", points: "868,425 868,298 980,362" }, "p9")
        ] : [
            /*#__PURE__*/ _jsx("polygon", { fill: "#3B82F6", points: "363,265 590,133 818,265 708,328 590,265 475,328" }, "p0"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#6FA5F8", points: "363,268 475,328 475,605 363,545" }, "p1"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#D4AA54", points: "525,418 590,452 818,322 818,445 590,580 525,545" }, "p2"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#6FA5F8", points: "708,570 818,510 818,610 708,665" }, "p3"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#D4AA54", points: "363,605 590,735 818,600 818,730 590,855 363,735" }, "p4"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#6FA5F8", points: "363,785 590,905 818,785 818,915 590,1035 363,915" }, "p5"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#3B82F6", points: "200,362 312,425 312,878 200,815" }, "p6"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#3B82F6", points: "868,425 980,362 980,815 868,878" }, "p7"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#D4AA54", points: "200,362 312,298 312,425" }, "p8"),
            /*#__PURE__*/ _jsx("polygon", { fill: "#D4AA54", points: "868,425 868,298 980,362" }, "p9")
        ]
    });
}
/* ------------------------------------------------------------- basic parts */ export function Badge(param) {
    let { tone, layer, children, title } = param;
    return /*#__PURE__*/ _jsx("span", {
        className: "bunyan-badge",
        "data-tone": tone,
        "data-layer": layer,
        title: title,
        children: children
    });
}
export function Button(param) {
    let { variant, size, children, ...rest } = param;
    return /*#__PURE__*/ _jsx("button", {
        type: "button",
        className: "bunyan-btn",
        "data-variant": variant,
        "data-size": size,
        ...rest,
        children: children
    });
}
export function Metric(param) {
    let { label, value, hint, tone, href, onClick } = param;
    const inner = /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx("p", {
                className: "bunyan-metric-label",
                children: label
            }),
            /*#__PURE__*/ _jsx("p", {
                className: "bunyan-metric-value",
                children: value
            }),
            hint ? /*#__PURE__*/ _jsx("p", {
                className: "bunyan-metric-hint",
                children: hint
            }) : null
        ]
    });
    return /*#__PURE__*/ _jsx("div", {
        className: "bunyan-metric",
        "data-tone": tone,
        children: href ? /*#__PURE__*/ _jsx("a", {
            href: href,
            children: inner
        }) : onClick ? /*#__PURE__*/ _jsx("button", {
            type: "button",
            className: "bunyan-metric-btn",
            onClick: onClick,
            children: inner
        }) : inner
    });
}
export function PageHead(param) {
    let { eyebrow, title, lede, actions, help } = param;
    const { t } = useI18n();
    useEffect(()=>{
        // each page has its own title (screen readers announce it on navigation)
        document.title = "".concat(title, " \xb7 ").concat(t('app.name'));
    }, [
        title,
        t
    ]);
    return /*#__PURE__*/ _jsxs("div", {
        className: "page-head",
        children: [
            /*#__PURE__*/ _jsxs("div", {
                children: [
                    eyebrow ? /*#__PURE__*/ _jsx("p", {
                        className: "eyebrow",
                        children: eyebrow
                    }) : null,
                    /*#__PURE__*/ _jsx("h1", {
                        id: "page-title",
                        tabIndex: -1,
                        children: title
                    }),
                    lede ? /*#__PURE__*/ _jsx("p", {
                        className: "lede",
                        children: lede
                    }) : null,
                    help ? /*#__PURE__*/ _jsx("p", {
                        className: "small",
                        children: /*#__PURE__*/ _jsx("a", {
                            href: "/guide#".concat(help),
                            className: "help-link",
                            children: t('guide.howItWorks')
                        })
                    }) : null
                ]
            }),
            actions ? /*#__PURE__*/ _jsx("div", {
                className: "page-head-actions",
                children: actions
            }) : null
        ]
    });
}
export function Loading() {
    const { t } = useI18n();
    return /*#__PURE__*/ _jsxs("div", {
        className: "loading",
        role: "status",
        "aria-live": "polite",
        children: [
            /*#__PURE__*/ _jsx("span", {
                className: "spinner",
                "aria-hidden": "true"
            }),
            /*#__PURE__*/ _jsx("span", {
                className: "sr-only",
                children: t('common.loading')
            })
        ]
    });
}
export function ErrorBox(param) {
    let { error, onRetry } = param;
    const { t } = useI18n();
    if (!error) return null;
    const e = error;
    return /*#__PURE__*/ _jsxs("div", {
        className: "banner",
        "data-tone": "danger",
        role: "alert",
        children: [
            /*#__PURE__*/ _jsx("p", {
                children: errorMessage(t, e.code, e.params)
            }),
            onRetry ? /*#__PURE__*/ _jsx(Button, {
                size: "sm",
                onClick: onRetry,
                children: t('common.retry')
            }) : null
        ]
    });
}
/** Red note under a text box: the maximum length, with the number of characters already written. */ export function LimitNote(param) {
    let { value, max } = param;
    const { t, fmtNumber } = useI18n();
    return /*#__PURE__*/ _jsxs("span", {
        className: "limit-note",
        role: "note",
        children: [
            t('common.maxChars', {
                n: fmtNumber(max)
            }),
            " (",
            fmtNumber(value.length),
            " / ",
            fmtNumber(max),
            ")"
        ]
    });
}
export function Empty(param) {
    let { children } = param;
    return /*#__PURE__*/ _jsx("div", {
        className: "empty",
        children: children
    });
}
export function Field(param) {
    let { label, children, hint, error, id } = param;
    const auto = useId();
    const fid = id !== null && id !== void 0 ? id : auto;
    return /*#__PURE__*/ _jsxs("div", {
        className: "form-field",
        children: [
            /*#__PURE__*/ _jsx("label", {
                htmlFor: fid,
                children: label
            }),
            children(fid),
            hint ? /*#__PURE__*/ _jsx("span", {
                className: "help",
                children: hint
            }) : null,
            error ? /*#__PURE__*/ _jsx("span", {
                className: "field-error",
                role: "alert",
                children: error
            }) : null
        ]
    });
}
export function Tabs(param) {
    let { tabs, value, onChange, label } = param;
    return /*#__PURE__*/ _jsx("div", {
        className: "tabs",
        role: "tablist",
        "aria-label": label,
        children: tabs.map((tab)=>/*#__PURE__*/ _jsx("button", {
                role: "tab",
                type: "button",
                className: "tab",
                "aria-selected": value === tab.key,
                onClick: ()=>onChange(tab.key),
                children: tab.label
            }, tab.key))
    });
}
export function Pager(param) {
    let { total, offset, limit, onChange } = param;
    const { t, fmtNumber } = useI18n();
    if (total <= limit) return null;
    const from = offset + 1;
    const to = Math.min(offset + limit, total);
    return /*#__PURE__*/ _jsxs("div", {
        className: "pager",
        children: [
            /*#__PURE__*/ _jsx("span", {
                children: t('common.showing', {
                    from: fmtNumber(from),
                    to: fmtNumber(to),
                    total: fmtNumber(total)
                })
            }),
            /*#__PURE__*/ _jsxs("span", {
                className: "row",
                children: [
                    /*#__PURE__*/ _jsx(Button, {
                        size: "sm",
                        disabled: offset === 0,
                        onClick: ()=>onChange(Math.max(0, offset - limit)),
                        children: t('common.previous')
                    }),
                    /*#__PURE__*/ _jsx(Button, {
                        size: "sm",
                        disabled: offset + limit >= total,
                        onClick: ()=>onChange(offset + limit),
                        children: t('common.next')
                    })
                ]
            })
        ]
    });
}
/* ---------------------------------------------------------------- dialogs */ export function Dialog(param) {
    let { title, onClose, children, wide, actions } = param;
    const { t } = useI18n();
    const ref = useRef(null);
    const titleId = useId();
    useEffect(()=>{
        var _ref_current;
        const prev = document.activeElement;
        var _ref_current_querySelector;
        const first = (_ref_current_querySelector = (_ref_current = ref.current) === null || _ref_current === void 0 ? void 0 : _ref_current.querySelector('input,select,textarea,button:not([data-close])')) !== null && _ref_current_querySelector !== void 0 ? _ref_current_querySelector : ref.current;
        first === null || first === void 0 ? void 0 : first.focus();
        const onKey = (e)=>{
            if (e.key === 'Escape') onClose();
            if (e.key === 'Tab' && ref.current) {
                const f = Array.from(ref.current.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'));
                if (!f.length) return;
                const a = f[0];
                const z = f[f.length - 1];
                if (e.shiftKey && document.activeElement === a) {
                    e.preventDefault();
                    z.focus();
                } else if (!e.shiftKey && document.activeElement === z) {
                    e.preventDefault();
                    a.focus();
                }
            }
        };
        document.addEventListener('keydown', onKey);
        return ()=>{
            var _prev_focus;
            document.removeEventListener('keydown', onKey);
            prev === null || prev === void 0 ? void 0 : (_prev_focus = prev.focus) === null || _prev_focus === void 0 ? void 0 : _prev_focus.call(prev);
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return createPortal(/*#__PURE__*/ _jsx("div", {
        className: "dialog-backdrop",
        onMouseDown: (e)=>e.target === e.currentTarget && onClose(),
        children: /*#__PURE__*/ _jsxs("div", {
            className: "dialog",
            role: "dialog",
            "aria-modal": "true",
            "aria-labelledby": titleId,
            "data-wide": wide,
            ref: ref,
            tabIndex: -1,
            children: [
                /*#__PURE__*/ _jsx("h2", {
                    id: titleId,
                    children: title
                }),
                children,
                /*#__PURE__*/ _jsxs("div", {
                    className: "dialog-actions",
                    children: [
                        actions,
                        /*#__PURE__*/ _jsx(Button, {
                            "data-close": "true",
                            onClick: onClose,
                            children: t('common.cancel')
                        })
                    ]
                })
            ]
        })
    }), document.body);
}
const ToastCtx = /*#__PURE__*/ createContext({
    toast: ()=>undefined
});
export const useToast = ()=>useContext(ToastCtx);
export function ToastProvider(param) {
    let { children } = param;
    const [items, setItems] = useState([]);
    const counter = useRef(0);
    const toast = useCallback(function(message) {
        let tone = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 'success';
        const id = ++counter.current;
        setItems((x)=>[
                ...x,
                {
                    id,
                    message,
                    tone
                }
            ]);
        setTimeout(()=>setItems((x)=>x.filter((i)=>i.id !== id)), 4500);
    }, []);
    return /*#__PURE__*/ _jsxs(ToastCtx.Provider, {
        value: {
            toast
        },
        children: [
            children,
            /*#__PURE__*/ _jsx("div", {
                className: "toast-region",
                role: "status",
                "aria-live": "polite",
                children: items.map((i)=>/*#__PURE__*/ _jsx("p", {
                        className: "toast-note",
                        "data-tone": i.tone,
                        children: i.message
                    }, i.id))
            })
        ]
    });
}
/** Show an API error as a toast. */ export function useErrorToast() {
    const { toast } = useToast();
    const { t } = useI18n();
    return useCallback((e)=>{
        const err = e;
        toast(errorMessage(t, err === null || err === void 0 ? void 0 : err.code, err === null || err === void 0 ? void 0 : err.params), 'danger');
    }, [
        toast,
        t
    ]);
}
