// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Badge, ErrorBox, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { WorkflowsHelp } from '@/components/WorkflowsHelp';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';
export default function WorkflowsPage() {
    const { t, loc } = useI18n();
    const { can } = useMe();
    const { toast } = useToast();
    const onError = useErrorToast();
    const list = useFetch('/governance/workflows');
    async function toggle(key, enabled) {
        try {
            await api("/governance/workflows/".concat(key), {
                method: 'PUT',
                body: {
                    enabled
                }
            });
            toast(t('wf.saved'));
            list.reload();
        } catch (e) {
            onError(e);
        }
    }
    var _list_data;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                help: "g12",
                eyebrow: t('nav.sec.governance'),
                title: t('wf.title'),
                lede: t('wf.lede')
            }),
            /*#__PURE__*/ _jsx(WorkflowsHelp, {}),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
            /*#__PURE__*/ _jsx("div", {
                className: "stack",
                children: ((_list_data = list.data) !== null && _list_data !== void 0 ? _list_data : []).map((w)=>/*#__PURE__*/ _jsxs("section", {
                        className: "bunyan-surface",
                        "data-pad": "true",
                        "aria-labelledby": "wf-".concat(w.key),
                        children: [
                            /*#__PURE__*/ _jsxs("div", {
                                className: "row-between",
                                children: [
                                    /*#__PURE__*/ _jsxs("div", {
                                        children: [
                                            /*#__PURE__*/ _jsx("h2", {
                                                id: "wf-".concat(w.key),
                                                style: {
                                                    fontSize: 17
                                                },
                                                children: loc(w.en, w.ar)
                                            }),
                                            /*#__PURE__*/ _jsx("p", {
                                                className: "small",
                                                children: loc(w.descriptionEn, w.descriptionAr)
                                            })
                                        ]
                                    }),
                                    /*#__PURE__*/ _jsxs("div", {
                                        className: "row",
                                        children: [
                                            w.isDefault ? /*#__PURE__*/ _jsx(Badge, {
                                                tone: "success",
                                                children: t('wf.default')
                                            }) : null,
                                            !w.enabled ? /*#__PURE__*/ _jsx(Badge, {
                                                tone: "warning",
                                                children: t('wf.disabled')
                                            }) : null,
                                            can('workflow.manage') && !w.isDefault ? /*#__PURE__*/ _jsx("button", {
                                                type: "button",
                                                className: "bunyan-btn",
                                                "data-size": "sm",
                                                onClick: ()=>toggle(w.key, !w.enabled),
                                                children: w.enabled ? t('wf.disable') : t('wf.enable')
                                            }) : null
                                        ]
                                    })
                                ]
                            }),
                            /*#__PURE__*/ _jsx("div", {
                                className: "flow",
                                role: "list",
                                "aria-label": t('wf.states'),
                                style: {
                                    margin: '12px 0'
                                },
                                children: w.states.map((s)=>/*#__PURE__*/ _jsxs("span", {
                                        role: "listitem",
                                        className: "state",
                                        "data-final": !!s.final,
                                        "data-current": s.key === w.initial,
                                        children: [
                                            loc(s.en, s.ar),
                                            w.usage.find((u)=>u.state === s.key) ? " \xb7 ".concat(w.usage.find((u)=>u.state === s.key).count) : ''
                                        ]
                                    }, s.key))
                            }),
                            /*#__PURE__*/ _jsx("div", {
                                className: "table-scroll",
                                children: /*#__PURE__*/ _jsxs("table", {
                                    className: "data-table",
                                    children: [
                                        /*#__PURE__*/ _jsx("caption", {
                                            className: "sr-only",
                                            children: t('wf.transitions')
                                        }),
                                        /*#__PURE__*/ _jsx("thead", {
                                            children: /*#__PURE__*/ _jsxs("tr", {
                                                children: [
                                                    /*#__PURE__*/ _jsx("th", {
                                                        scope: "col",
                                                        children: t('wf.transition')
                                                    }),
                                                    /*#__PURE__*/ _jsx("th", {
                                                        scope: "col",
                                                        children: t('wf.from')
                                                    }),
                                                    /*#__PURE__*/ _jsx("th", {
                                                        scope: "col",
                                                        children: t('wf.to')
                                                    }),
                                                    /*#__PURE__*/ _jsx("th", {
                                                        scope: "col",
                                                        children: t('wf.roles')
                                                    }),
                                                    /*#__PURE__*/ _jsx("th", {
                                                        scope: "col",
                                                        children: t('wf.rules')
                                                    })
                                                ]
                                            })
                                        }),
                                        /*#__PURE__*/ _jsx("tbody", {
                                            children: w.transitions.map((tr)=>{
                                                var _w_states_find, _w_states_find1;
                                                return /*#__PURE__*/ _jsxs("tr", {
                                                    children: [
                                                        /*#__PURE__*/ _jsx("td", {
                                                            children: loc(tr.en, tr.ar)
                                                        }),
                                                        /*#__PURE__*/ _jsx("td", {
                                                            children: tr.from.map((f)=>{
                                                                var _w_states_find, _w_states_find1;
                                                                return loc((_w_states_find = w.states.find((s)=>s.key === f)) === null || _w_states_find === void 0 ? void 0 : _w_states_find.en, (_w_states_find1 = w.states.find((s)=>s.key === f)) === null || _w_states_find1 === void 0 ? void 0 : _w_states_find1.ar);
                                                            }).join(' / ')
                                                        }),
                                                        /*#__PURE__*/ _jsx("td", {
                                                            children: loc((_w_states_find = w.states.find((s)=>s.key === tr.to)) === null || _w_states_find === void 0 ? void 0 : _w_states_find.en, (_w_states_find1 = w.states.find((s)=>s.key === tr.to)) === null || _w_states_find1 === void 0 ? void 0 : _w_states_find1.ar)
                                                        }),
                                                        /*#__PURE__*/ _jsx("td", {
                                                            children: tr.roles.map((r)=>t("role.".concat(r))).join(', ')
                                                        }),
                                                        /*#__PURE__*/ _jsx("td", {
                                                            children: /*#__PURE__*/ _jsxs("div", {
                                                                className: "pill-list",
                                                                children: [
                                                                    tr.authorOnly ? /*#__PURE__*/ _jsx(Badge, {
                                                                        children: t('wf.authorOnly')
                                                                    }) : null,
                                                                    tr.distinct ? /*#__PURE__*/ _jsx(Badge, {
                                                                        tone: "accent",
                                                                        children: t('wf.distinct')
                                                                    }) : null,
                                                                    tr.needsComment ? /*#__PURE__*/ _jsx(Badge, {
                                                                        children: t('wf.needsComment')
                                                                    }) : null,
                                                                    tr.autoApply ? /*#__PURE__*/ _jsx(Badge, {
                                                                        tone: "success",
                                                                        children: t('wf.autoApply')
                                                                    }) : null
                                                                ]
                                                            })
                                                        })
                                                    ]
                                                }, tr.key);
                                            })
                                        })
                                    ]
                                })
                            })
                        ]
                    }, w.key))
            })
        ]
    });
}
