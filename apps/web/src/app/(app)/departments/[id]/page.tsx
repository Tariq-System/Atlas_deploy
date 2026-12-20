// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge, Button, Dialog, Empty, ErrorBox, Field, LimitNote, Icon, Loading, Metric, PageHead, useErrorToast, useToast } from '@/components/ui';
import { Person } from '@/components/common';
import { RequestStatus } from '@/components/RequestBits';
import { DelegatesCard } from '@/components/DelegatesCard';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { Collapsible } from '@/components/Collapsible';
import { MoneyInput } from '@/components/MoneyInput';
import { VoiceInput } from '@/components/VoiceInput';
import { useI18n } from '@/i18n';
export default function DepartmentPage() {
    const { id } = useParams();
    const { t, loc, fmtNumber, fmtDate } = useI18n();
    const router = useRouter();
    const { toast } = useToast();
    const onError = useErrorToast();
    const dept = useFetch("/departments/".concat(id));
    const reqs = useFetch("/requests?scope=all&department=".concat(id));
    const budgets = useFetch("/departments/".concat(id, "/budgets"));
    const { can } = useMe();
    const [yearEdit, setYearEdit] = useState(null);
    const [years, setYears] = useState('1');
    const [startYear, setStartYear] = useState(String(new Date().getFullYear()));
    const [scope, setScope] = useState('');
    const [directions, setDirections] = useState('');
    const [characteristics, setCharacteristics] = useState('');
    const [deptDesc, setDeptDesc] = useState('');
    const [source, setSource] = useState('manual');
    const [busy, setBusy] = useState(false);
    const [drafted, setDrafted] = useState(false);
    const [creating, setCreating] = useState(false);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    // the voice button shows only when the speech service is connected
    const stt = useFetch('/smart-create/status');
    const [amount, setAmount] = useState('');
    const d = dept.data;
    const search = useSearchParams();
    useEffect(()=>{
        // the New request button of the requests page opens this department with the form ready
        if (d && search.get('new') && d.canRequest && d.hasProfile) setCreating(true);
    }, [
        d
    ]);
    useEffect(()=>{
        if (!d) return;
        var _d_scope;
        setScope((_d_scope = d.scope) !== null && _d_scope !== void 0 ? _d_scope : '');
        var _d_directions;
        setDirections((_d_directions = d.directions) !== null && _d_directions !== void 0 ? _d_directions : '');
        setDeptDesc(d.description ?? '');
        var _d_characteristics;
        setCharacteristics((_d_characteristics = d.characteristics) !== null && _d_characteristics !== void 0 ? _d_characteristics : '');
    }, [
        d
    ]);
    if (dept.loading && !d) return /*#__PURE__*/ _jsx(Loading, {});
    if (dept.error) return /*#__PURE__*/ _jsx(ErrorBox, {
        error: dept.error,
        onRetry: dept.reload
    });
    if (!d) return null;
    async function analyze() {
        setBusy(true);
        try {
            const draft = await api("/departments/".concat(id, "/profile/analyze"), {
                method: 'POST',
                body: {
                    text: deptDesc
                }
            });
            setScope(draft.scope);
            setDirections(draft.directions);
            setCharacteristics(draft.characteristics);
            setSource('ai');
            setDrafted(true);
        } catch (e) {
            onError(e);
        } finally{
            setBusy(false);
        }
    }
    async function saveProfile(e) {
        e.preventDefault();
        try {
            await api("/departments/".concat(id, "/profile"), {
                method: 'PUT',
                body: {
                    scope,
                    directions,
                    characteristics,
                    description: deptDesc,
                    source
                }
            });
            toast(t('dept.profileSaved'));
            setDrafted(false);
            dept.reload();
        } catch (err) {
            onError(err);
        }
    }
    async function saveYear(e) {
        e.preventDefault();
        if (!yearEdit) return;
        try {
            await api("/departments/".concat(id, "/budgets/").concat(yearEdit.year), {
                method: 'PUT',
                body: {
                    amount: Number(yearEdit.amount)
                }
            });
            toast(t('budget.yearSaved'));
            setYearEdit(null);
            budgets.reload();
            dept.reload();
        } catch (err) {
            onError(err);
        }
    }
    async function clearYear(year) {
        try {
            await api("/departments/".concat(id, "/budgets/").concat(year), {
                method: 'DELETE'
            });
            toast(t('budget.yearSaved'));
            budgets.reload();
            dept.reload();
        } catch (err) {
            onError(err);
        }
    }
    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        try {
            const r = await api("/departments/".concat(id, "/requests"), {
                method: 'POST',
                body: {
                    title,
                    description,
                    amount: Number(amount),
                    years: Number(years),
                    startYear: Number(startYear)
                }
            });
            toast(r.status === 'approved' ? t('req.approvedMsg') : r.status === 'consult' ? t('req.forwardedMsg') : t('req.rejectedMsg'));
            router.push("/requests/".concat(r.id));
        } catch (err) {
            onError(err);
        } finally{
            setBusy(false);
        }
    }
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('dept.title'),
                title: loc(d.nameEn, d.nameAr),
                actions: d.canRequest ? /*#__PURE__*/ _jsxs(Button, {
                    variant: "primary",
                    onClick: ()=>setCreating(true),
                    disabled: !d.hasProfile,
                    title: d.hasProfile ? undefined : t('dept.profileNeeded'),
                    children: [
                        /*#__PURE__*/ _jsx(Icon, {
                            name: "plus"
                        }),
                        " ",
                        t('dept.newRequest')
                    ]
                }) : null
            }),
            /*#__PURE__*/ _jsx(DelegatesCard, {
                departmentId: id,
                delegates: d.delegates || [],
                canSet: !!d.canSetDelegates,
                managerId: d.managerId,
                onChanged: dept.reload
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "grid-3",
                style: {
                    marginBottom: 16
                },
                children: [
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('dept.budget'),
                        value: fmtNumber(d.hasChildren ? d.rollupBudget : d.budget),
                        hint: d.hasChildren ? t('budget.fiscalYear', {
                            year: d.fiscalYear
                        }) + ' · ' + t('dept.rollupNote', {
                            n: d.branchUnits
                        }) : t('budget.fiscalYear', {
                            year: d.fiscalYear
                        })
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('dept.remaining'),
                        value: fmtNumber(d.hasChildren ? d.rollupRemaining : d.remaining),
                        tone: (d.hasChildren ? d.rollupRemaining : d.remaining) <= 0 ? 'danger' : undefined
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "bunyan-surface",
                        style: {
                            padding: 16
                        },
                        children: /*#__PURE__*/ _jsxs("dl", {
                            className: "kv",
                            children: [
                                /*#__PURE__*/ _jsx("dt", {
                                    children: t('dept.manager')
                                }),
                                /*#__PURE__*/ _jsx("dd", {
                                    children: /*#__PURE__*/ _jsx(Person, {
                                        name: d.managerName
                                    })
                                }),
                                /*#__PURE__*/ _jsx("dt", {
                                    children: t('dept.advisor')
                                }),
                                /*#__PURE__*/ _jsx("dd", {
                                    children: /*#__PURE__*/ _jsx(Person, {
                                        name: d.advisorName
                                    })
                                }),
                                /*#__PURE__*/ _jsx("dt", {
                                    children: t('dept.secondaryAdvisor')
                                }),
                                /*#__PURE__*/ _jsx("dd", {
                                    children: /*#__PURE__*/ _jsx(Person, {
                                        name: d.secondaryAdvisorName
                                    })
                                })
                            ]
                        })
                    })
                ]
            }),
            d.description && !d.canEditProfile ? /*#__PURE__*/ _jsx(Collapsible, {
                id: "desc-h",
                boxed: true,
                title: t('dept.description'),
                children: /*#__PURE__*/ _jsx("p", {
                    className: "dept-desc",
                    children: d.description
                })
            }) : null,
            /*#__PURE__*/ _jsxs("section", {
                className: "bunyan-surface",
                style: {
                    padding: 16,
                    marginBottom: 16
                },
                "aria-labelledby": "profile-h",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "profile-h",
                        children: t('dept.profile')
                    }),
                    !d.hasProfile ? /*#__PURE__*/ _jsx("p", {
                        className: "banner",
                        "data-tone": "warning",
                        children: t('dept.profileNeeded')
                    }) : null,
                    d.canEditProfile ? /*#__PURE__*/ _jsxs("form", {
                        className: "stack",
                        onSubmit: saveProfile,
                        noValidate: true,
                        children: [
                            /*#__PURE__*/ _jsx("p", {
                                className: "small muted",
                                children: t('dept.profileLede')
                            }),
                            drafted ? /*#__PURE__*/ _jsx("p", {
                                className: "banner",
                                "data-tone": "info",
                                children: t('dept.profileDraft')
                            }) : null,
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('dept.description'),
                                hint: t('dept.descriptionHint'),
                                children: (fid)=>/*#__PURE__*/ _jsxs(_Fragment, {
                                        children: [
                                            /*#__PURE__*/ _jsx("textarea", {
                                                id: fid,
                                                className: "field",
                                                rows: 7,
                                                value: deptDesc,
                                                maxLength: 2500,
                                                onChange: (e)=>setDeptDesc(e.target.value)
                                            }),
                                            /*#__PURE__*/ _jsx(LimitNote, {
                                                value: deptDesc,
                                                max: 2500
                                            })
                                        ]
                                    })
                            }),
                            /*#__PURE__*/ _jsxs("div", {
                                className: "row",
                                children: [
                                    /*#__PURE__*/ _jsx(Button, {
                                        onClick: analyze,
                                        disabled: busy || deptDesc.trim().length < 20 || !d.aiEnabled,
                                        children: busy ? t('dept.analyzing') : t('dept.analyze')
                                    }),
                                    !d.aiEnabled ? /*#__PURE__*/ _jsx("span", {
                                        className: "small muted",
                                        children: t('dept.aiOff')
                                    }) : null
                                ]
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('dept.scope'),
                                hint: t('dept.fieldRequired'),
                                children: (fid)=>/*#__PURE__*/ _jsxs(_Fragment, {
                                        children: [
                                            /*#__PURE__*/ _jsx("textarea", {
                                                id: fid,
                                                className: "field",
                                                rows: 3,
                                                required: true,
                                                value: scope,
                                                maxLength: 1500,
                                                onChange: (e)=>setScope(e.target.value)
                                            }),
                                            /*#__PURE__*/ _jsx(LimitNote, {
                                                value: scope,
                                                max: 1500
                                            })
                                        ]
                                    })
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('dept.directions'),
                                hint: t('dept.fieldRequired'),
                                children: (fid)=>/*#__PURE__*/ _jsxs(_Fragment, {
                                        children: [
                                            /*#__PURE__*/ _jsx("textarea", {
                                                id: fid,
                                                className: "field",
                                                rows: 3,
                                                required: true,
                                                value: directions,
                                                maxLength: 1500,
                                                onChange: (e)=>setDirections(e.target.value)
                                            }),
                                            /*#__PURE__*/ _jsx(LimitNote, {
                                                value: directions,
                                                max: 1500
                                            })
                                        ]
                                    })
                            }),
                            /*#__PURE__*/ _jsx(Field, {
                                label: t('dept.characteristics'),
                                hint: t('dept.fieldRequired'),
                                children: (fid)=>/*#__PURE__*/ _jsxs(_Fragment, {
                                        children: [
                                            /*#__PURE__*/ _jsx("textarea", {
                                                id: fid,
                                                className: "field",
                                                rows: 3,
                                                required: true,
                                                value: characteristics,
                                                maxLength: 1500,
                                                onChange: (e)=>setCharacteristics(e.target.value)
                                            }),
                                            /*#__PURE__*/ _jsx(LimitNote, {
                                                value: characteristics,
                                                max: 1500
                                            })
                                        ]
                                    })
                            }),
                            /*#__PURE__*/ _jsx("div", {
                                children: /*#__PURE__*/ _jsx("button", {
                                    type: "submit",
                                    className: "bunyan-btn",
                                    "data-variant": "primary",
                                    disabled: !scope.trim() || !directions.trim() || !characteristics.trim(),
                                    children: t('dept.saveProfile')
                                })
                            })
                        ]
                    }) : d.hasProfile ? /*#__PURE__*/ _jsxs("dl", {
                        className: "kv",
                        children: [
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('dept.scope')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                style: {
                                    whiteSpace: 'pre-wrap'
                                },
                                children: d.scope
                            }),
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('dept.directions')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                style: {
                                    whiteSpace: 'pre-wrap'
                                },
                                children: d.directions
                            }),
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('dept.characteristics')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                style: {
                                    whiteSpace: 'pre-wrap'
                                },
                                children: d.characteristics
                            })
                        ]
                    }) : null
                ]
            }),
            /*#__PURE__*/ _jsxs("section", {
                className: "bunyan-surface",
                style: {
                    padding: 16,
                    marginBottom: 16
                },
                "aria-labelledby": "budgets-h",
                children: [
                    /*#__PURE__*/ _jsxs("div", {
                        className: "row-between",
                        children: [
                            /*#__PURE__*/ _jsx("h2", {
                                id: "budgets-h",
                                children: t('budget.byYear')
                            }),
                            /*#__PURE__*/ _jsx(Link, {
                                href: "/budget",
                                className: "bunyan-btn",
                                children: t('budget.open')
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsx("p", {
                        className: "small muted",
                        children: t('budget.annualHint')
                    }),
                    budgets.data ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('budget.byYear')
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
                                                children: /*#__PURE__*/ _jsx("span", {
                                                    className: "sr-only",
                                                    children: t('common.actions')
                                                })
                                            })
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsx("tbody", {
                                    children: budgets.data.rows.map((b)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        b.year,
                                                        " ",
                                                        b.year === budgets.data.currentYear ? /*#__PURE__*/ _jsx(Badge, {
                                                            tone: "accent",
                                                            children: t('budget.fiscalYear', {
                                                                year: ''
                                                            }).trim()
                                                        }) : null
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsxs("td", {
                                                    children: [
                                                        fmtNumber(b.budget),
                                                        " ",
                                                        b.isOverride ? /*#__PURE__*/ _jsx(Badge, {
                                                            children: t('budget.custom')
                                                        }) : null
                                                    ]
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtNumber(b.committed)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtNumber(b.spent)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: b.remaining < 0 ? /*#__PURE__*/ _jsx(Badge, {
                                                        tone: "danger",
                                                        children: fmtNumber(b.remaining)
                                                    }) : fmtNumber(b.remaining)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: can('dept.manage') ? /*#__PURE__*/ _jsxs(_Fragment, {
                                                        children: [
                                                            /*#__PURE__*/ _jsx(Button, {
                                                                size: "sm",
                                                                onClick: ()=>setYearEdit({
                                                                        year: b.year,
                                                                        amount: String(b.budget)
                                                                    }),
                                                                children: t('budget.setYear')
                                                            }),
                                                            ' ',
                                                            b.isOverride ? /*#__PURE__*/ _jsx(Button, {
                                                                size: "sm",
                                                                onClick: ()=>clearYear(b.year),
                                                                children: t('budget.clearYear')
                                                            }) : null
                                                        ]
                                                    }) : null
                                                })
                                            ]
                                        }, b.year))
                                })
                            ]
                        })
                    }) : null
                ]
            }),
            /*#__PURE__*/ _jsx("h2", {
                children: t('dept.requests')
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "bunyan-surface",
                children: [
                    reqs.data && reqs.data.rows.length === 0 ? /*#__PURE__*/ _jsx(Empty, {
                        children: t('req.empty')
                    }) : null,
                    reqs.data && reqs.data.rows.length > 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('dept.requests')
                                }),
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.name')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.amount')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.status')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.date')
                                            })
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsx("tbody", {
                                    children: reqs.data.rows.map((r)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Link, {
                                                        href: "/requests/".concat(r.id),
                                                        children: r.title
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtNumber(r.amount)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(RequestStatus, {
                                                        status: r.status
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtDate(r.createdAt)
                                                })
                                            ]
                                        }, r.id))
                                })
                            ]
                        })
                    }) : null
                ]
            }),
            yearEdit ? /*#__PURE__*/ _jsx(Dialog, {
                title: "".concat(t('budget.setYear'), " \xb7 ").concat(yearEdit.year),
                onClose: ()=>setYearEdit(null),
                actions: /*#__PURE__*/ _jsx("button", {
                    type: "submit",
                    form: "year-form",
                    className: "bunyan-btn",
                    "data-variant": "primary",
                    disabled: yearEdit.amount === '',
                    children: t('common.save')
                }),
                children: /*#__PURE__*/ _jsx("form", {
                    id: "year-form",
                    className: "stack",
                    onSubmit: saveYear,
                    noValidate: true,
                    children: /*#__PURE__*/ _jsx(Field, {
                        label: t('dept.budget'),
                        hint: t('budget.annualHint'),
                        children: (fid)=>/*#__PURE__*/ _jsx(MoneyInput, {
                                id: fid,
                                value: yearEdit.amount,
                                onChange: (v)=>setYearEdit({
                                        ...yearEdit,
                                        amount: v
                                    })
                            })
                    })
                })
            }) : null,
            creating ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('dept.newRequest'),
                onClose: ()=>setCreating(false),
                actions: /*#__PURE__*/ _jsx("button", {
                    type: "submit",
                    form: "req-form",
                    className: "bunyan-btn",
                    "data-variant": "primary",
                    disabled: busy || !title.trim() || description.trim().length < 10 || amount === '',
                    children: busy ? t('req.submitting') : t('req.submit')
                }),
                children: /*#__PURE__*/ _jsxs("form", {
                    id: "req-form",
                    className: "stack",
                    onSubmit: submit,
                    noValidate: true,
                    children: [
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('req.name'),
                            children: (fid)=>/*#__PURE__*/ _jsx("input", {
                                    id: fid,
                                    className: "field",
                                    value: title,
                                    maxLength: 200,
                                    onChange: (e)=>setTitle(e.target.value)
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('req.description'),
                            hint: t('req.descHint'),
                            children: (fid)=>/*#__PURE__*/ _jsxs(_Fragment, {
                                    children: [
                                        /*#__PURE__*/ _jsx("textarea", {
                                            id: fid,
                                            className: "field",
                                            rows: 5,
                                            value: description,
                                            maxLength: 3000,
                                            onChange: (e)=>setDescription(e.target.value)
                                        }),
                                        stt.data && stt.data.sttEnabled ? /*#__PURE__*/ _jsx(VoiceInput, {
                                            disabled: busy,
                                            onText: (text)=>setDescription((cur)=>`${cur.trim()} ${text}`.trim().slice(0, 3000))
                                        }) : null
                                    ]
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('req.amount'),
                            children: (fid)=>/*#__PURE__*/ _jsx(MoneyInput, {
                                    id: fid,
                                    value: amount,
                                    onChange: setAmount
                                })
                        }),
                        /*#__PURE__*/ _jsxs("div", {
                            className: "grid-2",
                            children: [
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('req.years'),
                                    children: (fid)=>/*#__PURE__*/ _jsx("select", {
                                            id: fid,
                                            className: "field",
                                            value: years,
                                            onChange: (e)=>setYears(e.target.value),
                                            children: Array.from({
                                                length: 10
                                            }, (_, i)=>i + 1).map((n)=>/*#__PURE__*/ _jsx("option", {
                                                    value: n,
                                                    children: n
                                                }, n))
                                        })
                                }),
                                /*#__PURE__*/ _jsx(Field, {
                                    label: t('req.startYear'),
                                    children: (fid)=>/*#__PURE__*/ _jsx("select", {
                                            id: fid,
                                            className: "field",
                                            value: startYear,
                                            onChange: (e)=>setStartYear(e.target.value),
                                            children: Array.from({
                                                length: 6
                                            }, (_, i)=>new Date().getFullYear() + i).map((n)=>/*#__PURE__*/ _jsx("option", {
                                                    value: n,
                                                    children: n
                                                }, n))
                                        })
                                })
                            ]
                        }),
                        /*#__PURE__*/ _jsx("p", {
                            className: "small muted",
                            children: t('req.yearsHint')
                        }),
                        amount !== '' && Number(amount) > 0 ? /*#__PURE__*/ _jsxs("p", {
                            className: "small",
                            children: [
                                /*#__PURE__*/ _jsxs("strong", {
                                    children: [
                                        t('req.schedule'),
                                        ":"
                                    ]
                                }),
                                ' ',
                                Number(years) === 1 ? t('req.schedule.one', {
                                    amount: fmtNumber(Number(amount)),
                                    from: startYear
                                }) : t('req.schedule.many', {
                                    amount: fmtNumber(Math.round(Number(amount) / Number(years) * 100) / 100),
                                    from: startYear,
                                    to: Number(startYear) + Number(years) - 1
                                })
                            ]
                        }) : null
                    ]
                })
            }) : null
        ]
    });
}
