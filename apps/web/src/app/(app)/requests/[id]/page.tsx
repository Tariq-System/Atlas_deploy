// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, Dialog, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { Person } from '@/components/common';
import { ReasonText, RequestStatus } from '@/components/RequestBits';
import { api, useFetch } from '@/lib/api';
import { useI18n } from '@/i18n';
export default function RequestPage() {
    const { id } = useParams();
    const { t, loc, fmtNumber, fmtDate, fmtDateTime } = useI18n();
    const { toast } = useToast();
    const onError = useErrorToast();
    const req = useFetch("/requests/".concat(id));
    const [mode, setMode] = useState(null);
    const [note, setNote] = useState('');
    const [decision, setDecision] = useState('approve');
    const [amount, setAmount] = useState('');
    const [paying, setPaying] = useState(false);
    const [payDate, setPayDate] = useState('');
    const [payAmount, setPayAmount] = useState('');
    const [payNote, setPayNote] = useState('');
    if (req.loading && !req.data) return /*#__PURE__*/ _jsx(Loading, {});
    if (req.error) return /*#__PURE__*/ _jsx(ErrorBox, {
        error: req.error,
        onRetry: req.reload
    });
    const r = req.data;
    if (!r) return null;
    function close() {
        setMode(null);
        setNote('');
        setAmount('');
        setDecision('approve');
    }
    async function send(e) {
        e.preventDefault();
        try {
            if (mode === 'consult') {
                await api("/requests/".concat(id, "/consult"), {
                    method: 'POST',
                    body: {
                        note
                    }
                });
                toast(t('req.consultSent'));
            } else if (mode === 'advise') {
                await api("/requests/".concat(id, "/advice"), {
                    method: 'POST',
                    body: {
                        decision,
                        note
                    }
                });
                toast(t('req.advised'));
            } else if (mode === 'clarify') {
                await api("/requests/".concat(id, "/clarify"), {
                    method: 'POST',
                    body: {
                        note,
                        ...amount !== '' ? {
                            amount: Number(amount)
                        } : {}
                    }
                });
                toast(t('req.clarified'));
            }
            close();
            req.reload();
        } catch (err) {
            onError(err);
        }
    }
    async function pay(e) {
        e.preventDefault();
        try {
            await api("/requests/".concat(id, "/expenses"), {
                method: 'POST',
                body: {
                    spentOn: payDate,
                    amount: Number(payAmount),
                    note: payNote
                }
            });
            toast(t('req.expense.saved'));
            setPaying(false);
            setPayDate('');
            setPayAmount('');
            setPayNote('');
            req.reload();
        } catch (err) {
            onError(err);
        }
    }
    async function unpay(expenseId) {
        try {
            await api("/requests/".concat(id, "/expenses/").concat(expenseId), {
                method: 'DELETE'
            });
            toast(t('req.expense.removed'));
            req.reload();
        } catch (err) {
            onError(err);
        }
    }
    async function execute(status) {
        try {
            await api("/requests/".concat(id, "/execution"), {
                method: 'POST',
                body: {
                    status
                }
            });
            toast(t('req.exec.done'));
            req.reload();
        } catch (err) {
            onError(err);
        }
    }
    const needsNote = mode !== 'advise' || decision !== 'approve';
    const open = r.executionStatus === 'not_started' || r.executionStatus === 'in_progress';
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('req.title'),
                title: r.title,
                actions: /*#__PURE__*/ _jsxs(_Fragment, {
                    children: [
                        r.canConsult ? /*#__PURE__*/ _jsx(Button, {
                            variant: "primary",
                            onClick: ()=>setMode('consult'),
                            children: t('req.consult')
                        }) : null,
                        r.canAdvise ? /*#__PURE__*/ _jsx(Button, {
                            variant: "primary",
                            onClick: ()=>setMode('advise'),
                            children: t('req.advise')
                        }) : null,
                        r.canClarify ? /*#__PURE__*/ _jsx(Button, {
                            variant: "primary",
                            onClick: ()=>setMode('clarify'),
                            children: t('req.clarifyTitle')
                        }) : null
                    ]
                })
            }),
            r.status === 'rejected' && r.autoDecided ? /*#__PURE__*/ _jsxs("div", {
                className: "attn-row",
                "data-tone": "danger",
                role: "status",
                children: [
                    /*#__PURE__*/ _jsx("span", {
                        className: "attn-icon",
                        children: /*#__PURE__*/ _jsx(Icon, {
                            name: "alert"
                        })
                    }),
                    /*#__PURE__*/ _jsxs("div", {
                        className: "attn-text",
                        children: [
                            /*#__PURE__*/ _jsx("strong", {
                                children: t('req.autoRejectedTitle')
                            }),
                            /*#__PURE__*/ _jsx("span", {
                                children: r.canConsult ? t('req.autoRejectedBody') : t('req.autoRejectedBodyNoAdvisor')
                            })
                        ]
                    })
                ]
            }) : null,
            /*#__PURE__*/ _jsxs("div", {
                className: "grid-2",
                style: {
                    marginBottom: 16
                },
                children: [
                    /*#__PURE__*/ _jsx("section", {
                        className: "bunyan-surface",
                        style: {
                            padding: 16
                        },
                        children: /*#__PURE__*/ _jsxs("dl", {
                            className: "kv",
                            children: [
                                /*#__PURE__*/ _jsx("dt", {
                                    children: t('req.status')
                                }),
                                /*#__PURE__*/ _jsxs("dd", {
                                    children: [
                                        /*#__PURE__*/ _jsx(RequestStatus, {
                                            status: r.status
                                        }),
                                        ' ',
                                        r.decidedBy ? /*#__PURE__*/ _jsx("span", {
                                            className: "small muted",
                                            children: t("req.decidedBy.".concat(r.decidedBy))
                                        }) : null
                                    ]
                                }),
                                /*#__PURE__*/ _jsx("dt", {
                                    children: t('req.department')
                                }),
                                /*#__PURE__*/ _jsx("dd", {
                                    children: /*#__PURE__*/ _jsx(Link, {
                                        href: "/departments/".concat(r.departmentId),
                                        children: loc(r.departmentNameEn, r.departmentNameAr)
                                    })
                                }),
                                /*#__PURE__*/ _jsx("dt", {
                                    children: t('req.requester')
                                }),
                                /*#__PURE__*/ _jsx("dd", {
                                    children: /*#__PURE__*/ _jsx(Person, {
                                        name: r.requesterName
                                    })
                                }),
                                /*#__PURE__*/ _jsx("dt", {
                                    children: t('req.amount')
                                }),
                                /*#__PURE__*/ _jsx("dd", {
                                    children: fmtNumber(r.amount)
                                }),
                                /*#__PURE__*/ _jsx("dt", {
                                    children: t('dept.remaining')
                                }),
                                /*#__PURE__*/ _jsx("dd", {
                                    children: fmtNumber(r.department.remaining)
                                }),
                                r.previousRequestId ? /*#__PURE__*/ _jsxs(_Fragment, {
                                    children: [
                                        /*#__PURE__*/ _jsx("dt", {
                                            children: t('req.previous')
                                        }),
                                        /*#__PURE__*/ _jsx("dd", {
                                            children: /*#__PURE__*/ _jsxs(Link, {
                                                href: "/requests/".concat(r.previousRequestId),
                                                children: [
                                                    "#",
                                                    r.previousRequestId.slice(0, 8)
                                                ]
                                            })
                                        })
                                    ]
                                }) : null
                            ]
                        })
                    }),
                    /*#__PURE__*/ _jsxs("section", {
                        className: "bunyan-surface",
                        style: {
                            padding: 16
                        },
                        children: [
                            /*#__PURE__*/ _jsx("h2", {
                                children: t('req.description')
                            }),
                            /*#__PURE__*/ _jsx("p", {
                                style: {
                                    whiteSpace: 'pre-wrap'
                                },
                                children: r.description
                            })
                        ]
                    })
                ]
            }),
            /*#__PURE__*/ _jsxs("section", {
                className: "bunyan-surface",
                style: {
                    padding: 16,
                    marginBottom: 16
                },
                "aria-labelledby": "schedule-h",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "schedule-h",
                        children: t('req.schedule')
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('req.schedule')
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
                                                children: t('req.planned')
                                            }),
                                            r.status === 'approved' ? /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('budget.spent')
                                            }) : null,
                                            r.status === 'approved' ? /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.left')
                                            }) : null
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsx("tbody", {
                                    children: r.allocations.map((a)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: a.year
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtNumber(a.amount)
                                                }),
                                                r.status === 'approved' ? /*#__PURE__*/ _jsx("td", {
                                                    children: fmtNumber(a.spent)
                                                }) : null,
                                                r.status === 'approved' ? /*#__PURE__*/ _jsx("td", {
                                                    children: a.spent > a.amount ? /*#__PURE__*/ _jsx(Badge, {
                                                        tone: "danger",
                                                        children: fmtNumber(a.amount - a.spent)
                                                    }) : fmtNumber(a.amount - a.spent)
                                                }) : null
                                            ]
                                        }, a.year))
                                })
                            ]
                        })
                    })
                ]
            }),
            r.status === 'approved' ? /*#__PURE__*/ _jsxs("section", {
                className: "bunyan-surface",
                style: {
                    padding: 16,
                    marginBottom: 16
                },
                "aria-labelledby": "exec-h",
                children: [
                    /*#__PURE__*/ _jsxs("div", {
                        className: "row-between",
                        children: [
                            /*#__PURE__*/ _jsxs("h2", {
                                id: "exec-h",
                                children: [
                                    t('req.execution'),
                                    ": ",
                                    /*#__PURE__*/ _jsx(Badge, {
                                        tone: r.executionStatus === 'completed' ? 'success' : r.executionStatus === 'cancelled' ? 'danger' : r.executionStatus === 'in_progress' ? 'accent' : undefined,
                                        children: t("req.exec.".concat(r.executionStatus))
                                    })
                                ]
                            }),
                            r.canTrack && open ? /*#__PURE__*/ _jsxs("div", {
                                className: "row",
                                children: [
                                    /*#__PURE__*/ _jsx(Button, {
                                        variant: "primary",
                                        onClick: ()=>setPaying(true),
                                        children: t('req.expense.new')
                                    }),
                                    r.executionStatus === 'in_progress' ? /*#__PURE__*/ _jsx(Button, {
                                        onClick: ()=>execute('completed'),
                                        children: t('req.exec.complete')
                                    }) : null,
                                    /*#__PURE__*/ _jsx(Button, {
                                        variant: "danger",
                                        onClick: ()=>execute('cancelled'),
                                        children: t('req.exec.cancel')
                                    })
                                ]
                            }) : null
                        ]
                    }),
                    r.canTrack && open ? /*#__PURE__*/ _jsx("p", {
                        className: "small muted",
                        children: t('req.exec.help')
                    }) : null,
                    /*#__PURE__*/ _jsx("h3", {
                        children: t('req.expenses')
                    }),
                    r.expenses.length === 0 ? /*#__PURE__*/ _jsx("p", {
                        className: "muted",
                        children: t('req.expense.empty')
                    }) : null,
                    r.expenses.length > 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('req.expenses')
                                }),
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.expense.date')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.amount')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('req.expense.note')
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
                                    children: r.expenses.map((e)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtDate(e.spentOn)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtNumber(e.amount)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: e.note
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: r.canTrack && open ? /*#__PURE__*/ _jsx(Button, {
                                                        size: "sm",
                                                        variant: "danger",
                                                        onClick: ()=>unpay(e.id),
                                                        children: t('common.delete')
                                                    }) : null
                                                })
                                            ]
                                        }, e.id))
                                })
                            ]
                        })
                    }) : null
                ]
            }) : null,
            r.reasonCode ? /*#__PURE__*/ _jsx("section", {
                className: "banner",
                "data-tone": r.status === 'approved' ? 'success' : r.status === 'consult' ? 'info' : 'warning',
                "aria-labelledby": "reason-h",
                children: /*#__PURE__*/ _jsxs("div", {
                    children: [
                        /*#__PURE__*/ _jsx("h2", {
                            id: "reason-h",
                            children: t('req.reason')
                        }),
                        /*#__PURE__*/ _jsx(ReasonText, {
                            request: r
                        })
                    ]
                })
            }) : null,
            r.consultNote ? /*#__PURE__*/ _jsxs("p", {
                className: "small",
                children: [
                    /*#__PURE__*/ _jsx(Badge, {
                        children: t('req.consultNote')
                    }),
                    " ",
                    r.consultNote
                ]
            }) : null,
            r.status === 'final_rejected' ? /*#__PURE__*/ _jsx("p", {
                className: "banner",
                "data-tone": "danger",
                children: t('req.finalNote')
            }) : null,
            (r.status === 'rejected' || r.status === 'final_rejected') && r.department.managerId ? /*#__PURE__*/ _jsx("p", {
                children: /*#__PURE__*/ _jsx(Link, {
                    href: "/departments/".concat(r.departmentId),
                    children: t('dept.newRequest')
                })
            }) : null,
            /*#__PURE__*/ _jsx("h2", {
                children: t('req.timeline')
            }),
            /*#__PURE__*/ _jsx("ol", {
                className: "timeline",
                children: r.events.map((e)=>/*#__PURE__*/ _jsxs("li", {
                        children: [
                            /*#__PURE__*/ _jsx("strong", {
                                children: t("req.event.".concat(e.kind))
                            }),
                            " ",
                            e.actorName ? /*#__PURE__*/ _jsxs("span", {
                                className: "small muted",
                                children: [
                                    "\xb7 ",
                                    /*#__PURE__*/ _jsx("bdi", {
                                        children: e.actorName
                                    })
                                ]
                            }) : null,
                            ' ',
                            /*#__PURE__*/ _jsx("span", {
                                className: "small muted",
                                children: fmtDateTime(e.createdAt)
                            }),
                            e.note ? /*#__PURE__*/ _jsx("div", {
                                style: {
                                    whiteSpace: 'pre-wrap'
                                },
                                children: e.note
                            }) : null
                        ]
                    }, e.id))
            }),
            paying ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('req.expense.new'),
                onClose: ()=>setPaying(false),
                actions: /*#__PURE__*/ _jsx("button", {
                    type: "submit",
                    form: "pay-form",
                    className: "bunyan-btn",
                    "data-variant": "primary",
                    disabled: !payDate || !payAmount,
                    children: t('common.save')
                }),
                children: /*#__PURE__*/ _jsxs("form", {
                    id: "pay-form",
                    className: "stack",
                    onSubmit: pay,
                    noValidate: true,
                    children: [
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('req.expense.date'),
                            children: (fid)=>/*#__PURE__*/ _jsx("input", {
                                    id: fid,
                                    className: "field",
                                    type: "date",
                                    value: payDate,
                                    onChange: (e)=>setPayDate(e.target.value)
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('req.amount'),
                            children: (fid)=>/*#__PURE__*/ _jsx("input", {
                                    id: fid,
                                    className: "field",
                                    type: "number",
                                    min: 0,
                                    step: "0.01",
                                    value: payAmount,
                                    onChange: (e)=>setPayAmount(e.target.value)
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('req.expense.note'),
                            children: (fid)=>/*#__PURE__*/ _jsx("input", {
                                    id: fid,
                                    className: "field",
                                    value: payNote,
                                    maxLength: 300,
                                    onChange: (e)=>setPayNote(e.target.value)
                                })
                        })
                    ]
                })
            }) : null,
            mode ? /*#__PURE__*/ _jsx(Dialog, {
                title: mode === 'consult' ? t('req.consult') : mode === 'advise' ? t('req.advise') : t('req.clarifyTitle'),
                onClose: close,
                actions: /*#__PURE__*/ _jsx("button", {
                    type: "submit",
                    form: "req-action",
                    className: "bunyan-btn",
                    "data-variant": "primary",
                    disabled: needsNote && note.trim().length < 3 && mode !== 'consult',
                    children: t('req.send')
                }),
                children: /*#__PURE__*/ _jsxs("form", {
                    id: "req-action",
                    className: "stack",
                    onSubmit: send,
                    noValidate: true,
                    children: [
                        mode === 'advise' ? /*#__PURE__*/ _jsx(Field, {
                            label: t('req.advise'),
                            children: (fid)=>/*#__PURE__*/ _jsxs("select", {
                                    id: fid,
                                    className: "field",
                                    value: decision,
                                    onChange: (e)=>setDecision(e.target.value),
                                    children: [
                                        /*#__PURE__*/ _jsx("option", {
                                            value: "approve",
                                            children: t('req.approve')
                                        }),
                                        /*#__PURE__*/ _jsx("option", {
                                            value: "clarify",
                                            children: t('req.clarify')
                                        }),
                                        /*#__PURE__*/ _jsx("option", {
                                            value: "reject",
                                            children: t('req.rejectFinal')
                                        })
                                    ]
                                })
                        }) : null,
                        /*#__PURE__*/ _jsx(Field, {
                            label: mode === 'consult' ? t('req.consultNote') : mode === 'clarify' ? t('req.clarifyNote') : t('req.note'),
                            children: (fid)=>/*#__PURE__*/ _jsx("textarea", {
                                    id: fid,
                                    className: "field",
                                    rows: 4,
                                    value: note,
                                    maxLength: 1000,
                                    onChange: (e)=>setNote(e.target.value)
                                })
                        }),
                        mode === 'clarify' ? /*#__PURE__*/ _jsx(Field, {
                            label: t('req.newAmount'),
                            children: (fid)=>/*#__PURE__*/ _jsx("input", {
                                    id: fid,
                                    className: "field",
                                    type: "number",
                                    min: 0,
                                    value: amount,
                                    onChange: (e)=>setAmount(e.target.value)
                                })
                        }) : null
                    ]
                })
            }) : null
        ]
    });
}
