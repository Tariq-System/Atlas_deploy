// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useState } from 'react';
import { Badge, Empty, ErrorBox, Field, Icon, Loading, Metric, PageHead } from '@/components/ui';
import { YearRange, defaultRange } from '@/components/YearRange';
import { useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';
const pct = (part, whole)=>whole > 0 ? Math.round(part / whole * 100) : part > 0 ? 100 : 0;
function Bar(param) {
    let { value, tone } = param;
    return /*#__PURE__*/ _jsx("div", {
        className: "bar-track",
        role: "presentation",
        children: /*#__PURE__*/ _jsx("div", {
            className: "bar-fill",
            "data-tone": tone,
            style: {
                width: "".concat(Math.min(value, 100), "%")
            }
        })
    });
}
const tone = (use)=>use >= 100 ? 'danger' : use >= 80 ? 'warning' : undefined;
export default function BudgetPage() {
    var _timeline_data, _period_data;
    const { t, loc, locale, fmtNumber } = useI18n();
    const now = new Date().getFullYear();
    const [range, setRange] = useState(defaultRange());
    const [year, setYear] = useState(String(now));
    const [dept, setDept] = useState('');
    const period = useFetch("/budget/period?from=".concat(range.from, "&to=").concat(range.to));
    const detailYear = Number(year) >= range.from && Number(year) <= range.to ? year : String(range.from);
    // the cards and the department table show ONE fiscal year; the sum of several years is shown apart, under its own name
    const overview = useFetch("/budget/overview?year=".concat(detailYear));
    const timeline = useFetch("/budget/timeline?year=".concat(detailYear).concat(dept ? "&department=".concat(dept) : ''));
    const month = (m)=>new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : 'en-GB', {
            month: 'long'
        }).format(new Date(2000, m - 1, 1));
    var _timeline_data_months;
    const maxMonth = Math.max(1, ...((_timeline_data_months = (_timeline_data = timeline.data) === null || _timeline_data === void 0 ? void 0 : _timeline_data.months) !== null && _timeline_data_months !== void 0 ? _timeline_data_months : []).map((m)=>m.spent));
    const totals = overview.data?.totals;
    const periodTotals = (_period_data = period.data) === null || _period_data === void 0 ? void 0 : _period_data.totals;
    const q = "from=".concat(range.from, "&to=").concat(range.to);
    const yearsInRange = Array.from({
        length: range.to - range.from + 1
    }, (_, i)=>range.from + i);
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('nav.sec.departments'),
                title: t('budget.title'),
                lede: t('budget.lede'),
                actions: /*#__PURE__*/ _jsxs(_Fragment, {
                    children: [
                        /*#__PURE__*/ _jsxs("a", {
                            className: "bunyan-btn",
                            href: "/api/proxy/budget/report?type=budget&".concat(q),
                            children: [
                                /*#__PURE__*/ _jsx(Icon, {
                                    name: "download"
                                }),
                                " ",
                                t('budget.reportBudget')
                            ]
                        }),
                        /*#__PURE__*/ _jsxs("a", {
                            className: "bunyan-btn",
                            href: "/api/proxy/budget/report?type=projects&".concat(q),
                            children: [
                                /*#__PURE__*/ _jsx(Icon, {
                                    name: "download"
                                }),
                                " ",
                                t('budget.reportProjects')
                            ]
                        }),
                        /*#__PURE__*/ _jsx("button", {
                            type: "button",
                            className: "bunyan-btn",
                            onClick: ()=>window.print(),
                            children: t('budget.print')
                        })
                    ]
                })
            }),
            /*#__PURE__*/ _jsx(YearRange, {
                from: range.from,
                to: range.to,
                onChange: (from, to)=>setRange({
                        from,
                        to
                    })
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: period.error,
                onRetry: period.reload
            }),
            period.loading && !period.data ? /*#__PURE__*/ _jsx(Loading, {}) : null,
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: overview.error,
                onRetry: overview.reload
            }),
            /*#__PURE__*/ _jsx("div", {
                className: "year-range",
                children: /*#__PURE__*/ _jsx(Field, {
                    label: t('budget.viewYear'),
                    children: (id)=>/*#__PURE__*/ _jsx("select", {
                            id: id,
                            className: "field",
                            value: detailYear,
                            onChange: (e)=>setYear(e.target.value),
                            children: yearsInRange.map((y)=>/*#__PURE__*/ _jsx("option", {
                                    value: y,
                                    children: y
                                }, y))
                        })
                })
            }),
            totals ? /*#__PURE__*/ _jsxs("div", {
                className: "grid-3",
                style: {
                    marginBottom: 16
                },
                children: [
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('dept.budget'),
                        value: fmtNumber(totals.budget),
                        hint: t('budget.cardsFor', {
                            year: detailYear
                        })
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('budget.committed'),
                        value: fmtNumber(totals.committed),
                        hint: t('budget.committedHint')
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('budget.spent'),
                        value: fmtNumber(totals.spent),
                        hint: t('budget.spentHint')
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('dept.remaining'),
                        value: fmtNumber(totals.remaining),
                        hint: t('budget.remainingHint'),
                        tone: totals.remaining < 0 ? 'danger' : undefined
                    })
                ]
            }) : null,
            /*#__PURE__*/ _jsxs("details", {
                className: "small muted",
                style: {
                    marginBottom: 12
                },
                children: [
                    /*#__PURE__*/ _jsx("summary", {
                        children: t('budget.howTitle')
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        children: t('budget.howCalculated')
                    })
                ]
            }),
            /*#__PURE__*/ _jsx("h2", {
                children: t('budget.perYear')
            }),
            /*#__PURE__*/ _jsx("div", {
                className: "bunyan-surface",
                style: {
                    marginBottom: 20
                },
                children: period.data ? /*#__PURE__*/ _jsx("div", {
                    className: "table-scroll",
                    children: /*#__PURE__*/ _jsxs("table", {
                        className: "data-table",
                        children: [
                            /*#__PURE__*/ _jsx("caption", {
                                className: "sr-only",
                                children: t('budget.perYear')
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
                                            children: t('dept.budget')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('budget.committed')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('budget.spent')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('dept.remaining')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('budget.projects')
                                        }),
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "col",
                                            children: t('budget.utilization')
                                        })
                                    ]
                                })
                            }),
                            /*#__PURE__*/ _jsx("tbody", {
                                children: period.data.years.map((y)=>{
                                    const use = pct(y.committed, y.budget);
                                    return /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsxs("th", {
                                                scope: "row",
                                                children: [
                                                    y.year,
                                                    " ",
                                                    y.year === now ? /*#__PURE__*/ _jsx(Badge, {
                                                        tone: "accent",
                                                        children: t('budget.current')
                                                    }) : null
                                                ]
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: fmtNumber(y.budget)
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: fmtNumber(y.committed)
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: fmtNumber(y.spent)
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: y.remaining < 0 ? /*#__PURE__*/ _jsx(Badge, {
                                                    tone: "danger",
                                                    children: fmtNumber(y.remaining)
                                                }) : fmtNumber(y.remaining)
                                            }),
                                            /*#__PURE__*/ _jsx("td", {
                                                children: fmtNumber(y.projects)
                                            }),
                                            /*#__PURE__*/ _jsxs("td", {
                                                style: {
                                                    minWidth: 140
                                                },
                                                children: [
                                                    /*#__PURE__*/ _jsx(Bar, {
                                                        value: use,
                                                        tone: tone(use)
                                                    }),
                                                    /*#__PURE__*/ _jsxs("span", {
                                                        className: "small muted",
                                                        children: [
                                                            use,
                                                            "%"
                                                        ]
                                                    })
                                                ]
                                            })
                                        ]
                                    }, y.year);
                                })
                            }),
                            periodTotals ? /*#__PURE__*/ _jsx("tfoot", {
                                children: /*#__PURE__*/ _jsxs("tr", {
                                    children: [
                                        /*#__PURE__*/ _jsx("th", {
                                            scope: "row",
                                            children: t('budget.periodRow', {
                                                from: range.from,
                                                to: range.to
                                            })
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: fmtNumber(periodTotals.budget)
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: fmtNumber(periodTotals.committed)
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: fmtNumber(periodTotals.spent)
                                        }),
                                        /*#__PURE__*/ _jsx("td", {
                                            children: fmtNumber(periodTotals.remaining)
                                        }),
                                        /*#__PURE__*/ _jsx("td", {}),
                                        /*#__PURE__*/ _jsx("td", {})
                                    ]
                                })
                            }) : null
                        ]
                    })
                }) : null
            }),
            /*#__PURE__*/ _jsx("h2", {
                children: t('budget.perDepartment', {
                    year: detailYear
                })
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface",
                style: {
                    marginBottom: 20
                },
                children: [
                    overview.data && overview.data.rows.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('dept.empty')
                    }) : null,
                    overview.data && overview.data.rows.length > 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('budget.perDepartment')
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
                                                children: t('dept.budget')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('budget.committed')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('budget.spent')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('dept.remaining')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('budget.utilization')
                                            })
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsx("tbody", {
                                    children: overview.data.rows.map((r)=>{
                                        // a unit with units below it shows the total of its whole branch (the corporation shows all the departments)
                                        const v = r.hasChildren ? { budget: r.rollupBudget, committed: r.rollupCommitted, spent: r.rollupSpent, remaining: r.rollupRemaining } : r;
                                        const use = pct(v.committed, v.budget);
                                        return /*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        /*#__PURE__*/ _jsx(Link, {
                                                            href: "/departments/".concat(r.id),
                                                            children: loc(r.nameEn, r.nameAr)
                                                        }),
                                                        r.hasChildren ? /*#__PURE__*/ _jsx("div", {
                                                            className: "small muted",
                                                            children: t('dept.rollupNote', {
                                                                n: r.branchUnits
                                                            })
                                                        }) : null
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtNumber(v.budget)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtNumber(v.committed)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtNumber(v.spent)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: r.remaining < 0 ? /*#__PURE__*/ _jsx(Badge, {
                                                        tone: "danger",
                                                        children: fmtNumber(r.remaining)
                                                    }) : fmtNumber(r.remaining)
                                                }),
                                                /*#__PURE__*/ _jsxs("td", {
                                                    style: {
                                                        minWidth: 140
                                                    },
                                                    children: [
                                                        /*#__PURE__*/ _jsx(Bar, {
                                                            value: use,
                                                            tone: tone(use)
                                                        }),
                                                        /*#__PURE__*/ _jsxs("span", {
                                                            className: "small muted",
                                                            children: [
                                                                use,
                                                                "%"
                                                            ]
                                                        })
                                                    ]
                                                })
                                            ]
                                        }, r.id);
                                    })
                                })
                            ]
                        })
                    }) : null
                ]
            }),
            /*#__PURE__*/ _jsx("h2", {
                children: t('budget.timeline')
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "year-range",
                children: [
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('budget.year'),
                        children: (id)=>/*#__PURE__*/ _jsx("select", {
                                id: id,
                                className: "field",
                                value: detailYear,
                                onChange: (e)=>setYear(e.target.value),
                                children: yearsInRange.map((y)=>/*#__PURE__*/ _jsx("option", {
                                        value: y,
                                        children: y
                                    }, y))
                            })
                    }),
                    /*#__PURE__*/ _jsx(Field, {
                        label: t('req.department'),
                        children: (id)=>{
                            var _period_data;
                            var _period_data_departments;
                            return /*#__PURE__*/ _jsxs("select", {
                                id: id,
                                className: "field",
                                value: dept,
                                onChange: (e)=>setDept(e.target.value),
                                children: [
                                    /*#__PURE__*/ _jsx("option", {
                                        value: "",
                                        children: t('budget.totals')
                                    }),
                                    ((_period_data_departments = (_period_data = period.data) === null || _period_data === void 0 ? void 0 : _period_data.departments) !== null && _period_data_departments !== void 0 ? _period_data_departments : []).map((r)=>/*#__PURE__*/ _jsx("option", {
                                            value: r.id,
                                            children: loc(r.nameEn, r.nameAr)
                                        }, r.id))
                                ]
                            });
                        }
                    })
                ]
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: timeline.error,
                onRetry: timeline.reload
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface",
                children: [
                    timeline.data && timeline.data.spent === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('budget.empty')
                    }) : null,
                    timeline.data && timeline.data.spent > 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('budget.timeline')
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
                                                children: t('budget.spent')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('budget.cumulative')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: /*#__PURE__*/ _jsx("span", {
                                                    className: "sr-only",
                                                    children: t('budget.utilization')
                                                })
                                            })
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsx("tbody", {
                                    children: timeline.data.months.map((m)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: month(m.month)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: m.payments ? fmtNumber(m.payments) : /*#__PURE__*/ _jsx("span", {
                                                        className: "muted",
                                                        children: "—"
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: m.spent ? fmtNumber(m.spent) : /*#__PURE__*/ _jsx("span", {
                                                        className: "muted",
                                                        children: "—"
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtNumber(m.cumulative)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    style: {
                                                        minWidth: 160
                                                    },
                                                    children: /*#__PURE__*/ _jsx(Bar, {
                                                        value: m.spent / maxMonth * 100
                                                    })
                                                })
                                            ]
                                        }, m.month))
                                })
                            ]
                        })
                    }) : null
                ]
            }),
            /*#__PURE__*/ _jsx("p", {
                className: "small muted",
                style: {
                    marginTop: 12
                },
                children: t('budget.reportHelp')
            })
        ]
    });
}
