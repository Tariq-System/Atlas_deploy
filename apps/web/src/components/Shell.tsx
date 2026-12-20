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
import { VersionFooter } from './VersionFooter';
import { RequestAttention } from './RequestAttention';
import { InventoryAttention } from './InventoryAttention';
import { NavTree } from './NavTree';
import { CommandPalette } from './CommandPalette';
const NAV = [
    {
        label: 'nav.sec.start',
        items: [
            {
                href: '/',
                label: 'nav.home',
                icon: 'home',
                exact: true
            },
            {
                href: '/services',
                label: 'nav.services',
                icon: 'grid',
                permission: 'repo.read'
            },
            {
                href: '/guide',
                label: 'nav.guide',
                icon: 'compass'
            }
        ]
    },
    {
        label: 'nav.sec.architecture',
        permission: 'repo.read',
        items: [
            {
                href: '/repository',
                label: 'nav.repository',
                icon: 'layers'
            },
            {
                href: '/repository/quality',
                label: 'nav.quality',
                icon: 'check'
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
            },
            {
                href: '/views',
                label: 'nav.views',
                icon: 'grid'
            },
            {
                href: '/viewpoints',
                label: 'nav.vpcatalog',
                icon: 'compass'
            },
            {
                href: '/relationships',
                label: 'nav.relationships',
                icon: 'route'
            },
            {
                href: '/impact',
                label: 'nav.impact',
                icon: 'route'
            },
            {
                href: '/roadmap',
                label: 'nav.roadmap',
                icon: 'flow'
            },
            {
                href: '/smart-create',
                label: 'nav.smartCreate',
                icon: 'clipboard'
            },
            {
                href: '/inventory',
                label: 'nav.inventory',
                icon: 'inbox',
                permission: 'inventory.manage',
                badge: 'inventory'
            }
        ]
    },
    {
        label: 'nav.sec.governance',
        permission: 'repo.read',
        items: [
            {
                href: '/governance/change-sets',
                label: 'nav.changeSets',
                icon: 'flow'
            },
            {
                href: '/decisions',
                label: 'nav.decisions',
                icon: 'book'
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
                href: '/governance/workflows',
                label: 'nav.workflows',
                icon: 'route'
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
                icon: 'building'
            },
            {
                href: '/requests',
                label: 'nav.requests',
                icon: 'inbox',
                badge: 'requests'
            },
            {
                href: '/supervision',
                label: 'nav.supervision',
                icon: 'users',
                permission: 'dept.advise'
            },
            {
                href: '/budget',
                label: 'nav.budget',
                icon: 'wallet'
            },
            {
                href: '/licenses',
                label: 'nav.licenses',
                icon: 'key'
            },
            {
                href: '/inventory',
                label: 'nav.inventory',
                icon: 'inbox',
                permission: 'inventory.fill',
                badge: 'inventory'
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
                href: '/admin/backups',
                label: 'nav.backups',
                icon: 'save',
                permission: 'backups.manage'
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
    const [rail, setRail] = useState(false);
    const [tree, setTree] = useState(null);
    useEffect(()=>{
        try {
            setRail(localStorage.getItem('bunyan_nav_rail') === '1');
        } catch (e) {}
    }, []);
    function toggleRail() {
        setRail((r)=>{
            try {
                localStorage.setItem('bunyan_nav_rail', r ? '0' : '1');
            } catch (e) {}
            return !r;
        });
    }
    const me = useFetch('/auth/me');
    // a department manager has no repository or governance: nothing to ask for
    const inbox = useFetch(me.data && me.data.permissions.includes('repo.read') ? '/governance/inbox' : null);
    // what waits for this person on a service: the number shows on the item of the menu (inventory requests, project requests)
    const invAttn = useFetch(me.data && me.data.permissions.some((p)=>p.startsWith('inventory.')) ? '/inventory/attention' : null);
    const reqAttn = useFetch(me.data ? '/requests/attention' : null);
    useEffect(()=>{
        if (!me.data) return;
        invAttn.reload();
        reqAttn.reload();
    }, [
        pathname
    ]);
    useEffect(()=>{
        const id = setInterval(()=>{
            invAttn.reload();
            reqAttn.reload();
        }, 60000);
        return ()=>clearInterval(id);
    }, []);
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
    const ra = reqAttn.data;
    const badges = {
        inventory: invAttn.data ? invAttn.data.count : 0,
        requests: ra ? (ra.awaitingAdvice?.count ?? 0) + (ra.autoRejected?.count ?? 0) + (ra.needsClarification?.count ?? 0) : 0
    };
    const bleed = BLEED.test(pathname);
    const matches = (item)=>item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + '/');
    // when two items match (for example /repository and /repository/quality), the most specific one is the active page
    const best = NAV.flatMap((s)=>s.items).filter(matches).sort((a, b)=>b.href.length - a.href.length)[0];
    const active = (item)=>item === best;
    const visible = NAV.filter((s)=>!s.permission || user.permissions.includes(s.permission)).map((s)=>({
            ...s,
            items: s.items.filter((i)=>!i.permission || user.permissions.includes(i.permission))
        })).filter((s)=>s.items.length);
    const current = visible.flatMap((s)=>s.items).find(active);
    const currentSection = visible.find((s)=>s.items.includes(current));
    const entries = visible.flatMap((s)=>s.items.map((i)=>({
            ...i,
            section: s.label
        }))).concat([
        {
            href: '/security',
            label: 'nav.mySecurity',
            icon: 'user',
            section: 'nav.sec.start'
        }
    ]);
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
        document.cookie = "bunyan_mode=".concat(next, "; path=/; max-age=31536000; samesite=lax");
    }
    var _parseName_title;
    return /*#__PURE__*/ _jsx(MeProvider, {
        me: user,
        children: /*#__PURE__*/ _jsxs(ToastProvider, {
            children: [
                /*#__PURE__*/ _jsxs("div", {
                    className: "shell",
                    "data-menu": open ? 'open' : 'closed',
                    "data-rail": rail,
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
                                            size: 42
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
                                /*#__PURE__*/ _jsx(NavTree, {
                                    sections: visible,
                                    active: active,
                                    approvals: approvals,
                                    badges: badges,
                                    pathname: pathname,
                                    rail: rail,
                                    t: t,
                                    onCollapseAll: setTree
                                }),
                                !rail && tree ? /*#__PURE__*/ _jsx("button", {
                                    type: "button",
                                    className: "nav-tool",
                                    onClick: tree.toggle,
                                    children: t(tree.allClosed ? 'nav.expandAll' : 'nav.collapseAll')
                                }) : null,
                                /*#__PURE__*/ _jsx("div", {
                                    className: "nav-spacer"
                                }),
                                /*#__PURE__*/ _jsx(Link, {
                                    href: "/security",
                                    className: "bunyan-nav",
                                    "aria-current": pathname.startsWith('/security') ? 'page' : undefined,
                                    children: /*#__PURE__*/ _jsxs("span", {
                                        className: "bunyan-nav-label",
                                        children: [
                                            /*#__PURE__*/ _jsx(Icon, {
                                                name: "user"
                                            }),
                                            /*#__PURE__*/ _jsx("span", {
                                                children: t('nav.mySecurity')
                                            })
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsxs("button", {
                                    type: "button",
                                    className: "bunyan-nav nav-rail-btn",
                                    onClick: toggleRail,
                                    "aria-pressed": rail,
                                    title: t(rail ? 'nav.expandSidebar' : 'nav.collapseSidebar'),
                                    children: [
                                        /*#__PURE__*/ _jsxs("span", {
                                            className: "bunyan-nav-label",
                                            children: [
                                                /*#__PURE__*/ _jsx(Icon, {
                                                    name: "panel"
                                                }),
                                                /*#__PURE__*/ _jsx("span", {
                                                    children: t(rail ? 'nav.expandSidebar' : 'nav.collapseSidebar')
                                                })
                                            ]
                                        })
                                    ]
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
                                /*#__PURE__*/ _jsxs("span", {
                                    className: "top-title",
                                    children: [
                                        currentSection ? /*#__PURE__*/ _jsxs("span", {
                                            className: "top-crumb hide-narrow",
                                            children: [
                                                t(currentSection.label),
                                                /*#__PURE__*/ _jsx("span", {
                                                    className: "crumb-sep",
                                                    "aria-hidden": "true",
                                                    children: "\u203A"
                                                })
                                            ]
                                        }) : null,
                                        current ? t(current.label) : t('app.name')
                                    ]
                                }),
                                /*#__PURE__*/ _jsx(CommandPalette, {
                                    entries: entries,
                                    t: t
                                }),
                                /*#__PURE__*/ _jsx("span", {
                                    className: "top-spacer"
                                }),
                                /*#__PURE__*/ _jsx("a", {
                                    className: "bunyan-btn",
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
                                            className: "bunyan-badge",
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
                                children: /*#__PURE__*/ _jsxs(CatalogProvider, {
                                    children: [
                                        bleed ? null : /*#__PURE__*/ _jsx(RequestAttention, {}),
                                        bleed || !user.permissions.some((p)=>p.startsWith('inventory.')) ? null : /*#__PURE__*/ _jsx(InventoryAttention, {}),
                                        children,
                                        bleed ? null : /*#__PURE__*/ _jsx(VersionFooter, {})
                                    ]
                                })
                            })
                        })
                    ]
                }),
                user.permissions.includes('repo.read') ? /*#__PURE__*/ _jsx(Assistant, {}) : null
            ]
        })
    });
}
