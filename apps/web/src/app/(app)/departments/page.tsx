// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, LimitNote, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { Person } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { MoneyInput } from '@/components/MoneyInput';
import { OrgChart } from '@/components/OrgChart';
import { useI18n } from '@/i18n';
export default function DepartmentsPage() {
    var _editing_nameAr, _editing_nameEn, _editing_scope, _editing_directions, _editing_characteristics;
    const { t, loc, fmtNumber } = useI18n();
    const { can } = useMe();
    const { toast } = useToast();
    const onError = useErrorToast();
    const list = useFetch('/departments');
    const [editing, setEditing] = useState(null);
    const [view, setView] = useState('chart');
    const manage = can('dept.manage');
    const users = useFetch(editing ? '/directory/users' : null);
    // the top level starts open and everything below starts closed; this set holds the departments the user toggled
    const [toggled, setToggled] = useState(new Set());
    const [all, setAll] = useState(null);
    const flip = (id)=>{
        setAll(null);
        setToggled((cur)=>{
            const next = new Set(cur);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };
    // flatten the hierarchy: every department followed by its sub-departments
    const flat = useMemo(()=>{
        var _list_data;
        var _list_data_rows;
        const rows = (_list_data_rows = (_list_data = list.data) === null || _list_data === void 0 ? void 0 : _list_data.rows) !== null && _list_data_rows !== void 0 ? _list_data_rows : [];
        const ids = new Set(rows.map((r)=>r.id));
        const kids = new Map();
        for (const r of rows){
            const key = r.parentId && ids.has(r.parentId) ? r.parentId : null;
            var _kids_get;
            kids.set(key, [
                ...(_kids_get = kids.get(key)) !== null && _kids_get !== void 0 ? _kids_get : [],
                r
            ]);
        }
        const out = [];
        const isOpen = (d, depth)=>all === 'open' ? true : all === 'closed' ? false : depth === 0 ? !toggled.has(d.id) : toggled.has(d.id);
        const walk = (key, depth)=>{
            var _kids_get;
            for (const d of (_kids_get = kids.get(key)) !== null && _kids_get !== void 0 ? _kids_get : []){
                const count = (kids.get(d.id) || []).length;
                const open = count > 0 && isOpen(d, depth);
                out.push({
                    d,
                    depth,
                    count,
                    open
                });
                if (open) walk(d.id, depth + 1);
            }
        };
        walk(null, 0);
        return out;
    }, [
        list.data,
        toggled,
        all
    ]);
    async function save(e) {
        e.preventDefault();
        if (!editing) return;
        var _editing_budget, _editing_scope, _editing_directions, _editing_characteristics;
        const body = {
            nameAr: editing.nameAr,
            nameEn: editing.nameEn,
            parentId: editing.parentId || null,
            managerId: editing.managerId || null,
            advisorId: editing.advisorId || null,
            secondaryAdvisorId: editing.secondaryAdvisorId || null,
            budget: Number((_editing_budget = editing.budget) !== null && _editing_budget !== void 0 ? _editing_budget : 0),
            description: editing.description ?? '',
            scope: (_editing_scope = editing.scope) !== null && _editing_scope !== void 0 ? _editing_scope : '',
            directions: (_editing_directions = editing.directions) !== null && _editing_directions !== void 0 ? _editing_directions : '',
            characteristics: (_editing_characteristics = editing.characteristics) !== null && _editing_characteristics !== void 0 ? _editing_characteristics : ''
        };
        try {
            if (editing.id) await api("/departments/".concat(editing.id), {
                method: 'PUT',
                body
            });
            else await api('/departments', {
                method: 'POST',
                body
            });
            toast(editing.id ? t('dept.saved') : t('dept.created'));
            setEditing(null);
            list.reload();
        } catch (err) {
            onError(err);
        }
    }
    async function remove() {
        if (!(editing === null || editing === void 0 ? void 0 : editing.id) || !window.confirm(t('dept.confirmDelete'))) return;
        try {
            await api("/departments/".concat(editing.id), {
                method: 'DELETE'
            });
            toast(t('dept.deleted'));
            setEditing(null);
            list.reload();
        } catch (err) {
            onError(err);
        }
    }
    /** Open the edit dialog with the full profile of the department. */ async function edit(d) {
        try {
            const full = await api("/departments/".concat(d.id));
            // the box holds the annual budget, not the amount of the year on screen (a year can have its own amount)
            setEditing({
                ...full,
                budget: full.annualBudget ?? full.budget
            });
        } catch (err) {
            onError(err);
        }
    }
    const set = (patch)=>setEditing((cur)=>({
                ...cur,
                ...patch
            }));
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.departments'),
                title: t('dept.title'),
                lede: t('dept.lede'),
                actions: manage ? /*#__PURE__*/ _jsxs(Button, {
                    variant: "primary",
                    onClick: ()=>setEditing({
                            budget: 0
                        }),
                    children: [
                        /*#__PURE__*/ _jsx(Icon, {
                            name: "plus"
                        }),
                        " ",
                        t('dept.new')
                    ]
                }) : null
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "oc-view",
                role: "group",
                "aria-label": t('org.view'),
                children: [
                    /*#__PURE__*/ _jsxs("button", {
                        type: "button",
                        "aria-pressed": view === 'chart',
                        onClick: ()=>setView('chart'),
                        children: [
                            /*#__PURE__*/ _jsx(Icon, {
                                name: "diagram"
                            }),
                            " ",
                            t('org.view.chart')
                        ]
                    }),
                    /*#__PURE__*/ _jsxs("button", {
                        type: "button",
                        "aria-pressed": view === 'list',
                        onClick: ()=>setView('list'),
                        children: [
                            /*#__PURE__*/ _jsx(Icon, {
                                name: "list"
                            }),
                            " ",
                            t('org.view.list')
                        ]
                    })
                ]
            }),
            view === 'chart' ? /*#__PURE__*/ _jsxs(_Fragment, {
                children: [
                    list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
                    list.data && list.data.rows.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('dept.empty')
                    }) : null,
                    list.data && list.data.rows.length > 0 ? /*#__PURE__*/ _jsx(OrgChart, {
                        rows: list.data.rows,
                        manage: manage,
                        onEdit: edit
                    }) : null
                ]
            }) : null,
            view === 'list' ? /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface",
                children: [
                    list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
                    list.data && flat.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('dept.empty')
                    }) : null,
                    flat.length > 0 ? /*#__PURE__*/ _jsxs("div", {
                        className: "tree-actions",
                        children: [
                            /*#__PURE__*/ _jsx(Button, {
                                onClick: ()=>{
                                    setToggled(new Set());
                                    setAll('open');
                                },
                                children: t('dept.expandAll')
                            }),
                            /*#__PURE__*/ _jsx(Button, {
                                onClick: ()=>{
                                    setToggled(new Set());
                                    setAll('closed');
                                },
                                children: t('dept.collapseAll')
                            })
                        ]
                    }) : null,
                    flat.length > 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('dept.title')
                                }),
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('dept.name')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('dept.manager')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('dept.advisor')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('dept.budget')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('dept.remaining')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('dept.profile')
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
                                    children: flat.map((param)=>{
                                        let { d, depth, count, open } = param;
                                        return /*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsxs("td", {
                                                    style: {
                                                        paddingInlineStart: 12 + depth * 24
                                                    },
                                                    children: [
                                                        count > 0 ? /*#__PURE__*/ _jsx("button", {
                                                            type: "button",
                                                            className: "tree-toggle",
                                                            "aria-expanded": open,
                                                            "aria-label": (open ? t('dept.collapse') : t('dept.expand')) + ': ' + loc(d.nameEn, d.nameAr),
                                                            onClick: ()=>flip(d.id),
                                                            children: open ? '\u25BE' : '\u25B8'
                                                        }) : /*#__PURE__*/ _jsx("span", {
                                                            className: "tree-toggle tree-leaf",
                                                            "aria-hidden": true
                                                        }),
                                                        /*#__PURE__*/ _jsx(Link, {
                                                            href: "/departments/".concat(d.id),
                                                            children: loc(d.nameEn, d.nameAr)
                                                        }),
                                                        d.openConsults > 0 ? /*#__PURE__*/ _jsxs(_Fragment, {
                                                            children: [
                                                                ' ',
                                                                /*#__PURE__*/ _jsxs(Badge, {
                                                                    tone: "accent",
                                                                    children: [
                                                                        t('dept.openConsults'),
                                                                        ": ",
                                                                        d.openConsults
                                                                    ]
                                                                })
                                                            ]
                                                        }) : null
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Person, {
                                                        name: d.managerName
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        /*#__PURE__*/ _jsx(Person, {
                                                            name: d.advisorName
                                                        }),
                                                        d.secondaryAdvisorName ? /*#__PURE__*/ _jsxs("div", {
                                                            className: "small muted",
                                                            children: [
                                                                t('dept.secondaryAdvisor'),
                                                                ": ",
                                                                /*#__PURE__*/ _jsx(Person, {
                                                                    name: d.secondaryAdvisorName
                                                                })
                                                            ]
                                                        }) : null
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        fmtNumber(d.hasChildren ? d.rollupBudget : d.budget),
                                                        d.hasChildren ? /*#__PURE__*/ _jsx("div", {
                                                            className: "small muted",
                                                            children: t('dept.rollupNote', {
                                                                n: d.branchUnits
                                                            })
                                                        }) : null
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtNumber(d.hasChildren ? d.rollupRemaining : d.remaining)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: d.hasProfile ? /*#__PURE__*/ _jsx(Badge, {
                                                        tone: "success",
                                                        children: t('dept.profileReady')
                                                    }) : /*#__PURE__*/ _jsx(Badge, {
                                                        children: t('dept.profileMissing')
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: manage ? /*#__PURE__*/ _jsxs(Button, {
                                                        size: "sm",
                                                        onClick: ()=>edit(d),
                                                        children: [
                                                            /*#__PURE__*/ _jsx(Icon, {
                                                                name: "edit"
                                                            }),
                                                            " ",
                                                            t('common.edit')
                                                        ]
                                                    }) : null
                                                })
                                            ]
                                        }, d.id);
                                    })
                                })
                            ]
                        })
                    }) : null
                ]
            }) : null,
            editing ? /*#__PURE__*/ _jsx(Dialog, {
                title: editing.id ? t('dept.edit') : t('dept.new'),
                onClose: ()=>setEditing(null),
                actions: /*#__PURE__*/ _jsxs(_Fragment, {
                    children: [
                        editing.id ? /*#__PURE__*/ _jsxs(Button, {
                            variant: "danger",
                            onClick: remove,
                            children: [
                                /*#__PURE__*/ _jsx(Icon, {
                                    name: "trash"
                                }),
                                " ",
                                t('common.delete')
                            ]
                        }) : null,
                        /*#__PURE__*/ _jsx("button", {
                            type: "submit",
                            form: "dept-form",
                            className: "bunyan-btn",
                            "data-variant": "primary",
                            disabled: !((_editing_nameAr = editing.nameAr) === null || _editing_nameAr === void 0 ? void 0 : _editing_nameAr.trim()) || !((_editing_nameEn = editing.nameEn) === null || _editing_nameEn === void 0 ? void 0 : _editing_nameEn.trim()) || !((_editing_scope = editing.scope) === null || _editing_scope === void 0 ? void 0 : _editing_scope.trim()) || !((_editing_directions = editing.directions) === null || _editing_directions === void 0 ? void 0 : _editing_directions.trim()) || !((_editing_characteristics = editing.characteristics) === null || _editing_characteristics === void 0 ? void 0 : _editing_characteristics.trim()),
                            children: t('common.save')
                        })
                    ]
                }),
                children: /*#__PURE__*/ _jsxs("form", {
                    id: "dept-form",
                    className: "stack",
                    onSubmit: save,
                    noValidate: true,
                    children: [
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('dept.nameAr'),
                            children: (id)=>{
                                var _editing_nameAr;
                                return /*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    dir: "rtl",
                                    value: (_editing_nameAr = editing.nameAr) !== null && _editing_nameAr !== void 0 ? _editing_nameAr : '',
                                    maxLength: 120,
                                    onChange: (e)=>set({
                                            nameAr: e.target.value
                                        })
                                });
                            }
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('dept.nameEn'),
                            children: (id)=>{
                                var _editing_nameEn;
                                return /*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    dir: "ltr",
                                    value: (_editing_nameEn = editing.nameEn) !== null && _editing_nameEn !== void 0 ? _editing_nameEn : '',
                                    maxLength: 120,
                                    onChange: (e)=>set({
                                            nameEn: e.target.value
                                        })
                                });
                            }
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('dept.parent'),
                            children: (id)=>{
                                var _list_data;
                                var _editing_parentId, _list_data_rows;
                                return /*#__PURE__*/ _jsxs("select", {
                                    id: id,
                                    className: "field",
                                    value: (_editing_parentId = editing.parentId) !== null && _editing_parentId !== void 0 ? _editing_parentId : '',
                                    onChange: (e)=>set({
                                            parentId: e.target.value || null
                                        }),
                                    children: [
                                        /*#__PURE__*/ _jsx("option", {
                                            value: "",
                                            children: t('dept.noParent')
                                        }),
                                        ((_list_data_rows = (_list_data = list.data) === null || _list_data === void 0 ? void 0 : _list_data.rows) !== null && _list_data_rows !== void 0 ? _list_data_rows : []).filter((d)=>d.id !== editing.id).map((d)=>/*#__PURE__*/ _jsx("option", {
                                                value: d.id,
                                                children: loc(d.nameEn, d.nameAr)
                                            }, d.id))
                                    ]
                                });
                            }
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('dept.manager'),
                            children: (id)=>{
                                var _editing_managerId, _users_data;
                                return /*#__PURE__*/ _jsxs("select", {
                                    id: id,
                                    className: "field",
                                    value: (_editing_managerId = editing.managerId) !== null && _editing_managerId !== void 0 ? _editing_managerId : '',
                                    onChange: (e)=>set({
                                            managerId: e.target.value || null
                                        }),
                                    children: [
                                        /*#__PURE__*/ _jsx("option", {
                                            value: "",
                                            children: t('dept.none')
                                        }),
                                        ((_users_data = users.data) !== null && _users_data !== void 0 ? _users_data : []).map((u)=>/*#__PURE__*/ _jsxs("option", {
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
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('dept.advisor'),
                            children: (id)=>{
                                var _editing_advisorId, _users_data;
                                return /*#__PURE__*/ _jsxs("select", {
                                    id: id,
                                    className: "field",
                                    value: (_editing_advisorId = editing.advisorId) !== null && _editing_advisorId !== void 0 ? _editing_advisorId : '',
                                    onChange: (e)=>set({
                                            advisorId: e.target.value || null
                                        }),
                                    children: [
                                        /*#__PURE__*/ _jsx("option", {
                                            value: "",
                                            children: t('dept.none')
                                        }),
                                        ((_users_data = users.data) !== null && _users_data !== void 0 ? _users_data : []).filter((u)=>u.role === 'architect').map((u)=>/*#__PURE__*/ _jsx("option", {
                                                value: u.id,
                                                children: u.name.split(',')[0]
                                            }, u.id))
                                    ]
                                });
                            }
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('dept.secondaryAdvisor'),
                            children: (id)=>{
                                var _editing_secondaryAdvisorId, _users_data;
                                return /*#__PURE__*/ _jsxs("select", {
                                    id: id,
                                    className: "field",
                                    value: (_editing_secondaryAdvisorId = editing.secondaryAdvisorId) !== null && _editing_secondaryAdvisorId !== void 0 ? _editing_secondaryAdvisorId : '',
                                    onChange: (e)=>set({
                                            secondaryAdvisorId: e.target.value || null
                                        }),
                                    children: [
                                        /*#__PURE__*/ _jsx("option", {
                                            value: "",
                                            children: t('dept.none')
                                        }),
                                        ((_users_data = users.data) !== null && _users_data !== void 0 ? _users_data : []).filter((u)=>u.role === 'architect' && u.id !== editing.advisorId).map((u)=>/*#__PURE__*/ _jsx("option", {
                                                value: u.id,
                                                children: u.name.split(',')[0]
                                            }, u.id))
                                    ]
                                });
                            }
                        }),
                        /*#__PURE__*/ _jsx("p", {
                            className: "banner",
                            "data-tone": "info",
                            children: t('dept.advisorNote')
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('dept.budget'),
                            children: (id)=>{
                                var _editing_budget;
                                return /*#__PURE__*/ _jsx(MoneyInput, {
                                    id: id,
                                    value: (_editing_budget = editing.budget) !== null && _editing_budget !== void 0 ? _editing_budget : 0,
                                    onChange: (v)=>set({
                                            budget: Number(v || 0)
                                        })
                                });
                            }
                        }),
                        /*#__PURE__*/ _jsx("p", {
                            className: "small muted",
                            children: t('dept.profileForAi')
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('dept.description'),
                            hint: t('dept.descriptionHint'),
                            children: (id)=>/*#__PURE__*/ _jsxs(_Fragment, {
                                    children: [
                                        /*#__PURE__*/ _jsx("textarea", {
                                            id: id,
                                            className: "field",
                                            rows: 6,
                                            value: editing.description ?? '',
                                            maxLength: 2500,
                                            onChange: (e)=>set({
                                                    description: e.target.value
                                                })
                                        }),
                                        /*#__PURE__*/ _jsx(LimitNote, {
                                            value: editing.description ?? '',
                                            max: 2500
                                        })
                                    ]
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('dept.scope'),
                            hint: t('dept.fieldRequired'),
                            children: (id)=>{
                                var _editing_scope, _editing_scope1;
                                return /*#__PURE__*/ _jsxs(_Fragment, {
                                    children: [
                                        /*#__PURE__*/ _jsx("textarea", {
                                            id: id,
                                            className: "field",
                                            rows: 3,
                                            required: true,
                                            value: (_editing_scope = editing.scope) !== null && _editing_scope !== void 0 ? _editing_scope : '',
                                            maxLength: 1500,
                                            onChange: (e)=>set({
                                                    scope: e.target.value
                                                })
                                        }),
                                        /*#__PURE__*/ _jsx(LimitNote, {
                                            value: (_editing_scope1 = editing.scope) !== null && _editing_scope1 !== void 0 ? _editing_scope1 : '',
                                            max: 1500
                                        })
                                    ]
                                });
                            }
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('dept.directions'),
                            hint: t('dept.fieldRequired'),
                            children: (id)=>{
                                var _editing_directions, _editing_directions1;
                                return /*#__PURE__*/ _jsxs(_Fragment, {
                                    children: [
                                        /*#__PURE__*/ _jsx("textarea", {
                                            id: id,
                                            className: "field",
                                            rows: 3,
                                            required: true,
                                            value: (_editing_directions = editing.directions) !== null && _editing_directions !== void 0 ? _editing_directions : '',
                                            maxLength: 1500,
                                            onChange: (e)=>set({
                                                    directions: e.target.value
                                                })
                                        }),
                                        /*#__PURE__*/ _jsx(LimitNote, {
                                            value: (_editing_directions1 = editing.directions) !== null && _editing_directions1 !== void 0 ? _editing_directions1 : '',
                                            max: 1500
                                        })
                                    ]
                                });
                            }
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('dept.characteristics'),
                            hint: t('dept.fieldRequired'),
                            children: (id)=>{
                                var _editing_characteristics, _editing_characteristics1;
                                return /*#__PURE__*/ _jsxs(_Fragment, {
                                    children: [
                                        /*#__PURE__*/ _jsx("textarea", {
                                            id: id,
                                            className: "field",
                                            rows: 3,
                                            required: true,
                                            value: (_editing_characteristics = editing.characteristics) !== null && _editing_characteristics !== void 0 ? _editing_characteristics : '',
                                            maxLength: 1500,
                                            onChange: (e)=>set({
                                                    characteristics: e.target.value
                                                })
                                        }),
                                        /*#__PURE__*/ _jsx(LimitNote, {
                                            value: (_editing_characteristics1 = editing.characteristics) !== null && _editing_characteristics1 !== void 0 ? _editing_characteristics1 : '',
                                            max: 1500
                                        })
                                    ]
                                });
                            }
                        })
                    ]
                })
            }) : null
        ]
    });
}
