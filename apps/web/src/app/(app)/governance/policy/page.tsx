// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Badge, Button, ErrorBox, Field, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { LayerBadge } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';
const LAYERS = [
    'motivation',
    'strategy',
    'business',
    'application',
    'technology',
    'physical',
    'implementation',
    'other'
];
export default function PolicyPage() {
    const { t, loc, fmtDateTime } = useI18n();
    const { can } = useMe();
    const { toast } = useToast();
    const onError = useErrorToast();
    const policy = useFetch('/governance/policy');
    const [governed, setGoverned] = useState([]);
    const [roles, setRoles] = useState([]);
    const [self, setSelf] = useState(false);
    const [ops, setOps] = useState([]);
    const [workflow, setWorkflow] = useState('standard_change');
    const [busy, setBusy] = useState(false);
    const editable = can('policy.manage');
    useEffect(()=>{
        if (!policy.data) return;
        setGoverned(policy.data.governedTypes);
        setRoles(policy.data.approverRoles);
        setSelf(policy.data.allowSelfApproval);
        setOps(policy.data.governedOps ?? []);
        setWorkflow(policy.data.workflowKey);
    }, [
        policy.data
    ]);
    if (policy.loading && !policy.data) return /*#__PURE__*/ _jsx(Loading, {});
    if (policy.error) return /*#__PURE__*/ _jsx(ErrorBox, {
        error: policy.error,
        onRetry: policy.reload
    });
    const p = policy.data;
    if (!p) return null;
    const all = governed.includes('*');
    const toggle = (list, v)=>list.includes(v) ? list.filter((x)=>x !== v) : [
            ...list,
            v
        ];
    async function save(e) {
        e.preventDefault();
        setBusy(true);
        try {
            await api('/governance/policy', {
                method: 'PUT',
                body: {
                    governedTypes: governed,
                    governedOps: ops,
                    approverRoles: roles,
                    allowSelfApproval: self,
                    workflowKey: workflow
                }
            });
            toast(t('policy.saved'));
            policy.reload();
        } catch (err) {
            onError(err);
        } finally{
            setBusy(false);
        }
    }
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.governance'),
                title: t('policy.title'),
                lede: t('policy.lede')
            }),
            !editable ? /*#__PURE__*/ _jsx("div", {
                className: "banner",
                "data-tone": "info",
                role: "note",
                children: /*#__PURE__*/ _jsx("p", {
                    children: t('policy.readOnly')
                })
            }) : null,
            /*#__PURE__*/ _jsxs("form", {
                onSubmit: save,
                className: "stack",
                noValidate: true,
                children: [
                    /*#__PURE__*/ _jsxs("section", {
                        className: "bunyan-surface",
                        "data-pad": "true",
                        "aria-labelledby": "h-sod",
                        children: [
                            /*#__PURE__*/ _jsx("h2", {
                                id: "h-sod",
                                style: {
                                    fontSize: 17
                                },
                                children: t('policy.sod')
                            }),
                            /*#__PURE__*/ _jsx("p", {
                                className: "small",
                                children: t('policy.sodHelp')
                            }),
                            /*#__PURE__*/ _jsxs("label", {
                                className: "check",
                                children: [
                                    /*#__PURE__*/ _jsx("input", {
                                        type: "checkbox",
                                        checked: !self,
                                        disabled: !editable,
                                        onChange: (e)=>setSelf(!e.target.checked)
                                    }),
                                    t('policy.noSelfApproval')
                                ]
                            }),
                            /*#__PURE__*/ _jsxs("fieldset", {
                                className: "plain",
                                style: {
                                    marginTop: 12
                                },
                                children: [
                                    /*#__PURE__*/ _jsx("legend", {
                                        children: t('policy.approverRoles')
                                    }),
                                    /*#__PURE__*/ _jsx("div", {
                                        className: "row",
                                        children: p.reviewerRoles.map((r)=>/*#__PURE__*/ _jsxs("label", {
                                                className: "check",
                                                children: [
                                                    /*#__PURE__*/ _jsx("input", {
                                                        type: "checkbox",
                                                        checked: roles.includes(r),
                                                        disabled: !editable,
                                                        onChange: ()=>setRoles(toggle(roles, r))
                                                    }),
                                                    t("role.".concat(r))
                                                ]
                                            }, r))
                                    })
                                ]
                            }),
                            /*#__PURE__*/ _jsxs("fieldset", {
                                className: "plain",
                                style: { marginTop: 12 },
                                children: [
                                    /*#__PURE__*/ _jsx("legend", { children: t('policy.ops') }),
                                    /*#__PURE__*/ _jsx("p", { className: "small muted", children: t('policy.opsHelp') }),
                                    /*#__PURE__*/ _jsx("div", {
                                        className: "row",
                                        children: ['create_object', 'update_object', 'delete_object', 'create_relationship', 'delete_relationship'].map((o)=>/*#__PURE__*/ _jsxs("label", {
                                                className: "check",
                                                children: [
                                                    /*#__PURE__*/ _jsx("input", { type: "checkbox", checked: ops.includes(o), disabled: !editable, onChange: ()=>setOps(toggle(ops, o)) }),
                                                    t("policy.op.".concat(o))
                                                ]
                                            }, o))
                                    })
                                ]
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('policy.workflow'),
                                hint: t('policy.workflowHelp'),
                                children: (id)=>/*#__PURE__*/ _jsx("select", {
                                        id: id,
                                        className: "field",
                                        value: workflow,
                                        disabled: !editable,
                                        onChange: (e)=>setWorkflow(e.target.value),
                                        children: p.workflows.filter((w)=>w.enabled || w.key === workflow).map((w)=>/*#__PURE__*/ _jsx("option", {
                                                value: w.key,
                                                children: loc(w.nameEn, w.nameAr)
                                            }, w.key))
                                    })
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsxs("section", {
                        className: "bunyan-surface",
                        "data-pad": "true",
                        "aria-labelledby": "h-gov",
                        children: [
                            /*#__PURE__*/ _jsx("h2", {
                                id: "h-gov",
                                style: {
                                    fontSize: 17
                                },
                                children: t('policy.governedTypes')
                            }),
                            /*#__PURE__*/ _jsx("p", {
                                className: "small",
                                children: t('policy.governedHelp')
                            }),
                            /*#__PURE__*/ _jsxs("label", {
                                className: "check",
                                children: [
                                    /*#__PURE__*/ _jsx("input", {
                                        type: "checkbox",
                                        checked: all,
                                        disabled: !editable,
                                        onChange: (e)=>setGoverned(e.target.checked ? [
                                                '*'
                                            ] : [])
                                    }),
                                    t('policy.allTypes')
                                ]
                            }),
                            !all ? LAYERS.map((layer)=>{
                                const types = p.objectTypes.filter((x)=>x.layer === layer);
                                if (!types.length) return null;
                                return /*#__PURE__*/ _jsxs("fieldset", {
                                    className: "plain",
                                    style: {
                                        marginTop: 12
                                    },
                                    children: [
                                        /*#__PURE__*/ _jsx("legend", {
                                            children: /*#__PURE__*/ _jsx(LayerBadge, {
                                                layer: layer
                                            })
                                        }),
                                        /*#__PURE__*/ _jsx("div", {
                                            className: "row",
                                            children: types.map((x)=>/*#__PURE__*/ _jsxs("label", {
                                                    className: "check",
                                                    children: [
                                                        /*#__PURE__*/ _jsx("input", {
                                                            type: "checkbox",
                                                            checked: governed.includes(x.key),
                                                            disabled: !editable,
                                                            onChange: ()=>setGoverned(toggle(governed, x.key))
                                                        }),
                                                        loc(x.nameEn, x.nameAr)
                                                    ]
                                                }, x.key))
                                        })
                                    ]
                                }, layer);
                            }) : null,
                            /*#__PURE__*/ _jsxs("p", {
                                className: "small",
                                style: {
                                    marginTop: 12
                                },
                                children: [
                                    /*#__PURE__*/ _jsx(Badge, {
                                        children: all ? t('policy.everything') : t('policy.count', {
                                            n: governed.length
                                        })
                                    }),
                                    p.updatedAt ? /*#__PURE__*/ _jsxs("span", {
                                        children: [
                                            " \xb7 ",
                                            t('policy.updated', {
                                                date: fmtDateTime(p.updatedAt)
                                            })
                                        ]
                                    }) : null
                                ]
                            })
                        ]
                    }),
                    editable ? /*#__PURE__*/ _jsx("div", {
                        className: "row",
                        children: /*#__PURE__*/ _jsx(Button, {
                            variant: "primary",
                            type: "submit",
                            disabled: busy || !roles.length,
                            children: t('common.save')
                        })
                    }) : null
                ]
            })
        ]
    });
}
