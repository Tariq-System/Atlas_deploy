// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Logo } from '@/components/ui';
import { errorMessage, useI18n } from '@/i18n';
function LoginForm() {
    const { t, locale } = useI18n();
    const router = useRouter();
    const params = useSearchParams();
    var _params_get;
    const rawNext = (_params_get = params.get('next')) !== null && _params_get !== void 0 ? _params_get : '/';
    const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';
    const [step, setStep] = useState('password');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [show, setShow] = useState(false);
    const [busy, setBusy] = useState(false);
    var _params_get1;
    const [error, setError] = useState(params.get('sso_error') ? errorMessage(t, (_params_get1 = params.get('sso_error')) !== null && _params_get1 !== void 0 ? _params_get1 : undefined) : null);
    const [providers, setProviders] = useState([]);
    const other = locale === 'ar' ? 'en' : 'ar';
    useEffect(()=>{
        document.title = "".concat(t('login.title'), " \xb7 ").concat(t('app.name'));
    }, [
        t
    ]);
    useEffect(()=>{
        fetch('/sso/providers').then((r)=>r.json()).then((p)=>Array.isArray(p) && setProviders(p)).catch(()=>undefined);
    }, []);
    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
            const res = await fetch(step === 'password' ? '/api/auth/login' : '/api/auth/mfa', {
                method: 'POST',
                headers: {
                    'content-type': 'application/json'
                },
                body: JSON.stringify(step === 'password' ? {
                    username,
                    password
                } : {
                    code
                })
            });
            const data = await res.json().catch(()=>({}));
            if (!res.ok) {
                setError(errorMessage(t, data.code, data.params));
                return;
            }
            if (step === 'password' && data.mfaRequired) {
                setStep('mfa');
                return;
            }
            router.replace(next);
            router.refresh();
        } catch (e) {
            setError(t('err.network_error'));
        } finally{
            setBusy(false);
        }
    }
    return /*#__PURE__*/ _jsxs("main", {
        className: "auth-page",
        id: "main",
        children: [
            /*#__PURE__*/ _jsxs("aside", {
                className: "auth-hero",
                "aria-hidden": "true",
                children: [
                    /*#__PURE__*/ _jsx(Logo, {
                        size: 48
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "auth-hero-name",
                        children: t('app.name')
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "auth-hero-tag",
                        children: t('app.tagline')
                    }),
                    /*#__PURE__*/ _jsxs("ul", {
                        children: [
                            /*#__PURE__*/ _jsx("li", {
                                children: t('login.point1')
                            }),
                            /*#__PURE__*/ _jsx("li", {
                                children: t('login.point2')
                            }),
                            /*#__PURE__*/ _jsx("li", {
                                children: t('login.point3')
                            })
                        ]
                    })
                ]
            }),
            /*#__PURE__*/ _jsxs("section", {
                className: "auth-card",
                "aria-labelledby": "signin-title",
                children: [
                    /*#__PURE__*/ _jsx("p", {
                        className: "auth-welcome",
                        children: t('login.welcome')
                    }),
                    /*#__PURE__*/ _jsx("h1", {
                        id: "signin-title",
                        children: step === 'password' ? t('login.title') : t('login.mfaTitle')
                    }),
                    /*#__PURE__*/ _jsxs("form", {
                        noValidate: true,
                        className: "auth-form",
                        onSubmit: submit,
                        children: [
                            step === 'password' ? /*#__PURE__*/ _jsxs(_Fragment, {
                                children: [
                                    /*#__PURE__*/ _jsx("label", {
                                        htmlFor: "username",
                                        children: t('login.username')
                                    }),
                                    /*#__PURE__*/ _jsx("input", {
                                        id: "username",
                                        name: "username",
                                        className: "field",
                                        autoComplete: "username",
                                        autoCapitalize: "none",
                                        spellCheck: false,
                                        autoFocus: true,
                                        value: username,
                                        onChange: (e)=>setUsername(e.target.value)
                                    }),
                                    /*#__PURE__*/ _jsx("label", {
                                        htmlFor: "password",
                                        children: t('login.password')
                                    }),
                                    /*#__PURE__*/ _jsxs("div", {
                                        className: "row",
                                        style: {
                                            flexWrap: 'nowrap'
                                        },
                                        children: [
                                            /*#__PURE__*/ _jsx("input", {
                                                id: "password",
                                                name: "password",
                                                className: "field",
                                                type: show ? 'text' : 'password',
                                                autoComplete: "current-password",
                                                value: password,
                                                onChange: (e)=>setPassword(e.target.value)
                                            }),
                                            /*#__PURE__*/ _jsx("button", {
                                                type: "button",
                                                className: "bunyan-btn",
                                                "aria-pressed": show,
                                                onClick: ()=>setShow(!show),
                                                children: show ? t('login.hide') : t('login.show')
                                            })
                                        ]
                                    })
                                ]
                            }) : /*#__PURE__*/ _jsxs(_Fragment, {
                                children: [
                                    /*#__PURE__*/ _jsx("p", {
                                        className: "small",
                                        children: t('login.mfaHelp')
                                    }),
                                    /*#__PURE__*/ _jsx("label", {
                                        htmlFor: "code",
                                        children: t('login.mfaCode')
                                    }),
                                    /*#__PURE__*/ _jsx("input", {
                                        id: "code",
                                        name: "code",
                                        className: "field",
                                        inputMode: "numeric",
                                        autoComplete: "one-time-code",
                                        autoFocus: true,
                                        value: code,
                                        onChange: (e)=>setCode(e.target.value)
                                    })
                                ]
                            }),
                            error ? /*#__PURE__*/ _jsx("div", {
                                className: "auth-error",
                                role: "alert",
                                children: error
                            }) : null,
                            /*#__PURE__*/ _jsx("button", {
                                type: "submit",
                                className: "bunyan-btn",
                                "data-variant": "primary",
                                disabled: busy,
                                children: step === 'password' ? t('login.submit') : t('login.verify')
                            })
                        ]
                    }),
                    step === 'password' && providers.length ? /*#__PURE__*/ _jsxs("div", {
                        className: "sso-buttons",
                        children: [
                            /*#__PURE__*/ _jsx("span", {
                                className: "small",
                                children: t('login.or')
                            }),
                            providers.map((p)=>/*#__PURE__*/ _jsx("a", {
                                    className: "bunyan-btn",
                                    href: "/sso/start?kind=".concat(p.kind),
                                    children: p.kind === 'oidc' ? t('login.ssoOidc') : t('login.ssoSaml')
                                }, p.kind))
                        ]
                    }) : null,
                    /*#__PURE__*/ _jsx("p", {
                        className: "small",
                        style: {
                            marginTop: 'var(--space-4)'
                        },
                        children: /*#__PURE__*/ _jsx("a", {
                            href: "/api/locale?l=".concat(other, "&next=").concat(encodeURIComponent('/login')),
                            lang: other,
                            hrefLang: other,
                            "aria-label": t('common.switchLanguageTo', {
                                name: other === 'ar' ? 'العربية' : 'English'
                            }),
                            children: other === 'ar' ? 'العربية' : 'English'
                        })
                    })
                ]
            })
        ]
    });
}
export default function LoginPage() {
    return /*#__PURE__*/ _jsx(Suspense, {
        children: /*#__PURE__*/ _jsx(LoginForm, {})
    });
}
