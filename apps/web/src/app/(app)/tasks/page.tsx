// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, PageHead, Tabs, useErrorToast, useToast } from '@/components/ui';
import { Person } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';
export default function TasksPage() {
    const { t, fmtDate } = useI18n();
    const { me, can } = useMe();
    const { toast } = useToast();
    const onError = useErrorToast();
    const [status, setStatus] = useState('open');
    const [all, setAll] = useState(false);
    const [creating, setCreating] = useState(false);
    const list = useFetch("/tasks?status=".concat(status).concat(all ? '&scope=all' : ''));
    const users = useFetch(creating ? '/directory/users' : null);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [assignee, setAssignee] = useState('');
    const [due, setDue] = useState('');
    async function setState(id, next) {
        try {
            await api("/tasks/".concat(id), {
                method: 'PATCH',
                body: {
                    status: next
                }
            });
            toast(next === 'done' ? t('task.completed') : t('task.updated'));
            list.reload();
        } catch (e) {
            onError(e);
        }
    }
    async function create(e) {
        e.preventDefault();
        try {
            await api('/tasks', {
                method: 'POST',
                body: {
                    title,
                    description,
                    assigneeId: assignee || undefined,
                    dueDate: due || undefined
                }
            });
            toast(t('task.created'));
            setCreating(false);
            setTitle('');
            setDescription('');
            setAssignee('');
            setDue('');
            list.reload();
        } catch (err) {
            onError(err);
        }
    }
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.governance'),
                title: t('task.title'),
                lede: t('task.lede'),
                actions: can('task.write') ? /*#__PURE__*/ _jsxs(Button, {
                    variant: "primary",
                    onClick: ()=>setCreating(true),
                    children: [
                        /*#__PURE__*/ _jsx(Icon, {
                            name: "plus"
                        }),
                        " ",
                        t('task.new')
                    ]
                }) : null
            }),
            /*#__PURE__*/ _jsx(Tabs, {
                label: t('task.title'),
                value: status,
                onChange: setStatus,
                tabs: [
                    {
                        key: 'open',
                        label: t('task.open')
                    },
                    {
                        key: 'done',
                        label: t('task.done')
                    }
                ]
            }),
            can('task.assign') ? /*#__PURE__*/ _jsxs("label", {
                className: "check",
                style: {
                    marginBottom: 12
                },
                children: [
                    /*#__PURE__*/ _jsx("input", {
                        type: "checkbox",
                        checked: all,
                        onChange: (e)=>setAll(e.target.checked)
                    }),
                    t('task.showAll')
                ]
            }) : null,
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface",
                children: [
                    list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
                    list.data && list.data.rows.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: status === 'open' ? t('task.emptyOpen') : t('task.emptyDone')
                    }) : null,
                    list.data && list.data.rows.length > 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table tasks-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('task.title')
                                }),
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('task.name')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('task.assignee')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('task.assignedBy')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('task.createdAt')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('task.due')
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
                                    children: list.data.rows.map((task)=>{
                                        const overdue = task.status === 'open' && task.dueDate && new Date(task.dueDate) < new Date();
                                        const canAct = task.assigneeId === me.id || task.createdBy === me.id || can('task.assign');
                                        return /*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        task.title,
                                                        task.description ? /*#__PURE__*/ _jsx("div", {
                                                            className: "small",
                                                            children: task.description
                                                        }) : null
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Person, {
                                                        name: task.assigneeName
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Person, {
                                                        name: task.createdByName
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtDate(task.createdAt)
                                                }),
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        task.dueDate ? fmtDate(task.dueDate) : /*#__PURE__*/ _jsx("span", {
                                                            className: "muted",
                                                            children: "—"
                                                        }),
                                                        " ",
                                                        overdue ? /*#__PURE__*/ _jsx(Badge, {
                                                            tone: "danger",
                                                            children: t('task.overdue')
                                                        }) : null
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: canAct ? task.status === 'open' ? /*#__PURE__*/ _jsxs(Button, {
                                                        size: "sm",
                                                        onClick: ()=>setState(task.id, 'done'),
                                                        children: [
                                                            /*#__PURE__*/ _jsx(Icon, {
                                                                name: "check"
                                                            }),
                                                            " ",
                                                            t('task.markDone')
                                                        ]
                                                    }) : /*#__PURE__*/ _jsx(Button, {
                                                        size: "sm",
                                                        onClick: ()=>setState(task.id, 'open'),
                                                        children: t('task.reopen')
                                                    }) : null
                                                })
                                            ]
                                        }, task.id);
                                    })
                                })
                            ]
                        })
                    }) : null
                ]
            }),
            creating ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('task.new'),
                onClose: ()=>setCreating(false),
                actions: /*#__PURE__*/ _jsx("button", {
                    type: "submit",
                    form: "task-form",
                    className: "bunyan-btn",
                    "data-variant": "primary",
                    disabled: !title.trim(),
                    children: t('common.create')
                }),
                children: /*#__PURE__*/ _jsxs("form", {
                    id: "task-form",
                    className: "stack",
                    onSubmit: create,
                    noValidate: true,
                    children: [
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('task.name'),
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
                        can('task.assign') ? /*#__PURE__*/ _jsx(Field, {
                            label: t('task.assignee'),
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
                                            children: t('task.me')
                                        }),
                                        ((_users_data = users.data) !== null && _users_data !== void 0 ? _users_data : []).filter((u)=>u.id !== me.id && (u.role === 'architect' || u.role === 'administrator')).map((u)=>/*#__PURE__*/ _jsxs("option", {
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
                        }) : null,
                        /*#__PURE__*/ _jsx("p", {
                            className: "small muted",
                            children: t('task.eaOnly')
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('task.due'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    type: "date",
                                    value: due,
                                    onChange: (e)=>setDue(e.target.value)
                                })
                        })
                    ]
                })
            }) : null
        ]
    });
}
