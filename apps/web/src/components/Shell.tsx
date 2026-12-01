// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, useFetch } from '@/lib/api';
import { CatalogProvider } from '@/lib/catalog';
import { MeProvider } from '@/lib/me';
import { displayName, initials, parseName } from '@/lib/people';
import { useI18n } from '@/i18n';
import { Icon, Loading, Logo, ToastProvider } from './ui';
import { NotificationBell } from './NotificationBell';
import { Assistant } from './Assistant';
const NAV = [
    {
        label: 'nav.sec.architecture',
        items: [
            {
                href: '/',
                label: 'nav.home',
                icon: 'home',
                exact: true
            },
            {
                href: '/repository',
                label: 'nav.repository',
                icon: 'layers'
            },
            {
                href: '/diagrams',
                label: 'nav.diagrams',
                icon: 'diagram'
            },
            {
                href: '/metamodel',
                label: 'nav.metamodel',
                icon: 'book'
            }
        ]
    },
    {
        label: 'nav.sec.governance',
        items: [
            {
                href: '/governance/change-sets',
                label: 'nav.changeSets',
                icon: 'flow'
            },
            {
                href: '/approvals',
                label: 'nav.approvals',
                icon: 'check',
                badge: 'approvals'
            },
            {
                href: '/tasks',
                label: 'nav.tasks',
                icon: 'task'
            },
            {
                href: '/questionnaires',
                label: 'nav.questionnaires',
                icon: 'clipboard'
            },
            {
                href: '/governance/workflows',
                label: 'nav.workflows',
                icon: 'list'
            },
            {
                href: '/governance/policy',
                label: 'nav.policy',
                icon: 'shield'
            }
        ]
    },
    {
        label: 'nav.sec.departments',
        items: [
            {
                href: '/departments',
                label: 'nav.departments',
                icon: 'users'
            },
            {
                href: '/requests',
                label: 'nav.requests',
                icon: 'clipboard'
            },
            {
                href: '/budget',
                label: 'nav.budget',
                icon: 'database'
            },
            {
                href: '/licenses',
                label: 'nav.licenses',
                icon: 'key'
            }
        ]
    },
    {
        label: 'nav.sec.admin',
        items: [
            {
                href: '/admin/audit',
                label: 'nav.audit',
                icon: 'log',
                permission: 'audit.read'
            },
            {
                href: '/admin/users',
                label: 'nav.users',
                icon: 'users',
                permission: 'users.manage'
            },
            {
                href: '/admin/identity',
                label: 'nav.identity',
                icon: 'key',
                permission: 'sso.manage'
            },
            {
                href: '/admin/backups',
                label: 'nav.backups',
                icon: 'database',
                permission: 'backups.manage'
            },
            {
                href: '/admin/isolation',
                label: 'nav.isolation',
                icon: 'lock',
                permission: 'isolation.view'
            }
        ]
    }
];
const BLEED = /^\/diagrams\/[^/]+$/;
export function Shell(param) {
    let { children } = param;
    var _inbox_data;
    const { t, locale } = useI18n();
    const pathname = usePathname();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const me = useFetch('/auth/me');
    const inbox = useFetch('/governance/inbox');
    const main = useRef(null);
    useEffect(()=>setOpen(false), [
        pathname
    ]);
    useEffect(()=>{
        // move focus to the page heading after navigation (keyboard and screen reader users)
        const h1 = document.getElementById('page-title');
        h1 === null || h1 === void 0 ? void 0 : h1.focus({
            preventScroll: true
        });
    }, [
        pathname
    ]);
    if (me.error) {
        if ("object" !== 'undefined') window.location.href = "/login?next=".concat(encodeURIComponent(pathname));
        return /*#__PURE__*/ _jsx(Loading, {});
    }
    if (!me.data) return /*#__PURE__*/ _jsx(Loading, {});
    const user = me.data;
    var _inbox_data_awaitingMe_length;
    const approvals = (_inbox_data_awaitingMe_length = (_inbox_data = inbox.data) === null || _inbox_data === void 0 ? void 0 : _inbox_data.awaitingMe.length) !== null && _inbox_data_awaitingMe_length !== void 0 ? _inbox_data_awaitingMe_length : 0;
    const bleed = BLEED.test(pathname);
    const active = (item)=>item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + '/');
    const current = NAV.flatMap((s)=>s.items).find(active);
    const other = locale === 'ar' ? 'en' : 'ar';
    async function signOut() {
        await api('/auth/logout', {
            method: 'POST'
        }).catch(()=>undefined);
        await fetch('/api/auth/logout', {
            method: 'POST'
        });
        router.replace('/login');
        router.refresh();
    }
    function toggleTheme() {
        const root = document.documentElement;
        const dark = root.getAttribute('data-mode') === 'dark' || !root.getAttribute('data-mode') && window.matchMedia('(prefers-color-scheme: dark)').matches;
        const next = dark ? 'light' : 'dark';
        root.setAttribute('data-mode', next);
        document.cookie = "atlas_mode=".concat(next, "; path=/; max-age=31536000; samesite=lax");
    }
    var _parseName_title;
    return /*#__PURE__*/ _jsx(MeProvider, {
        me: user,
        children: /*#__PURE__*/ _jsxs(ToastProvider, {
            children: [
                /*#__PURE__*/ _jsxs("div", {
                    className: "shell",
                    "data-menu": open ? 'open' : 'closed',
                    children: [
                        /*#__PURE__*/ _jsxs("nav", {
                            className: "shell-nav",
                            "aria-label": t('nav.main'),
                            children: [
                                /*#__PURE__*/ _jsxs(Link, {
                                    href: "/",
                                    className: "brand",
                                    children: [
                                        /*#__PURE__*/ _jsx(Logo, {
                                            size: 36
                                        }),
                                        /*#__PURE__*/ _jsxs("span", {
                                            children: [
                                                /*#__PURE__*/ _jsx("span", {
                                                    className: "brand-name",
                                                    children: t('app.name')
                                                }),
                                                /*#__PURE__*/ _jsx("br", {}),
                                                /*#__PURE__*/ _jsx("span", {
                                                    className: "brand-sub",
                                                    children: t('app.subtitle')
                                                })
                                            ]
                                        })
                                    ]
                                }),
                                NAV.map((section)=>{
                                    const items = section.items.filter((i)=>!i.permission || user.permissions.includes(i.permission));
                                    if (!items.length) return null;
                                    return /*#__PURE__*/ _jsxs("div", {
                                        children: [
                                            /*#__PURE__*/ _jsx("div", {
                                                className: "nav-section",
                                                children: t(section.label)
                                            }),
                                            items.map((item)=>/*#__PURE__*/ _jsxs(Link, {
                                                    href: item.href,
                                                    className: "atlas-nav",
                                                    "aria-current": active(item) ? 'page' : undefined,
                                                    children: [
                                                        /*#__PURE__*/ _jsxs("span", {
                                                            className: "atlas-nav-label",
                                                            children: [
                                                                /*#__PURE__*/ _jsx(Icon, {
                                                                    name: item.icon
                                                                }),
                                                                /*#__PURE__*/ _jsx("span", {
                                                                    children: t(item.label)
                                                                })
                                                            ]
                                                        }),
                                                        item.badge === 'approvals' && approvals > 0 ? /*#__PURE__*/ _jsx("span", {
                                                            className: "atlas-nav-count",
                                                            children: approvals
                                                        }) : null
                                                    ]
                                                }, item.href))
                                        ]
                                    }, section.label);
                                }),
                                /*#__PURE__*/ _jsx("div", {
                                    className: "nav-spacer"
                                }),
                                /*#__PURE__*/ _jsx(Link, {
                                    href: "/security",
                                    className: "atlas-nav",
                                    "aria-current": pathname.startsWith('/security') ? 'page' : undefined,
                                    children: /*#__PURE__*/ _jsxs("span", {
                                        className: "atlas-nav-label",
                                        children: [
                                            /*#__PURE__*/ _jsx(Icon, {
                                                name: "user"
                                            }),
                                            /*#__PURE__*/ _jsx("span", {
                                                children: t('nav.mySecurity')
                                            })
                                        ]
                                    })
                                })
                            ]
                        }),
                        /*#__PURE__*/ _jsx("button", {
                            type: "button",
                            className: "shell-scrim",
                            "aria-label": t('common.close'),
                            onClick: ()=>setOpen(false)
                        }),
                        /*#__PURE__*/ _jsxs("header", {
                            className: "shell-top",
                            children: [
                                /*#__PURE__*/ _jsx("button", {
                                    type: "button",
                                    className: "icon-btn menu-btn",
                                    "aria-label": t('nav.menu'),
                                    "aria-expanded": open,
                                    onClick: ()=>setOpen(!open),
                                    children: /*#__PURE__*/ _jsx(Icon, {
                                        name: "menu"
                                    })
                                }),
                                /*#__PURE__*/ _jsx("span", {
                                    className: "top-title",
                                    children: current ? t(current.label) : t('app.name')
                                }),
                                /*#__PURE__*/ _jsx("span", {
                                    className: "top-spacer"
                                }),
                                /*#__PURE__*/ _jsx("a", {
                                    className: "atlas-btn",
                                    href: "/api/locale?l=".concat(other, "&next=").concat(encodeURIComponent(pathname)),
                                    lang: other,
                                    hrefLang: other,
                                    "aria-label": t('common.switchLanguageTo', {
                                        name: other === 'ar' ? 'العربية' : 'English'
                                    }),
                                    children: other === 'ar' ? 'العربية' : 'English'
                                }),
                                /*#__PURE__*/ _jsx("button", {
                                    type: "button",
                                    className: "icon-btn",
                                    onClick: toggleTheme,
                                    "aria-label": t('common.toggleTheme'),
                                    children: /*#__PURE__*/ _jsx(Icon, {
                                        name: "sun"
                                    })
                                }),
                                /*#__PURE__*/ _jsx(NotificationBell, {}),
                                /*#__PURE__*/ _jsxs("div", {
                                    className: "user-chip",
                                    children: [
                                        /*#__PURE__*/ _jsxs("span", {
                                            className: "hide-narrow",
                                            children: [
                                                /*#__PURE__*/ _jsx("strong", {
                                                    children: displayName(user.name, locale)
                                                }),
                                                /*#__PURE__*/ _jsx("br", {}),
                                                /*#__PURE__*/ _jsx("span", {
                                                    className: "small",
                                                    children: (_parseName_title = parseName(user.name).title) !== null && _parseName_title !== void 0 ? _parseName_title : ''
                                                })
                                            ]
                                        }),
                                        /*#__PURE__*/ _jsx("span", {
                                            className: "atlas-badge",
                                            "data-tone": "accent",
                                            children: t("role.".concat(user.role))
                                        }),
                                        /*#__PURE__*/ _jsx("span", {
                                            className: "avatar",
                                            "aria-hidden": "true",
                                            children: initials(user.name)
                                        }),
                                        /*#__PURE__*/ _jsx("button", {
                                            type: "button",
                                            className: "icon-btn",
                                            onClick: signOut,
                                            "aria-label": t('common.signOut'),
                                            title: t('common.signOut'),
                                            children: /*#__PURE__*/ _jsx(Icon, {
                                                name: "logout"
                                            })
                                        })
                                    ]
                                })
                            ]
                        }),
                        /*#__PURE__*/ _jsx("main", {
                            id: "main",
                            className: "shell-main",
                            "data-bleed": bleed,
                            ref: main,
                            tabIndex: -1,
                            children: /*#__PURE__*/ _jsx("div", {
                                className: "shell-content",
                                children: /*#__PURE__*/ _jsx(CatalogProvider, {
                                    children: children
                                })
                            })
                        })
                    ]
                }),
                /*#__PURE__*/ _jsx(Assistant, {})
            ]
        })
    });
}
