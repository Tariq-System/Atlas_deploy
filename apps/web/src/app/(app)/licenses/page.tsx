// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, Icon, Loading, Metric, PageHead, Tabs, useErrorToast, useToast } from '@/components/ui';
import { YearRange, defaultRange } from '@/components/YearRange';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { MoneyInput } from '@/components/MoneyInput';
import { useI18n } from '@/i18n';
const KINDS = [
    'license',
    'subscription',
    'support',
    'certificate',
    'domain'
];
const ASSETS = [
    'server',
    'application',
    'database',
    'other'
];
const CYCLES = [
    'one_time',
    'monthly',
    'quarterly',
    'yearly'
];
const TONE = {
    ok: 'success',
    warning: 'warning',
    critical: 'danger',
    expired: 'danger',
    none: undefined
};
const EMPTY = {
    name: '',
    vendor: '',
    kind: 'license',
    assetType: 'application',
    departmentId: '',
    licenseKey: '',
    seats: '',
    cost: '0',
    billingCycle: 'yearly',
    startDate: '',
    expiryDate: '',
    nextPaymentDate: '',
    autoRenew: false,
    notes: '',
    hasKey: false
};
export default function LicensesPage() {
    var _forecast_data, _depts_data, _list_data;
    const { t, loc, locale, fmtNumber, fmtDate } = useI18n();
    const { me, can } = useMe();
    const { toast } = useToast();
    const onError = useErrorToast();
    const [filter, setFilter] = useState('all');
    const list = useFetch("/licenses?filter=".concat(filter));
    const depts = useFetch('/departments');
    const now = new Date().getFullYear();
    const [range, setRange] = useState(defaultRange());
    const [detail, setDetail] = useState(String(now));
    const forecast = useFetch("/licenses/forecast?from=".concat(range.from, "&to=").concat(range.to));
    const detailYear = Number(detail) >= range.from && Number(detail) <= range.to ? detail : String(range.from);
    const detailData = (_forecast_data = forecast.data) === null || _forecast_data === void 0 ? void 0 : _forecast_data.years.find((y)=>String(y.year) === detailYear);
    const rq = "from=".concat(range.from, "&to=").concat(range.to);
    const [form, setForm] = useState(null);
    const [shown, setShown] = useState(null);
    var _depts_data_rows;
    // the administrator chooses any department or the whole organization; a manager chooses among the departments he or she manages
    const choices = ((_depts_data_rows = (_depts_data = depts.data) === null || _depts_data === void 0 ? void 0 : _depts_data.rows) !== null && _depts_data_rows !== void 0 ? _depts_data_rows : []).filter((d)=>can('dept.manage') || d.managerId === me.id);
    const canCreate = can('dept.manage') || choices.length > 0;
    const month = (m)=>new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : 'en-GB', {
            month: 'long'
        }).format(new Date(2000, m - 1, 1));
    const set = (patch)=>setForm((f)=>f ? {
                ...f,
                ...patch
            } : f);
    function when(days) {
        if (days === null) return '';
        if (days === 0) return t('lic.today');
        return days > 0 ? t('lic.daysLeft', {
            n: fmtNumber(days)
        }) : t('lic.daysAgo', {
            n: fmtNumber(-days)
        });
    }
    function edit(l) {
        var _l_vendor, _l_departmentId, _l_startDate, _l_expiryDate, _l_nextPaymentDate, _l_notes;
        setForm({
            id: l.id,
            name: l.name,
            vendor: (_l_vendor = l.vendor) !== null && _l_vendor !== void 0 ? _l_vendor : '',
            kind: l.kind,
            assetType: l.assetType,
            departmentId: (_l_departmentId = l.departmentId) !== null && _l_departmentId !== void 0 ? _l_departmentId : '',
            licenseKey: '',
            seats: l.seats === null ? '' : String(l.seats),
            cost: String(l.cost),
            billingCycle: l.billingCycle,
            startDate: (_l_startDate = l.startDate) !== null && _l_startDate !== void 0 ? _l_startDate : '',
            expiryDate: (_l_expiryDate = l.expiryDate) !== null && _l_expiryDate !== void 0 ? _l_expiryDate : '',
            nextPaymentDate: (_l_nextPaymentDate = l.nextPaymentDate) !== null && _l_nextPaymentDate !== void 0 ? _l_nextPaymentDate : '',
            autoRenew: l.autoRenew,
            notes: (_l_notes = l.notes) !== null && _l_notes !== void 0 ? _l_notes : '',
            hasKey: l.hasKey
        });
    }
    async function save(e) {
        e.preventDefault();
        if (!form) return;
        const body = {
            name: form.name,
            vendor: form.vendor,
            kind: form.kind,
            assetType: form.assetType,
            departmentId: form.departmentId || null,
            seats: form.seats === '' ? null : Number(form.seats),
            cost: Number(form.cost || 0),
            billingCycle: form.billingCycle,
            startDate: form.startDate || null,
            expiryDate: form.expiryDate || null,
            nextPaymentDate: form.nextPaymentDate || null,
            autoRenew: form.autoRenew,
            notes: form.notes
        };
        if (form.licenseKey.trim()) body.licenseKey = form.licenseKey;
        try {
            if (form.id) await api("/licenses/".concat(form.id), {
                method: 'PUT',
                body
            });
            else await api('/licenses', {
                method: 'POST',
                body
            });
            toast(t('lic.saved'));
            setForm(null);
            list.reload();
            forecast.reload();
        } catch (err) {
            onError(err);
        }
    }
    async function remove() {
        if (!(form === null || form === void 0 ? void 0 : form.id) || !window.confirm(t('lic.confirmDelete'))) return;
        try {
            await api("/licenses/".concat(form.id), {
                method: 'DELETE'
            });
            toast(t('lic.deleted'));
            setForm(null);
            list.reload();
            forecast.reload();
        } catch (err) {
            onError(err);
        }
    }
    async function reveal(l) {
        try {
            const r = await api("/licenses/".concat(l.id, "/key"));
            setShown({
                name: l.name,
                key: r.key
            });
        } catch (err) {
            onError(err);
        }
    }
    const s = (_list_data = list.data) === null || _list_data === void 0 ? void 0 : _list_data.summary;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.departments'),
                title: t('lic.title'),
                lede: t('lic.lede'),
                actions: canCreate ? /*#__PURE__*/ _jsxs(Button, {
                    variant: "primary",
                    onClick: ()=>{
                        var _choices_;
                        var _choices__id;
                        return setForm({
                            ...EMPTY,
                            departmentId: can('dept.manage') ? '' : (_choices__id = (_choices_ = choices[0]) === null || _choices_ === void 0 ? void 0 : _choices_.id) !== null && _choices__id !== void 0 ? _choices__id : ''
                        });
                    },
                    children: [
                        /*#__PURE__*/ _jsx(Icon, {
                            name: "plus"
                        }),
                        " ",
                        t('lic.new')
                    ]
                }) : null
            }),
            s ? /*#__PURE__*/ _jsxs("div", {
                className: "grid-3",
                style: {
                    marginBottom: 16
                },
                children: [
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('lic.sum.total'),
                        value: fmtNumber(s.total)
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('lic.sum.totalCost'),
                        value: fmtNumber(s.totalCost)
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('lic.sum.expired'),
                        value: fmtNumber(s.expired),
                        tone: s.expired ? 'danger' : undefined
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('lic.sum.within30'),
                        value: fmtNumber(s.within30),
                        tone: s.within30 ? 'warning' : undefined
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('lic.sum.within90'),
                        value: fmtNumber(s.within90)
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('lic.sum.payments'),
                        value: fmtNumber(s.paymentsWithin30)
                    })
                ]
            }) : null,
            /*#__PURE__*/ _jsx("p", {
                className: "banner",
                "data-tone": "info",
                children: t('lic.alertNote')
            }),
            /*#__PURE__*/ _jsx(Tabs, {
                label: t('lic.title'),
                value: filter,
                onChange: setFilter,
                tabs: [
                    {
                        key: 'all',
                        label: t('lic.filter.all')
                    },
                    {
                        key: 'attention',
                        label: t('lic.filter.attention')
                    }
                ]
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: list.error,
                onRetry: list.reload
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface",
                style: {
                    marginBottom: 24
                },
                children: [
                    list.loading && !list.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
                    list.data && list.data.rows.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('lic.empty')
                    }) : null,
                    list.data && list.data.rows.length > 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('lic.title')
                                }),
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('lic.name')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('lic.asset')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('lic.department')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('lic.expiry')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('lic.nextPayment')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('lic.totalCost')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('lic.key')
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
                                    children: list.data.rows.map((l)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        /*#__PURE__*/ _jsx("strong", {
                                                            children: l.name
                                                        }),
                                                        /*#__PURE__*/ _jsxs("div", {
                                                            className: "small muted",
                                                            children: [
                                                                t("lic.kind.".concat(l.kind)),
                                                                l.vendor ? " \xb7 ".concat(l.vendor) : '',
                                                                l.seats !== null ? " \xb7 ".concat(fmtNumber(l.seats)) : ''
                                                            ]
                                                        })
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: t("lic.asset.".concat(l.assetType))
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: l.departmentId ? loc(l.departmentNameEn, l.departmentNameAr) : /*#__PURE__*/ _jsx("span", {
                                                        className: "muted",
                                                        children: t('lic.orgWide')
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        l.expiryDate ? fmtDate(l.expiryDate) : /*#__PURE__*/ _jsx("span", {
                                                            className: "muted",
                                                            children: "—"
                                                        }),
                                                        ' ',
                                                        /*#__PURE__*/ _jsx(Badge, {
                                                            tone: TONE[l.expiryStatus],
                                                            children: t("lic.status.".concat(l.expiryStatus))
                                                        }),
                                                        /*#__PURE__*/ _jsx("div", {
                                                            className: "small muted",
                                                            children: when(l.daysToExpiry)
                                                        })
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        l.nextPaymentDate ? fmtDate(l.nextPaymentDate) : /*#__PURE__*/ _jsx("span", {
                                                            className: "muted",
                                                            children: "—"
                                                        }),
                                                        /*#__PURE__*/ _jsxs("div", {
                                                            className: "small muted",
                                                            children: [
                                                                t("lic.cycle.".concat(l.billingCycle)),
                                                                l.daysToPayment !== null ? " \xb7 ".concat(when(l.daysToPayment)) : ''
                                                            ]
                                                        })
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        /*#__PURE__*/ _jsx("strong", {
                                                            children: fmtNumber(l.totalCost)
                                                        }),
                                                        /*#__PURE__*/ _jsx("div", {
                                                            className: "small muted",
                                                            children: t('lic.totalFormula', {
                                                                seats: fmtNumber(l.seats !== null ? l.seats : 1),
                                                                cost: fmtNumber(l.cost)
                                                            })
                                                        })
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: l.hasKey ? /*#__PURE__*/ _jsxs(_Fragment, {
                                                        children: [
                                                            /*#__PURE__*/ _jsx("span", {
                                                                className: "mono",
                                                                dir: "ltr",
                                                                children: l.keyHint
                                                            }),
                                                            ' ',
                                                            l.canManage ? /*#__PURE__*/ _jsxs(Button, {
                                                                size: "sm",
                                                                onClick: ()=>reveal(l),
                                                                children: [
                                                                    /*#__PURE__*/ _jsx(Icon, {
                                                                        name: "eye"
                                                                    }),
                                                                    " ",
                                                                    t('lic.keyShow')
                                                                ]
                                                            }) : null
                                                        ]
                                                    }) : /*#__PURE__*/ _jsx("span", {
                                                        className: "muted",
                                                        children: t('lic.keyNone')
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: l.canManage ? /*#__PURE__*/ _jsxs(Button, {
                                                        size: "sm",
                                                        onClick: ()=>edit(l),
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
                                        }, l.id))
                                })
                            ]
                        })
                    }) : null
                ]
            }),
            /*#__PURE__*/ _jsx("h2", {
                children: t('lic.forecast')
            }),
            /*#__PURE__*/ _jsx("p", {
                className: "small muted",
                children: t('lic.forecastLede')
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "row",
                style: {
                    marginBottom: 12
                },
                children: [
                    /*#__PURE__*/ _jsxs("a", {
                        className: "bunyan-btn",
                        href: "/api/proxy/licenses/report?type=list",
                        children: [
                            /*#__PURE__*/ _jsx(Icon, {
                                name: "download"
                            }),
                            " ",
                            t('lic.reportList')
                        ]
                    }),
                    /*#__PURE__*/ _jsxs("a", {
                        className: "bunyan-btn",
                        href: "/api/proxy/licenses/report?type=forecast&".concat(rq),
                        children: [
                            /*#__PURE__*/ _jsx(Icon, {
                                name: "download"
                            }),
                            " ",
                            t('lic.reportForecast')
                        ]
                    }),
                    /*#__PURE__*/ _jsx("button", {
                        type: "button",
                        className: "bunyan-btn",
                        onClick: ()=>window.print(),
                        children: t('budget.print')
                    })
                ]
            }),
            /*#__PURE__*/ _jsx(YearRange, {
                from: range.from,
                to: range.to,
                onChange: (from, to)=>setRange({
                        from,
                        to
                    })
            }),
            /*#__PURE__*/ _jsx("h3", {
                children: t('lic.perYear')
            }),
            /*#__PURE__*/ _jsx("div", {
                className: "bunyan-surface",
                style: {
                    marginBottom: 16
                },
                children: forecast.data ? /*#__PURE__*/ _jsx("div", {
                    className: "table-scroll",
                    children: /*#__PURE__*/ _jsxs("table", {
                        className: "data-table",
                        children: [
                            /*#__PURE__*/ _jsx("caption", {
                                className: "sr-only",
                                children: t('lic.perYear')
                            }),
                            /*#__PURE__*/ _jsx("thead", {
                                children: /*#__PURE__*/ _jsxs("tr", {
                                    children: [
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('budget.year')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('budget.payments')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('req.amount')
                                        })
                                    ]
                                })
                            }),
                            /*#__PURE__*/ _jsxs("tbody", {
                                children: [
                                    forecast.data.years.map((y)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsx("th", {
                                                    scope: "row",
                                                    children: y.year
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: y.payments ? fmtNumber(y.payments) : /*#__PURE__*/ _jsx("span", {
                                                        className: "muted",
                                                        children: "—"
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: y.total ? fmtNumber(y.total) : /*#__PURE__*/ _jsx("span", {
                                                        className: "muted",
                                                        children: "—"
                                                    })
                                                })
                                            ]
                                        }, y.year)),
                                    /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "row",
                                                children: t('lic.forecastTotal')
                                            }),
                                            /*#__PURE__*/ _jsx("td", {}),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: /*#__PURE__*/ _jsx("strong", {
                                                    children: fmtNumber(forecast.data.total)
                                                })
                                            })
                                        ]
                                    })
                                ]
                            })
                        ]
                    })
                }) : null
            }),
            /*#__PURE__*/ _jsx("div", {
                className: "year-range",
                children: /*#__PURE__*/ _jsx(Field, {
                    label: t('lic.monthDetail'),
                    children: (id)=>/*#__PURE__*/ _jsx("select", {
                            id: id,
                            className: "field",
                            value: detailYear,
                            onChange: (e)=>setDetail(e.target.value),
                            children: Array.from({
                                length: range.to - range.from + 1
                            }, (_, i)=>range.from + i).map((y)=>/*#__PURE__*/ _jsx("option", {
                                    value: y,
                                    children: y
                                }, y))
                        })
                })
            }),
            /*#__PURE__*/ _jsx("div", {
                className: "bunyan-surface",
                children: detailData ? /*#__PURE__*/ _jsx("div", {
                    className: "table-scroll",
                    children: /*#__PURE__*/ _jsxs("table", {
                        className: "data-table",
                        children: [
                            /*#__PURE__*/ _jsx("caption", {
                                className: "sr-only",
                                children: t('lic.monthDetail')
                            }),
                            /*#__PURE__*/ _jsx("thead", {
                                children: /*#__PURE__*/ _jsxs("tr", {
                                    children: [
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('budget.month')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('budget.payments')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('req.amount')
                                        })
                                    ]
                                })
                            }),
                            /*#__PURE__*/ _jsx("tbody", {
                                children: detailData.months.map((m)=>/*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("td", {
                                                children: month(m.month)
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                className: "small",
                                                children: m.payments.length ? m.payments.map((x)=>x.name).join('، ') : /*#__PURE__*/ _jsx("span", {
                                                    className: "muted",
                                                    children: "—"
                                                })
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: m.amount ? fmtNumber(m.amount) : /*#__PURE__*/ _jsx("span", {
                                                    className: "muted",
                                                    children: "—"
                                                })
                                            })
                                        ]
                                    }, m.month))
                            })
                        ]
                    })
                }) : null
            }),
            form ? /*#__PURE__*/ _jsx(Dialog, {
                title: form.id ? t('lic.edit') : t('lic.new'),
                onClose: ()=>setForm(null),
                wide: true,
                actions: /*#__PURE__*/ _jsxs(_Fragment, {
                    children: [
                        form.id ? /*#__PURE__*/ _jsxs(Button, {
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
                            form: "license-form",
                            className: "bunyan-btn",
                            "data-variant": "primary",
                            disabled: !form.name.trim(),
                            children: t('common.save')
                        })
                    ]
                }),
                children: /*#__PURE__*/ _jsxs("form", {
                    id: "license-form",
                    className: "stack",
                    onSubmit: save,
                    noValidate: true,
                    autoComplete: "off",
                    children: [
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('lic.name'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    value: form.name,
                                    maxLength: 200,
                                    onChange: (e)=>set({
                                            name: e.target.value
                                        })
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('lic.vendor'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    value: form.vendor,
                                    maxLength: 200,
                                    onChange: (e)=>set({
                                            vendor: e.target.value
                                        })
                                })
                        }),
                        /*#__PURE__*/ _jsxs("div", {
                            className: "grid-2",
                            children: [
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('lic.kind'),
                                    children: (id)=>/*#__PURE__*/ _jsx("select", {
                                            id: id,
                                            className: "field",
                                            value: form.kind,
                                            onChange: (e)=>set({
                                                    kind: e.target.value
                                                }),
                                            children: KINDS.map((k)=>/*#__PURE__*/ _jsx("option", {
                                                    value: k,
                                                    children: t("lic.kind.".concat(k))
                                                }, k))
                                        })
                                }),
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('lic.asset'),
                                    children: (id)=>/*#__PURE__*/ _jsx("select", {
                                            id: id,
                                            className: "field",
                                            value: form.assetType,
                                            onChange: (e)=>set({
                                                    assetType: e.target.value
                                                }),
                                            children: ASSETS.map((k)=>/*#__PURE__*/ _jsx("option", {
                                                    value: k,
                                                    children: t("lic.asset.".concat(k))
                                                }, k))
                                        })
                                })
                            ]
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('lic.department'),
                            children: (id)=>/*#__PURE__*/ _jsxs("select", {
                                    id: id,
                                    className: "field",
                                    value: form.departmentId,
                                    onChange: (e)=>set({
                                            departmentId: e.target.value
                                        }),
                                    children: [
                                        can('dept.manage') ? /*#__PURE__*/ _jsx("option", {
                                            value: "",
                                            children: t('lic.orgWide')
                                        }) : null,
                                        choices.map((d)=>/*#__PURE__*/ _jsx("option", {
                                                value: d.id,
                                                children: loc(d.nameEn, d.nameAr)
                                            }, d.id))
                                    ]
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('lic.key'),
                            hint: form.hasKey ? "".concat(t('lic.keyKeep'), " ").concat(t('lic.keyHint')) : t('lic.keyHint'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field mono",
                                    dir: "ltr",
                                    value: form.licenseKey,
                                    maxLength: 500,
                                    autoComplete: "off",
                                    onChange: (e)=>set({
                                            licenseKey: e.target.value
                                        })
                                })
                        }),
                        /*#__PURE__*/ _jsxs("div", {
                            className: "grid-2",
                            children: [
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('lic.seats'),
                                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                                            id: id,
                                            className: "field",
                                            type: "number",
                                            min: 0,
                                            value: form.seats,
                                            onChange: (e)=>set({
                                                    seats: e.target.value
                                                })
                                        })
                                }),
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('lic.cost'),
                                    children: (id)=>/*#__PURE__*/ _jsx(MoneyInput, {
                                            id: id,
                                            value: form.cost,
                                            onChange: (v)=>set({
                                                    cost: v
                                                })
                                        })
                                })
                            ]
                        }),
                        /*#__PURE__*/ _jsx("p", {
                            className: "small muted",
                            children: t('lic.totalLive', {
                                total: fmtNumber(Math.round((form.seats === '' ? 1 : Number(form.seats) || 0) * (Number(form.cost) || 0) * 100) / 100)
                            })
                        }),
                        /*#__PURE__*/ _jsxs("div", {
                            className: "grid-2",
                            children: [
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('lic.cycle'),
                                    children: (id)=>/*#__PURE__*/ _jsx("select", {
                                            id: id,
                                            className: "field",
                                            value: form.billingCycle,
                                            onChange: (e)=>set({
                                                    billingCycle: e.target.value
                                                }),
                                            children: CYCLES.map((k)=>/*#__PURE__*/ _jsx("option", {
                                                    value: k,
                                                    children: t("lic.cycle.".concat(k))
                                                }, k))
                                        })
                                }),
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('lic.nextPayment'),
                                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                                            id: id,
                                            className: "field",
                                            type: "date",
                                            value: form.nextPaymentDate,
                                            onChange: (e)=>set({
                                                    nextPaymentDate: e.target.value
                                                })
                                        })
                                })
                            ]
                        }),
                        /*#__PURE__*/ _jsxs("div", {
                            className: "grid-2",
                            children: [
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('lic.start'),
                                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                                            id: id,
                                            className: "field",
                                            type: "date",
                                            value: form.startDate,
                                            onChange: (e)=>set({
                                                    startDate: e.target.value
                                                })
                                        })
                                }),
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('lic.expiry'),
                                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                                            id: id,
                                            className: "field",
                                            type: "date",
                                            value: form.expiryDate,
                                            onChange: (e)=>set({
                                                    expiryDate: e.target.value
                                                })
                                        })
                                })
                            ]
                        }),
                        /*#__PURE__*/ _jsxs("label", {
                            className: "check",
                            children: [
                                /*#__PURE__*/ _jsx("input", {
                                    type: "checkbox",
                                    checked: form.autoRenew,
                                    onChange: (e)=>set({
                                            autoRenew: e.target.checked
                                        })
                                }),
                                t('lic.autoRenew')
                            ]
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('lic.notes'),
                            children: (id)=>/*#__PURE__*/ _jsx("textarea", {
                                    id: id,
                                    className: "field",
                                    rows: 2,
                                    maxLength: 1000,
                                    value: form.notes,
                                    onChange: (e)=>set({
                                            notes: e.target.value
                                        })
                                })
                        })
                    ]
                })
            }) : null,
            shown ? /*#__PURE__*/ _jsxs(Dialog, {
                title: "".concat(t('lic.key'), " \xb7 ").concat(shown.name),
                onClose: ()=>setShown(null),
                children: [
                    /*#__PURE__*/ _jsx("p", {
                        className: "mono",
                        dir: "ltr",
                        style: {
                            overflowWrap: 'anywhere',
                            fontSize: 15
                        },
                        children: shown.key
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "small muted",
                        children: t('lic.keyHint')
                    })
                ]
            }) : null
        ]
    });
}
