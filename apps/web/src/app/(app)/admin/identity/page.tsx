// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Badge, Button, ErrorBox, Field, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';
export default function IdentityPage() {
    const { t } = useI18n();
    const settings = useFetch('/admin/sso');
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.admin'),
                title: t('idp.title'),
                lede: t('idp.lede')
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: settings.error,
                onRetry: settings.reload
            }),
            settings.loading && !settings.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
            settings.data ? /*#__PURE__*/ _jsxs("div", {
                className: "stack",
                children: [
                    /*#__PURE__*/ _jsx("div", {
                        className: "banner",
                        "data-tone": "info",
                        role: "note",
                        children: /*#__PURE__*/ _jsx("p", {
                            children: t('idp.noProvisioning')
                        })
                    }),
                    /*#__PURE__*/ _jsx(OidcForm, {
                        data: settings.data,
                        onSaved: settings.reload
                    }),
                    /*#__PURE__*/ _jsx(SamlForm, {
                        data: settings.data,
                        onSaved: settings.reload
                    })
                ]
            }) : null
        ]
    });
}
function OidcForm(param) {
    let { data, onSaved } = param;
    const { t } = useI18n();
    const { toast } = useToast();
    const onError = useErrorToast();
    const p = data.providers.oidc;
    const [enabled, setEnabled] = useState(p.enabled);
    var _p_config_issuer;
    const [issuer, setIssuer] = useState((_p_config_issuer = p.config.issuer) !== null && _p_config_issuer !== void 0 ? _p_config_issuer : '');
    var _p_config_clientId;
    const [clientId, setClientId] = useState((_p_config_clientId = p.config.clientId) !== null && _p_config_clientId !== void 0 ? _p_config_clientId : '');
    const [secret, setSecret] = useState('');
    var _p_config_scopes;
    const [scopes, setScopes] = useState((_p_config_scopes = p.config.scopes) !== null && _p_config_scopes !== void 0 ? _p_config_scopes : 'openid profile email');
    var _p_config_usernameClaim;
    const [claim, setClaim] = useState((_p_config_usernameClaim = p.config.usernameClaim) !== null && _p_config_usernameClaim !== void 0 ? _p_config_usernameClaim : 'preferred_username');
    useEffect(()=>setEnabled(p.enabled), [
        p.enabled
    ]);
    async function save(e) {
        e.preventDefault();
        try {
            await api('/admin/sso/oidc', {
                method: 'PUT',
                body: {
                    enabled,
                    config: {
                        issuer,
                        clientId,
                        clientSecret: secret || undefined,
                        scopes,
                        usernameClaim: claim
                    }
                }
            });
            toast(t('idp.saved'));
            setSecret('');
            onSaved();
        } catch (err) {
            onError(err);
        }
    }
    return /*#__PURE__*/ _jsxs("section", {
        className: "bunyan-surface",
        "data-pad": "true",
        "aria-labelledby": "h-oidc",
        children: [
            /*#__PURE__*/ _jsxs("div", {
                className: "row-between",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-oidc",
                        style: {
                            fontSize: 17
                        },
                        children: "OpenID Connect"
                    }),
                    /*#__PURE__*/ _jsx(Badge, {
                        tone: p.enabled ? 'success' : undefined,
                        children: p.enabled ? t('common.on') : t('common.off')
                    })
                ]
            }),
            /*#__PURE__*/ _jsxs("form", {
                onSubmit: save,
                className: "stack",
                noValidate: true,
                children: [
                    /*#__PURE__*/ _jsxs("p", {
                        className: "small",
                        children: [
                            t('idp.redirectUri'),
                            ": ",
                            /*#__PURE__*/ _jsx("span", {
                                className: "mono",
                                children: data.oidcRedirectUri
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsxs("label", {
                        className: "check",
                        children: [
                            /*#__PURE__*/ _jsx("input", {
                                type: "checkbox",
                                checked: enabled,
                                onChange: (e)=>setEnabled(e.target.checked)
                            }),
                            t('idp.enable')
                        ]
                    }),
                    /*#__PURE__*/ _jsxs("div", {
                        className: "form-grid",
                        children: [
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('idp.issuer'),
                                children: (id)=>/*#__PURE__*/ _jsx("input", {
                                        id: id,
                                        className: "field mono",
                                        dir: "ltr",
                                        value: issuer,
                                        onChange: (e)=>setIssuer(e.target.value),
                                        placeholder: "https://login.example.com/realms/bunyan"
                                    })
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('idp.clientId'),
                                children: (id)=>/*#__PURE__*/ _jsx("input", {
                                        id: id,
                                        className: "field mono",
                                        dir: "ltr",
                                        value: clientId,
                                        onChange: (e)=>setClientId(e.target.value)
                                    })
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('idp.clientSecret'),
                                hint: p.config.clientSecretSet ? t('idp.secretSet') : undefined,
                                children: (id)=>/*#__PURE__*/ _jsx("input", {
                                        id: id,
                                        className: "field",
                                        type: "password",
                                        autoComplete: "off",
                                        value: secret,
                                        onChange: (e)=>setSecret(e.target.value)
                                    })
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('idp.scopes'),
                                children: (id)=>/*#__PURE__*/ _jsx("input", {
                                        id: id,
                                        className: "field mono",
                                        dir: "ltr",
                                        value: scopes,
                                        onChange: (e)=>setScopes(e.target.value)
                                    })
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('idp.usernameClaim'),
                                hint: t('idp.usernameClaimHint'),
                                children: (id)=>/*#__PURE__*/ _jsx("input", {
                                        id: id,
                                        className: "field mono",
                                        dir: "ltr",
                                        value: claim,
                                        onChange: (e)=>setClaim(e.target.value)
                                    })
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "row",
                        children: /*#__PURE__*/ _jsx(Button, {
                            variant: "primary",
                            type: "submit",
                            disabled: !issuer || !clientId,
                            children: t('common.save')
                        })
                    })
                ]
            })
        ]
    });
}
function SamlForm(param) {
    let { data, onSaved } = param;
    const { t } = useI18n();
    const { toast } = useToast();
    const onError = useErrorToast();
    const p = data.providers.saml;
    const [enabled, setEnabled] = useState(p.enabled);
    var _p_config_entryPoint;
    const [entryPoint, setEntryPoint] = useState((_p_config_entryPoint = p.config.entryPoint) !== null && _p_config_entryPoint !== void 0 ? _p_config_entryPoint : '');
    var _p_config_issuer;
    const [issuer, setIssuer] = useState((_p_config_issuer = p.config.issuer) !== null && _p_config_issuer !== void 0 ? _p_config_issuer : '');
    var _p_config_idpCert;
    const [cert, setCert] = useState((_p_config_idpCert = p.config.idpCert) !== null && _p_config_idpCert !== void 0 ? _p_config_idpCert : '');
    var _p_config_usernameAttribute;
    const [attr, setAttr] = useState((_p_config_usernameAttribute = p.config.usernameAttribute) !== null && _p_config_usernameAttribute !== void 0 ? _p_config_usernameAttribute : 'nameID');
    useEffect(()=>setEnabled(p.enabled), [
        p.enabled
    ]);
    async function save(e) {
        e.preventDefault();
        try {
            await api('/admin/sso/saml', {
                method: 'PUT',
                body: {
                    enabled,
                    config: {
                        entryPoint,
                        issuer,
                        idpCert: cert,
                        usernameAttribute: attr,
                        wantSigned: true
                    }
                }
            });
            toast(t('idp.saved'));
            onSaved();
        } catch (err) {
            onError(err);
        }
    }
    return /*#__PURE__*/ _jsxs("section", {
        className: "bunyan-surface",
        "data-pad": "true",
        "aria-labelledby": "h-saml",
        children: [
            /*#__PURE__*/ _jsxs("div", {
                className: "row-between",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-saml",
                        style: {
                            fontSize: 17
                        },
                        children: "SAML 2.0"
                    }),
                    /*#__PURE__*/ _jsx(Badge, {
                        tone: p.enabled ? 'success' : undefined,
                        children: p.enabled ? t('common.on') : t('common.off')
                    })
                ]
            }),
            /*#__PURE__*/ _jsxs("form", {
                onSubmit: save,
                className: "stack",
                noValidate: true,
                children: [
                    /*#__PURE__*/ _jsxs("p", {
                        className: "small",
                        children: [
                            t('idp.acsUrl'),
                            ": ",
                            /*#__PURE__*/ _jsx("span", {
                                className: "mono",
                                children: data.samlCallbackUrl
                            }),
                            /*#__PURE__*/ _jsx("br", {}),
                            t('idp.metadata'),
                            ": ",
                            /*#__PURE__*/ _jsx("a", {
                                href: "/api/proxy/auth/saml/metadata?org=".concat(data.orgSlug),
                                target: "_blank",
                                rel: "noreferrer",
                                children: "/auth/saml/metadata"
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsxs("label", {
                        className: "check",
                        children: [
                            /*#__PURE__*/ _jsx("input", {
                                type: "checkbox",
                                checked: enabled,
                                onChange: (e)=>setEnabled(e.target.checked)
                            }),
                            t('idp.enable')
                        ]
                    }),
                    /*#__PURE__*/ _jsxs("div", {
                        className: "form-grid",
                        children: [
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('idp.entryPoint'),
                                children: (id)=>/*#__PURE__*/ _jsx("input", {
                                        id: id,
                                        className: "field mono",
                                        dir: "ltr",
                                        value: entryPoint,
                                        onChange: (e)=>setEntryPoint(e.target.value),
                                        placeholder: "https://idp.example.com/sso"
                                    })
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('idp.spIssuer'),
                                hint: t('idp.spIssuerHint'),
                                children: (id)=>/*#__PURE__*/ _jsx("input", {
                                        id: id,
                                        className: "field mono",
                                        dir: "ltr",
                                        value: issuer,
                                        onChange: (e)=>setIssuer(e.target.value)
                                    })
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('idp.usernameAttribute'),
                                hint: t('idp.usernameAttributeHint'),
                                children: (id)=>/*#__PURE__*/ _jsx("input", {
                                        id: id,
                                        className: "field mono",
                                        dir: "ltr",
                                        value: attr,
                                        onChange: (e)=>setAttr(e.target.value)
                                    })
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('idp.certificate'),
                        children: (id)=>/*#__PURE__*/ _jsx("textarea", {
                                id: id,
                                className: "field mono",
                                dir: "ltr",
                                rows: 6,
                                value: cert,
                                onChange: (e)=>setCert(e.target.value)
                            })
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "row",
                        children: /*#__PURE__*/ _jsx(Button, {
                            variant: "primary",
                            type: "submit",
                            disabled: !entryPoint || !issuer || !cert,
                            children: t('common.save')
                        })
                    })
                ]
            })
        ]
    });
}
