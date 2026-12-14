// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { Person } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';
export default function QuestionnairesPage() {
    const { t, loc, fmtDate } = useI18n();
    const { can } = useMe();
    const { types, getType, attrLabel } = useCatalog();
    const router = useRouter();
    const { toast } = useToast();
    const onError = useErrorToast();
    const list = useFetch('/questionnaires');
    const [creating, setCreating] = useState(false);
    const users = useFetch(creating ? '/directory/users' : null);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [typeKey, setTypeKey] = useState('application_component');
    const [keys, setKeys] = useState([]);
    const [assignee, setAssignee] = useState('');
    const [onlyIncomplete, setOnlyIncomplete] = useState(true);
    const type = getType(typeKey);
    useEffect(()=>setKeys([]), [
        typeKey
    ]);
    async function create(e) {
        e.preventDefault();
        try {
            const r = await api('/questionnaires', {
                method: 'POST',
                body: {
                    title,
                    description,
                    targetType: typeKey,
                    attributeKeys: keys,
                    assigneeId: assignee,
                    onlyIncomplete
                }
            });
            toast(t('qn.created'));
            router.push("/questionnaires/".concat(r.id));
        } catch (err) {
            onError(err);
        }
    }
    var _type_attributes;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.governance'),
                title: t('qn.title'),
                lede: t('qn.lede'),
                actions: can('questionnaire.manage') ? /*#__PURE__*/ _jsxs(Button, {
                    variant: "primary",
                    onClick: ()=>setCreating(true),
                    children: [
                        /*#__PURE__*/ _jsx(Icon, {
                            name: "plus"
                        }),
                        " ",
                        t('qn.new')
                    ]
                }) : null
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface",
                children: [
                    list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
                    list.data && list.data.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('qn.empty')
                    }) : null,
                    list.data && list.data.length > 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('qn.title')
                                }),
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('qn.name')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('repo.type')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('qn.progress')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('cs.status')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('qn.createdBy')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('common.date')
                                            })
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsx("tbody", {
                                    children: list.data.map((q)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Link, {
                                                        href: "/questionnaires/".concat(q.id),
                                                        children: q.title
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: getType(q.targetType) ? loc(getType(q.targetType).nameEn, getType(q.targetType).nameAr) : q.targetType
                                                }),
                                                /*#__PURE__*/ _jsxs("td", {
                                                    style: {
                                                        minWidth: 150
                                                    },
                                                    children: [
                                                        /*#__PURE__*/ _jsx("div", {
                                                            className: "progress",
                                                            role: "progressbar",
                                                            "aria-valuemin": 0,
                                                            "aria-valuemax": q.total,
                                                            "aria-valuenow": q.answered,
                                                            "aria-label": t('qn.progress'),
                                                            children: /*#__PURE__*/ _jsx("span", {
                                                                style: {
                                                                    width: "".concat(q.total ? q.answered / q.total * 100 : 0, "%")
                                                                }
                                                            })
                                                        }),
                                                        /*#__PURE__*/ _jsxs("span", {
                                                            className: "small",
                                                            children: [
                                                                q.answered,
                                                                " / ",
                                                                q.total
                                                            ]
                                                        })
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Badge, {
                                                        tone: q.status === 'closed' ? 'success' : 'accent',
                                                        children: t("qn.status.".concat(q.status))
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Person, {
                                                        name: q.createdByName
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtDate(q.createdAt)
                                                })
                                            ]
                                        }, q.id))
                                })
                            ]
                        })
                    }) : null
                ]
            }),
            creating ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('qn.new'),
                wide: true,
                onClose: ()=>setCreating(false),
                actions: /*#__PURE__*/ _jsx("button", {
                    type: "submit",
                    form: "qn-form",
                    className: "bunyan-btn",
                    "data-variant": "primary",
                    disabled: !title.trim() || !keys.length || !assignee,
                    children: t('common.create')
                }),
                children: /*#__PURE__*/ _jsxs("form", {
                    id: "qn-form",
                    className: "stack",
                    onSubmit: create,
                    noValidate: true,
                    children: [
                        /*#__PURE__*/ _jsx("p", {
                            className: "small",
                            children: t('qn.newHelp')
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('qn.name'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    value: title,
                                    maxLength: 200,
                                    onChange: (e)=>setTitle(e.target.value)
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('repo.description'),
                            children: (id)=>/*#__PURE__*/ _jsx("textarea", {
                                    id: id,
                                    className: "field",
                                    value: description,
                                    onChange: (e)=>setDescription(e.target.value)
                                })
                        }),
                        /*#__PURE__*/ _jsxs("div", {
                            className: "form-grid",
                            children: [
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('repo.type'),
                                    children: (id)=>/*#__PURE__*/ _jsx("select", {
                                            id: id,
                                            className: "field",
                                            value: typeKey,
                                            onChange: (e)=>setTypeKey(e.target.value),
                                            children: types.map((x)=>/*#__PURE__*/ _jsx("option", {
                                                    value: x.key,
                                                    children: loc(x.nameEn, x.nameAr)
                                                }, x.key))
                                        })
                                }),
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('qn.assignTo'),
                                    children: (id)=>{
                                        var _users_data;
                                        return /*#__PURE__*/ _jsxs("select", {
                                            id: id,
                                            className: "field",
                                            value: assignee,
                                            onChange: (e)=>setAssignee(e.target.value),
                                            children: [
                                                /*#__PURE__*/ _jsx("option", {
                                                    value: "",
                                                    children: "—"
                                                }),
                                                ((_users_data = users.data) !== null && _users_data !== void 0 ? _users_data : []).filter((u)=>[
                                                        'administrator',
                                                        'architect',
                                                        'contributor',
                                                        'department_manager'
                                                    ].includes(u.role)).map((u)=>/*#__PURE__*/ _jsxs("option", {
                                                        value: u.id,
                                                        children: [
                                                            u.name.split(',')[0],
                                                            " \xb7 ",
                                                            t("role.".concat(u.role))
                                                        ]
                                                    }, u.id))
                                            ]
                                        });
                                    }
                                })
                            ]
                        }),
                        /*#__PURE__*/ _jsxs("fieldset", {
                            className: "plain",
                            children: [
                                /*#__PURE__*/ _jsx("legend", {
                                    children: t('qn.attributesToCheck')
                                }),
                                /*#__PURE__*/ _jsx("div", {
                                    className: "row",
                                    children: ((_type_attributes = type === null || type === void 0 ? void 0 : type.attributes) !== null && _type_attributes !== void 0 ? _type_attributes : []).map((a)=>/*#__PURE__*/ _jsxs("label", {
                                            className: "check",
                                            children: [
                                                /*#__PURE__*/ _jsx("input", {
                                                    type: "checkbox",
                                                    checked: keys.includes(a.key),
                                                    onChange: ()=>setKeys(keys.includes(a.key) ? keys.filter((k)=>k !== a.key) : [
                                                            ...keys,
                                                            a.key
                                                        ])
                                                }),
                                                attrLabel(a)
                                            ]
                                        }, a.key))
                                })
                            ]
                        }),
                        /*#__PURE__*/ _jsxs("label", {
                            className: "check",
                            children: [
                                /*#__PURE__*/ _jsx("input", {
                                    type: "checkbox",
                                    checked: onlyIncomplete,
                                    onChange: (e)=>setOnlyIncomplete(e.target.checked)
                                }),
                                t('qn.onlyIncomplete')
                            ]
                        })
                    ]
                })
            }) : null
        ]
    });
}
