// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Badge, Button, Dialog, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { displayName, parseName } from '@/lib/people';
import { EMPTY_USER_FILTER, UsersToolbar, applyUserFilter } from '@/components/UsersToolbar';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';
const ROLES = [
    'administrator',
    'architect',
    'contributor',
    'department_manager',
    'viewer',
    'auditor'
];
export default function UsersPage() {
    const { t, locale, fmtDateTime } = useI18n();
    const { me } = useMe();
    const { toast } = useToast();
    const onError = useErrorToast();
    const list = useFetch('/admin/users');
    const [creating, setCreating] = useState(false);
    const [filter, setFilter] = useState(EMPTY_USER_FILTER);
    const [form, setForm] = useState({
        name: '',
        username: '',
        role: 'department_manager',
        password: ''
    });
    const [nameAr, setNameAr] = useState('');
    const [nameEn, setNameEn] = useState('');
    // the stored full name is "English name (الاسم العربي)": the format the whole interface already reads
    const fullName = nameEn.trim() && nameAr.trim() ? nameEn.trim() + ' (' + nameAr.trim() + ')' : '';
    // is the user name free? Asked while it is typed
    const [uname, setUname] = useState(null);
    useEffect(()=>{
        const u = form.username.trim();
        if (!creating || !u) {
            setUname(null);
            return;
        }
        let live = true;
        const timer = setTimeout(async ()=>{
            try {
                const r = await api('/admin/users/check-username?username=' + encodeURIComponent(u) + '&name=' + encodeURIComponent(nameEn.trim()));
                if (live) setUname(r);
            } catch  {}
        }, 300);
        return ()=>{
            live = false;
            clearTimeout(timer);
        };
    }, [
        form.username,
        nameEn,
        creating
    ]);
    async function create(e) {
        e.preventDefault();
        try {
            await api('/admin/users', {
                method: 'POST',
                body: {
                    ...form,
                    name: fullName
                }
            });
            toast(t('users.created'));
            setNameAr('');
            setNameEn('');
            setCreating(false);
            setForm({
                name: '',
                username: '',
                role: 'department_manager',
                password: ''
            });
            list.reload();
        } catch (err) {
            onError(err);
        }
    }
    async function act(path, method, body) {
        let message = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : t('users.updated');
        try {
            await api(path, {
                method,
                body
            });
            toast(message);
            list.reload();
        } catch (e) {
            onError(e);
        }
    }
    var _list_data;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.admin'),
                title: t('users.title'),
                lede: t('users.lede'),
                actions: /*#__PURE__*/ _jsxs(Button, {
                    variant: "primary",
                    onClick: ()=>setCreating(true),
                    children: [
                        /*#__PURE__*/ _jsx(Icon, {
                            name: "plus"
                        }),
                        " ",
                        t('users.new')
                    ]
                })
            }),
            creating ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('users.new'),
                onClose: ()=>setCreating(false),
                actions: /*#__PURE__*/ _jsx("button", {
                    type: "submit",
                    form: "user-form",
                    className: "bunyan-btn",
                    "data-variant": "primary",
                    disabled: !fullName || !form.username.trim() || !uname || !uname.available || form.password.length < 12,
                    children: t('common.create')
                }),
                children: /*#__PURE__*/ _jsxs("form", {
                    id: "user-form",
                    className: "stack",
                    onSubmit: create,
                    noValidate: true,
                    autoComplete: "off",
                    children: [
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('users.fullNameAr'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    dir: "rtl",
                                    value: nameAr,
                                    maxLength: 60,
                                    placeholder: t('users.fullNameArHint'),
                                    onChange: (e)=>setNameAr(e.target.value)
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('users.fullNameEn'),
                            hint: fullName ? t('users.storedAs', {
                                name: fullName
                            }) : t('users.fullNameHint'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    dir: "ltr",
                                    value: nameEn,
                                    maxLength: 60,
                                    placeholder: "Theeb Al-Qahtani",
                                    onChange: (e)=>setNameEn(e.target.value)
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('login.username'),
                            hint: t('users.usernameHint'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field mono",
                                    dir: "ltr",
                                    value: form.username,
                                    maxLength: 60,
                                    autoComplete: "off",
                                    onChange: (e)=>setForm({
                                            ...form,
                                            username: e.target.value.toLowerCase()
                                        })
                                })
                        }),
                        form.username.trim() && uname ? /*#__PURE__*/ _jsx("p", {
                            className: uname.available ? 'small ok-note' : 'small field-error',
                            role: "status",
                            children: uname.available ? t('users.nameFree') : uname.valid ? t('users.nameTaken') : t('users.nameInvalid')
                        }) : null,
                        uname && uname.sameName && uname.sameName.length ? /*#__PURE__*/ _jsx("p", {
                            className: "banner",
                            "data-tone": "warning",
                            role: "status",
                            children: t('users.sameName', {
                                users: uname.sameName.map((x)=>x.username).join(', ')
                            })
                        }) : null,
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('sec.role'),
                            children: (id)=>/*#__PURE__*/ _jsx("select", {
                                    id: id,
                                    className: "field",
                                    value: form.role,
                                    onChange: (e)=>setForm({
                                            ...form,
                                            role: e.target.value
                                        }),
                                    children: ROLES.map((r)=>/*#__PURE__*/ _jsx("option", {
                                            value: r,
                                            children: t("role.".concat(r))
                                        }, r))
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('login.password'),
                            hint: t('users.passwordHint'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    type: "password",
                                    dir: "ltr",
                                    value: form.password,
                                    maxLength: 200,
                                    autoComplete: "new-password",
                                    onChange: (e)=>setForm({
                                            ...form,
                                            password: e.target.value
                                        })
                                })
                        })
                    ]
                })
            }) : null,
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
            list.data ? /*#__PURE__*/ _jsx(UsersToolbar, {
                value: filter,
                onChange: setFilter,
                roles: ROLES,
                shown: applyUserFilter(list.data, filter).length,
                total: list.data.length
            }) : null,
            /*#__PURE__*/ _jsx("div", {
                className: "bunyan-surface table-scroll",
                children: /*#__PURE__*/ _jsxs("table", {
                    className: "data-table",
                    children: [
                        /*#__PURE__*/ _jsx("caption", {
                            className: "sr-only",
                            children: t('users.title')
                        }),
                        /*#__PURE__*/ _jsx("thead", {
                            children: /*#__PURE__*/ _jsxs("tr", {
                                children: [
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('sec.name')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('login.username')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('sec.role')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('users.state')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('sec.mfa')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('users.lastLogin')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        className: "num",
                                        children: t('sec.sessions')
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
                            children: applyUserFilter((_list_data = list.data) !== null && _list_data !== void 0 ? _list_data : [], filter).map((u)=>{
                                const self = u.id === me.id;
                                return /*#__PURE__*/ _jsxs("tr", {
                                    children: [
                                        /*#__PURE__*/ _jsxs("td", {
                                            children: [
                                                /*#__PURE__*/ _jsx("strong", {
                                                    children: displayName(u.name, locale)
                                                }),
                                                /*#__PURE__*/ _jsx("div", {
                                                    className: "small",
                                                    children: parseName(u.name).title
                                                })
                                            ]
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            className: "mono",
                                            children: u.username
                                        }),
                                        /*#__PURE__*/ _jsxs("td", {
                                            children: [
                                                /*#__PURE__*/ _jsx("label", {
                                                    className: "sr-only",
                                                    htmlFor: "role-".concat(u.id),
                                                    children: t('sec.role')
                                                }),
                                                /*#__PURE__*/ _jsx("select", {
                                                    id: "role-".concat(u.id),
                                                    className: "field",
                                                    value: u.role,
                                                    disabled: self,
                                                    onChange: (e)=>act("/admin/users/".concat(u.id), 'PATCH', {
                                                            role: e.target.value
                                                        }),
                                                    children: ROLES.map((r)=>/*#__PURE__*/ _jsx("option", {
                                                            value: r,
                                                            children: t("role.".concat(r))
                                                        }, r))
                                                })
                                            ]
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: u.locked ? /*#__PURE__*/ _jsx(Badge, {
                                                tone: "danger",
                                                children: t('users.locked')
                                            }) : u.status === 'active' ? /*#__PURE__*/ _jsx(Badge, {
                                                tone: "success",
                                                children: t('users.active')
                                            }) : /*#__PURE__*/ _jsx(Badge, {
                                                tone: "warning",
                                                children: t('users.disabled')
                                            })
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: u.mfaEnabled ? /*#__PURE__*/ _jsx(Badge, {
                                                tone: "success",
                                                children: t('common.on')
                                            }) : /*#__PURE__*/ _jsx(Badge, {
                                                children: t('common.off')
                                            })
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : '—'
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            className: "num",
                                            children: u.activeSessions
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: /*#__PURE__*/ _jsxs("div", {
                                                className: "row",
                                                children: [
                                                    u.locked ? /*#__PURE__*/ _jsx(Button, {
                                                        size: "sm",
                                                        onClick: ()=>act("/admin/users/".concat(u.id, "/unlock"), 'POST', undefined, t('users.unlocked')),
                                                        children: t('users.unlock')
                                                    }) : null,
                                                    u.mfaEnabled ? /*#__PURE__*/ _jsx(Button, {
                                                        size: "sm",
                                                        onClick: ()=>act("/admin/users/".concat(u.id, "/reset-mfa"), 'POST', undefined, t('users.mfaReset')),
                                                        children: t('users.resetMfa')
                                                    }) : null,
                                                    u.activeSessions > 0 && !self ? /*#__PURE__*/ _jsx(Button, {
                                                        size: "sm",
                                                        onClick: ()=>act("/admin/users/".concat(u.id, "/revoke-sessions"), 'POST', undefined, t('sec.sessionRevoked')),
                                                        children: t('users.revokeSessions')
                                                    }) : null,
                                                    !self ? /*#__PURE__*/ _jsx(Button, {
                                                        size: "sm",
                                                        variant: u.status === 'active' ? 'danger' : undefined,
                                                        onClick: ()=>act("/admin/users/".concat(u.id), 'PATCH', {
                                                                status: u.status === 'active' ? 'disabled' : 'active'
                                                            }),
                                                        children: u.status === 'active' ? t('users.disable') : t('users.enable')
                                                    }) : null
                                                ]
                                            })
                                        })
                                    ]
                                }, u.id);
                            })
                        })
                    ]
                })
            }),
            /*#__PURE__*/ _jsx("p", {
                className: "small",
                style: {
                    marginTop: 12
                },
                children: t('users.note')
            })
        ]
    });
}
