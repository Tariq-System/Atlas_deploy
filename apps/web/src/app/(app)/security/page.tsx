// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Badge, Button, Dialog, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { RoleBadge } from '@/components/common';
import { api, useFetch } from '@/lib/api';
import { displayName, parseName } from '@/lib/people';
import { useMe } from '@/lib/me';
import { errorMessage, useI18n } from '@/i18n';
export default function SecurityPage() {
    const { t, locale } = useI18n();
    const { me } = useMe();
    const profile = parseName(me.name);
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.mySecurity'),
                title: t('sec.title'),
                lede: t('sec.lede')
            }),
            /*#__PURE__*/ _jsxs("section", {
                className: "bunyan-surface section",
                "data-pad": "true",
                "aria-labelledby": "h-profile",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-profile",
                        style: {
                            fontSize: 17,
                            marginBottom: 12
                        },
                        children: t('sec.profile')
                    }),
                    /*#__PURE__*/ _jsxs("dl", {
                        className: "kv",
                        children: [
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('login.username')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                className: "mono",
                                children: me.username
                            }),
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('sec.name')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                children: displayName(me.name, locale)
                            }),
                            profile.title ? /*#__PURE__*/ _jsxs(_Fragment, {
                                children: [
                                    /*#__PURE__*/ _jsx("dt", {
                                        children: t('sec.jobTitle')
                                    }),
                                    /*#__PURE__*/ _jsx("dd", {
                                        children: profile.title
                                    })
                                ]
                            }) : null,
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('sec.role')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                children: /*#__PURE__*/ _jsx(RoleBadge, {
                                    role: me.role
                                })
                            })
                        ]
                    })
                ]
            }),
            me.mfaFeature ? /*#__PURE__*/ _jsx(MfaSection, {}) : null,
            /*#__PURE__*/ _jsx(SessionsSection, {}),
            /*#__PURE__*/ _jsx(TokensSection, {}),
            /*#__PURE__*/ _jsx(PasswordSection, {})
        ]
    });
}
/* --------------------------------------------------------------------- MFA */ function MfaSection() {
    const { t } = useI18n();
    const { me } = useMe();
    const { toast } = useToast();
    const [enabled, setEnabled] = useState(me.mfaEnabled);
    const [setup, setSetup] = useState(null);
    const [qr, setQr] = useState('');
    const [code, setCode] = useState('');
    const [codes, setCodes] = useState(null);
    const [disabling, setDisabling] = useState(false);
    const [error, setError] = useState(null);
    useEffect(()=>{
        if (!setup) return;
        QRCode.toDataURL(setup.otpauthUri, {
            margin: 1,
            width: 192
        }).then(setQr).catch(()=>setQr(''));
    }, [
        setup
    ]);
    async function begin() {
        setError(null);
        try {
            setSetup(await api('/auth/mfa/setup', {
                method: 'POST'
            }));
        } catch (e) {
            setError(errorMessage(t, e.code, e.params));
        }
    }
    async function enable(e) {
        e.preventDefault();
        setError(null);
        try {
            const r = await api('/auth/mfa/enable', {
                method: 'POST',
                body: {
                    code
                }
            });
            setCodes(r.recoveryCodes);
            setEnabled(true);
            setSetup(null);
            setCode('');
            toast(t('sec.mfaEnabled'));
        } catch (e) {
            setError(errorMessage(t, e.code, e.params));
        }
    }
    return /*#__PURE__*/ _jsxs("section", {
        className: "bunyan-surface section",
        "data-pad": "true",
        "aria-labelledby": "h-mfa",
        children: [
            /*#__PURE__*/ _jsxs("div", {
                className: "row-between",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-mfa",
                        style: {
                            fontSize: 17
                        },
                        children: t('sec.mfa')
                    }),
                    /*#__PURE__*/ _jsx(Badge, {
                        tone: enabled ? 'success' : 'warning',
                        children: enabled ? t('common.on') : t('common.off')
                    })
                ]
            }),
            /*#__PURE__*/ _jsx("p", {
                className: "small",
                children: t('sec.mfaHelp')
            }),
            codes ? /*#__PURE__*/ _jsx("div", {
                className: "banner",
                "data-tone": "warning",
                role: "alert",
                children: /*#__PURE__*/ _jsxs("div", {
                    children: [
                        /*#__PURE__*/ _jsx("p", {
                            children: /*#__PURE__*/ _jsx("strong", {
                                children: t('sec.recoveryCodes')
                            })
                        }),
                        /*#__PURE__*/ _jsx("p", {
                            className: "small",
                            children: t('sec.recoveryHelp')
                        }),
                        /*#__PURE__*/ _jsx("div", {
                            className: "code-box",
                            children: codes.join('   ')
                        })
                    ]
                })
            }) : null,
            !enabled && !setup ? /*#__PURE__*/ _jsx(Button, {
                variant: "primary",
                onClick: begin,
                children: t('sec.mfaSetup')
            }) : null,
            setup ? /*#__PURE__*/ _jsxs("form", {
                onSubmit: enable,
                className: "stack",
                noValidate: true,
                children: [
                    /*#__PURE__*/ _jsx("p", {
                        children: t('sec.mfaScan')
                    }),
                    qr ? /*#__PURE__*/ _jsx("img", {
                        src: qr,
                        alt: t('sec.qrAlt'),
                        width: 192,
                        height: 192
                    }) : null,
                    /*#__PURE__*/ _jsx("p", {
                        className: "small",
                        children: t('sec.mfaManual')
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "code-box",
                        children: setup.secret
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('sec.mfaCode'),
                        children: (id)=>/*#__PURE__*/ _jsx("input", {
                                id: id,
                                className: "field",
                                inputMode: "numeric",
                                autoComplete: "one-time-code",
                                value: code,
                                onChange: (e)=>setCode(e.target.value),
                                style: {
                                    maxWidth: 180
                                }
                            })
                    }),
                    /*#__PURE__*/ _jsxs("div", {
                        className: "row",
                        children: [
                            /*#__PURE__*/ _jsx(Button, {
                                variant: "primary",
                                type: "submit",
                                disabled: code.trim().length < 6,
                                children: t('sec.mfaConfirm')
                            }),
                            /*#__PURE__*/ _jsx(Button, {
                                onClick: ()=>setSetup(null),
                                children: t('common.cancel')
                            })
                        ]
                    })
                ]
            }) : null,
            enabled && !setup ? /*#__PURE__*/ _jsx(Button, {
                variant: "danger",
                onClick: ()=>setDisabling(true),
                children: t('sec.mfaDisable')
            }) : null,
            error ? /*#__PURE__*/ _jsx("div", {
                className: "banner",
                "data-tone": "danger",
                role: "alert",
                style: {
                    marginTop: 12
                },
                children: /*#__PURE__*/ _jsx("p", {
                    children: error
                })
            }) : null,
            disabling ? /*#__PURE__*/ _jsx(DisableMfa, {
                onClose: ()=>setDisabling(false),
                onDone: ()=>{
                    setDisabling(false);
                    setEnabled(false);
                    setCodes(null);
                    toast(t('sec.mfaDisabled'));
                }
            }) : null
        ]
    });
}
function DisableMfa(param) {
    let { onClose, onDone } = param;
    const { t } = useI18n();
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [error, setError] = useState(null);
    async function submit(e) {
        e.preventDefault();
        try {
            await api('/auth/mfa/disable', {
                method: 'POST',
                body: {
                    password,
                    code
                }
            });
            onDone();
        } catch (err) {
            setError(errorMessage(t, err.code, err.params));
        }
    }
    return /*#__PURE__*/ _jsx(Dialog, {
        title: t('sec.mfaDisable'),
        onClose: onClose,
        actions: /*#__PURE__*/ _jsx("button", {
            type: "submit",
            form: "mfa-off",
            className: "bunyan-btn",
            "data-variant": "danger",
            disabled: !password || code.length < 6,
            children: t('sec.mfaDisable')
        }),
        children: /*#__PURE__*/ _jsxs("form", {
            id: "mfa-off",
            className: "stack",
            onSubmit: submit,
            noValidate: true,
            children: [
                /*#__PURE__*/ _jsx(Field, {
                    label: t('login.password'),
                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                            id: id,
                            className: "field",
                            type: "password",
                            autoComplete: "current-password",
                            value: password,
                            onChange: (e)=>setPassword(e.target.value)
                        })
                }),
                /*#__PURE__*/ _jsx(Field, {
                    label: t('sec.mfaCode'),
                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                            id: id,
                            className: "field",
                            inputMode: "numeric",
                            autoComplete: "one-time-code",
                            value: code,
                            onChange: (e)=>setCode(e.target.value)
                        })
                }),
                error ? /*#__PURE__*/ _jsx("div", {
                    className: "banner",
                    "data-tone": "danger",
                    role: "alert",
                    children: /*#__PURE__*/ _jsx("p", {
                        children: error
                    })
                }) : null
            ]
        })
    });
}
/* ---------------------------------------------------------------- sessions */ function SessionsSection() {
    var _list_data;
    const { t, fmtDateTime } = useI18n();
    const { toast } = useToast();
    const onError = useErrorToast();
    const list = useFetch('/auth/sessions');
    async function revoke(id) {
        try {
            await api("/auth/sessions/".concat(id), {
                method: 'DELETE'
            });
            toast(t('sec.sessionRevoked'));
            list.reload();
        } catch (e) {
            onError(e);
        }
    }
    async function revokeOthers() {
        try {
            await api('/auth/sessions/revoke-others', {
                method: 'POST'
            });
            toast(t('sec.sessionRevoked'));
            list.reload();
        } catch (e) {
            onError(e);
        }
    }
    var _list_data_length, _list_data1;
    return /*#__PURE__*/ _jsxs("section", {
        className: "bunyan-surface section",
        "data-pad": "true",
        "aria-labelledby": "h-sessions",
        children: [
            /*#__PURE__*/ _jsxs("div", {
                className: "row-between",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-sessions",
                        style: {
                            fontSize: 17
                        },
                        children: t('sec.sessions')
                    }),
                    /*#__PURE__*/ _jsx(Button, {
                        size: "sm",
                        onClick: revokeOthers,
                        disabled: ((_list_data_length = (_list_data = list.data) === null || _list_data === void 0 ? void 0 : _list_data.length) !== null && _list_data_length !== void 0 ? _list_data_length : 0) < 2,
                        children: t('sec.revokeOthers')
                    })
                ]
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
            /*#__PURE__*/ _jsx("div", {
                className: "table-scroll",
                children: /*#__PURE__*/ _jsxs("table", {
                    className: "data-table",
                    children: [
                        /*#__PURE__*/ _jsx("caption", {
                            className: "sr-only",
                            children: t('sec.sessions')
                        }),
                        /*#__PURE__*/ _jsx("thead", {
                            children: /*#__PURE__*/ _jsxs("tr", {
                                children: [
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('sec.device')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('sec.address')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('sec.started')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('sec.lastSeen')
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
                            children: ((_list_data1 = list.data) !== null && _list_data1 !== void 0 ? _list_data1 : []).map((s)=>/*#__PURE__*/ _jsxs("tr", {
                                    children: [
                                        /*#__PURE__*/ _jsxs("td", {
                                            children: [
                                                /*#__PURE__*/ _jsx("div", {
                                                    className: "small",
                                                    style: {
                                                        maxWidth: 320,
                                                        overflowWrap: 'anywhere'
                                                    },
                                                    children: s.user_agent || '—'
                                                }),
                                                /*#__PURE__*/ _jsx(Badge, {
                                                    children: t("sec.kind.".concat(s.kind))
                                                })
                                            ]
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            className: "mono",
                                            children: s.ip || '—'
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: fmtDateTime(s.created_at)
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: fmtDateTime(s.last_seen_at)
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: s.current ? /*#__PURE__*/ _jsx(Badge, {
                                                tone: "success",
                                                children: t('sec.current')
                                            }) : /*#__PURE__*/ _jsx(Button, {
                                                size: "sm",
                                                onClick: ()=>revoke(s.id),
                                                children: t('sec.revoke')
                                            })
                                        })
                                    ]
                                }, s.id))
                        })
                    ]
                })
            })
        ]
    });
}
/* --------------------------------------------------------------- API tokens */ function TokensSection() {
    const { t, fmtDateTime } = useI18n();
    const { toast } = useToast();
    const onError = useErrorToast();
    const list = useFetch('/auth/tokens');
    const [creating, setCreating] = useState(false);
    const [name, setName] = useState('');
    const [scope, setScope] = useState('read');
    const [days, setDays] = useState('90');
    const [created, setCreated] = useState(null);
    async function create(e) {
        e.preventDefault();
        try {
            const r = await api('/auth/tokens', {
                method: 'POST',
                body: {
                    name,
                    scope,
                    expiresInDays: days ? Number(days) : undefined
                }
            });
            setCreated(r.token);
            setCreating(false);
            setName('');
            list.reload();
        } catch (err) {
            onError(err);
        }
    }
    async function revoke(id) {
        try {
            await api("/auth/tokens/".concat(id), {
                method: 'DELETE'
            });
            toast(t('sec.tokenRevoked'));
            list.reload();
        } catch (e) {
            onError(e);
        }
    }
    var _list_data;
    return /*#__PURE__*/ _jsxs("section", {
        className: "bunyan-surface section",
        "data-pad": "true",
        "aria-labelledby": "h-tokens",
        children: [
            /*#__PURE__*/ _jsxs("div", {
                className: "row-between",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-tokens",
                        style: {
                            fontSize: 17
                        },
                        children: t('sec.tokens')
                    }),
                    /*#__PURE__*/ _jsxs(Button, {
                        size: "sm",
                        onClick: ()=>setCreating(true),
                        children: [
                            /*#__PURE__*/ _jsx(Icon, {
                                name: "plus"
                            }),
                            " ",
                            t('sec.newToken')
                        ]
                    })
                ]
            }),
            /*#__PURE__*/ _jsx("p", {
                className: "small",
                children: t('sec.tokensHelp')
            }),
            created ? /*#__PURE__*/ _jsxs("div", {
                className: "banner",
                "data-tone": "warning",
                role: "alert",
                children: [
                    /*#__PURE__*/ _jsxs("div", {
                        style: {
                            minWidth: 0
                        },
                        children: [
                            /*#__PURE__*/ _jsx("p", {
                                children: /*#__PURE__*/ _jsx("strong", {
                                    children: t('sec.tokenCreated')
                                })
                            }),
                            /*#__PURE__*/ _jsx("div", {
                                className: "code-box",
                                children: created
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsxs(Button, {
                        size: "sm",
                        onClick: ()=>{
                            var _navigator_clipboard;
                            return (_navigator_clipboard = navigator.clipboard) === null || _navigator_clipboard === void 0 ? void 0 : _navigator_clipboard.writeText(created).then(()=>toast(t('common.copied')));
                        },
                        children: [
                            /*#__PURE__*/ _jsx(Icon, {
                                name: "copy"
                            }),
                            " ",
                            t('common.copy')
                        ]
                    })
                ]
            }) : null,
            /*#__PURE__*/ _jsx("div", {
                className: "table-scroll",
                children: /*#__PURE__*/ _jsxs("table", {
                    className: "data-table",
                    children: [
                        /*#__PURE__*/ _jsx("caption", {
                            className: "sr-only",
                            children: t('sec.tokens')
                        }),
                        /*#__PURE__*/ _jsx("thead", {
                            children: /*#__PURE__*/ _jsxs("tr", {
                                children: [
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('repo.name')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('sec.scope')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('sec.lastUsed')
                                    }),
                                    /*#__PURE__*/ _jsx("th", {
                                        scope: "col",
                                        children: t('sec.expires')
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
                            children: ((_list_data = list.data) !== null && _list_data !== void 0 ? _list_data : []).map((tk)=>/*#__PURE__*/ _jsxs("tr", {
                                    children: [
                                        /*#__PURE__*/ _jsx("td", {
                                            children: tk.name
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: /*#__PURE__*/ _jsx(Badge, {
                                                children: t("sec.scope.".concat(tk.scope))
                                            })
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: tk.last_used_at ? fmtDateTime(tk.last_used_at) : '—'
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: tk.expires_at ? fmtDateTime(tk.expires_at) : t('sec.never')
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: tk.revoked_at ? /*#__PURE__*/ _jsx(Badge, {
                                                tone: "danger",
                                                children: t('sec.revokedBadge')
                                            }) : /*#__PURE__*/ _jsx(Button, {
                                                size: "sm",
                                                variant: "danger",
                                                onClick: ()=>revoke(tk.id),
                                                children: t('sec.revoke')
                                            })
                                        })
                                    ]
                                }, tk.id))
                        })
                    ]
                })
            }),
            creating ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('sec.newToken'),
                onClose: ()=>setCreating(false),
                actions: /*#__PURE__*/ _jsx("button", {
                    type: "submit",
                    form: "token-form",
                    className: "bunyan-btn",
                    "data-variant": "primary",
                    disabled: !name.trim(),
                    children: t('common.create')
                }),
                children: /*#__PURE__*/ _jsxs("form", {
                    id: "token-form",
                    className: "stack",
                    onSubmit: create,
                    noValidate: true,
                    children: [
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('repo.name'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    value: name,
                                    maxLength: 100,
                                    onChange: (e)=>setName(e.target.value)
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('sec.scope'),
                            children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                    id: id,
                                    className: "field",
                                    value: scope,
                                    onChange: (e)=>setScope(e.target.value),
                                    children: [
                                        /*#__PURE__*/ _jsx("option", {
                                            value: "read",
                                            children: t('sec.scope.read')
                                        }),
                                        /*#__PURE__*/ _jsx("option", {
                                            value: "write",
                                            children: t('sec.scope.write')
                                        })
                                    ]
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('sec.expiresInDays'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    type: "number",
                                    min: 1,
                                    max: 365,
                                    value: days,
                                    onChange: (e)=>setDays(e.target.value)
                                })
                        })
                    ]
                })
            }) : null
        ]
    });
}
/* ----------------------------------------------------------------- password */ function PasswordSection() {
    const { t } = useI18n();
    const { toast } = useToast();
    const [current, setCurrent] = useState('');
    const [next, setNext] = useState('');
    const [error, setError] = useState(null);
    async function submit(e) {
        e.preventDefault();
        setError(null);
        try {
            await api('/auth/password', {
                method: 'POST',
                body: {
                    current,
                    next
                }
            });
            toast(t('sec.passwordChanged'));
            setCurrent('');
            setNext('');
        } catch (err) {
            setError(errorMessage(t, err.code, err.params));
        }
    }
    return /*#__PURE__*/ _jsxs("section", {
        className: "bunyan-surface section",
        "data-pad": "true",
        "aria-labelledby": "h-pw",
        children: [
            /*#__PURE__*/ _jsx("h2", {
                id: "h-pw",
                style: {
                    fontSize: 17,
                    marginBottom: 8
                },
                children: t('sec.password')
            }),
            /*#__PURE__*/ _jsxs("form", {
                onSubmit: submit,
                className: "stack",
                style: {
                    maxWidth: 420
                },
                noValidate: true,
                children: [
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('sec.currentPassword'),
                        children: (id)=>/*#__PURE__*/ _jsx("input", {
                                id: id,
                                className: "field",
                                type: "password",
                                autoComplete: "current-password",
                                value: current,
                                onChange: (e)=>setCurrent(e.target.value)
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('sec.newPassword'),
                        hint: t('sec.passwordHint'),
                        children: (id)=>/*#__PURE__*/ _jsx("input", {
                                id: id,
                                className: "field",
                                type: "password",
                                autoComplete: "new-password",
                                value: next,
                                onChange: (e)=>setNext(e.target.value)
                            })
                    }),
                    error ? /*#__PURE__*/ _jsx("div", {
                        className: "banner",
                        "data-tone": "danger",
                        role: "alert",
                        children: /*#__PURE__*/ _jsx("p", {
                            children: error
                        })
                    }) : null,
                    /*#__PURE__*/ _jsx("div", {
                        className: "row",
                        children: /*#__PURE__*/ _jsx(Button, {
                            variant: "primary",
                            type: "submit",
                            disabled: !current || next.length < 12,
                            children: t('sec.changePassword')
                        })
                    })
                ]
            })
        ]
    });
}
