// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, ErrorBox, Loading, Metric, PageHead, Field, useErrorToast, useToast } from '@/components/ui';
import { Person } from '@/components/common';
import { AttributeInput, formatAttribute } from '@/components/ObjectForm';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';
export default function QuestionnairePage() {
    var _d_type;
    const { id } = useParams();
    const { t, loc, fmtNumber, fmtDateTime } = useI18n();
    const { me } = useMe();
    const { optionLabel, attrLabel } = useCatalog();
    const { toast } = useToast();
    const onError = useErrorToast();
    const qn = useFetch("/questionnaires/".concat(id));
    const [values, setValues] = useState({});
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState(null);
    if (qn.loading && !qn.data) return /*#__PURE__*/ _jsx(Loading, {});
    if (qn.error) return /*#__PURE__*/ _jsx(ErrorBox, {
        error: qn.error,
        onRetry: qn.reload
    });
    const d = qn.data;
    if (!d) return null;
    var _d_type_attributes;
    const defs = ((_d_type_attributes = (_d_type = d.type) === null || _d_type === void 0 ? void 0 : _d_type.attributes) !== null && _d_type_attributes !== void 0 ? _d_type_attributes : []).filter((a)=>d.attributeKeys.includes(a.key));
    const mine = d.assignments.filter((a)=>a.assigneeId === me.id && a.status === 'pending');
    const valueOf = (a, key)=>{
        var _values_a_id, _a_currentValues;
        return ((_values_a_id = values[a.id]) === null || _values_a_id === void 0 ? void 0 : _values_a_id[key]) !== undefined ? values[a.id][key] : (_a_currentValues = a.currentValues) === null || _a_currentValues === void 0 ? void 0 : _a_currentValues[key];
    };
    const setValue = (a, key, v)=>{
        var _values_a_id;
        return setValues({
            ...values,
            [a.id]: {
                ...(_values_a_id = values[a.id]) !== null && _values_a_id !== void 0 ? _values_a_id : {},
                [key]: v
            }
        });
    };
    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        try {
            const answers = mine.map((a)=>({
                    assignmentId: a.id,
                    values: Object.fromEntries(d.attributeKeys.map((k)=>{
                        var _valueOf;
                        return [
                            k,
                            (_valueOf = valueOf(a, k)) !== null && _valueOf !== void 0 ? _valueOf : ''
                        ];
                    }))
                }));
            const r = await api("/questionnaires/".concat(id, "/respond"), {
                method: 'POST',
                body: {
                    answers
                }
            });
            setResult(r);
            toast(t('qn.answered'));
            qn.reload();
        } catch (err) {
            onError(err);
        } finally{
            setBusy(false);
        }
    }
    var _d_description;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsxs("nav", {
                "aria-label": t('common.breadcrumb'),
                className: "small",
                children: [
                    /*#__PURE__*/ _jsx(Link, {
                        href: "/questionnaires",
                        children: t('qn.title')
                    }),
                    " / ",
                    d.title
                ]
            }),
            /*#__PURE__*/ _jsx(PageHead, {
                title: d.title,
                lede: (_d_description = d.description) !== null && _d_description !== void 0 ? _d_description : undefined,
                actions: /*#__PURE__*/ _jsx(Badge, {
                    tone: d.status === 'closed' ? 'success' : 'accent',
                    children: t("qn.status.".concat(d.status))
                })
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "grid-3",
                children: [
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('qn.quality'),
                        value: "".concat(d.quality.percent, "%"),
                        tone: d.quality.percent === 100 ? 'success' : d.quality.percent >= 60 ? 'warning' : 'danger',
                        hint: t('qn.qualityHint', {
                            filled: fmtNumber(d.quality.filled),
                            total: fmtNumber(d.quality.total)
                        })
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('qn.progress'),
                        value: "".concat(d.assignments.filter((a)=>a.status === 'answered').length, " / ").concat(d.assignments.length),
                        hint: t('qn.progressHint')
                    }),
                    /*#__PURE__*/ _jsx(Metric, {
                        label: t('qn.mine'),
                        value: fmtNumber(mine.length),
                        hint: t('qn.mineHint'),
                        tone: mine.length ? 'warning' : undefined
                    })
                ]
            }),
            /*#__PURE__*/ _jsx("div", {
                className: "banner",
                "data-tone": "info",
                role: "note",
                children: /*#__PURE__*/ _jsx("p", {
                    children: t('qn.reviewNotice')
                })
            }),
            (result === null || result === void 0 ? void 0 : result.changeSet) ? /*#__PURE__*/ _jsx("div", {
                className: "banner",
                "data-tone": "success",
                role: "status",
                children: /*#__PURE__*/ _jsxs("p", {
                    children: [
                        t('qn.submittedSet', {
                            n: result.changes
                        }),
                        " ",
                        /*#__PURE__*/ _jsx(Link, {
                            href: "/governance/change-sets/".concat(result.changeSet.id),
                            children: t('approvals.open')
                        })
                    ]
                })
            }) : null,
            mine.length ? /*#__PURE__*/ _jsxs("form", {
                onSubmit: submit,
                className: "stack section",
                noValidate: true,
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        style: {
                            fontSize: 17
                        },
                        children: t('qn.yourAnswers')
                    }),
                    mine.map((a)=>/*#__PURE__*/ _jsxs("fieldset", {
                            className: "plain bunyan-surface",
                            style: {
                                padding: 16
                            },
                            children: [
                                /*#__PURE__*/ _jsx("legend", {
                                    children: /*#__PURE__*/ _jsx(Link, {
                                        href: "/repository/".concat(a.objectId),
                                        children: loc(a.objectName, a.objectNameAr)
                                    })
                                }),
                                /*#__PURE__*/ _jsx("div", {
                                    className: "form-grid",
                                    children: defs.map((def)=>{
                                        var _a_currentValues;
                                        return /*#__PURE__*/ _jsx(Field, {
                                            label: attrLabel(def),
                                            hint: ((_a_currentValues = a.currentValues) === null || _a_currentValues === void 0 ? void 0 : _a_currentValues[def.key]) ? undefined : t('qn.missing'),
                                            children: (fid)=>/*#__PURE__*/ _jsx(AttributeInput, {
                                                    id: fid,
                                                    def: def,
                                                    value: valueOf(a, def.key),
                                                    onChange: (v)=>setValue(a, def.key, v)
                                                })
                                        }, def.key);
                                    })
                                })
                            ]
                        }, a.id)),
                    /*#__PURE__*/ _jsx("div", {
                        className: "row",
                        children: /*#__PURE__*/ _jsx(Button, {
                            variant: "primary",
                            type: "submit",
                            disabled: busy,
                            children: t('qn.submit')
                        })
                    })
                ]
            }) : null,
            /*#__PURE__*/ _jsxs("section", {
                className: "section",
                "aria-labelledby": "h-all",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-all",
                        children: t('qn.allAssignments')
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "bunyan-surface table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('qn.allAssignments')
                                }),
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('repo.name')
                                            }),
                                            defs.map((a)=>/*#__PURE__*/ _jsx("th", {
                                                    scope: "col",
                                                    children: attrLabel(a)
                                                }, a.key)),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('task.assignee')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('cs.status')
                                            })
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsx("tbody", {
                                    children: d.assignments.map((a)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Link, {
                                                        href: "/repository/".concat(a.objectId),
                                                        children: loc(a.objectName, a.objectNameAr)
                                                    })
                                                }),
                                                defs.map((def)=>{
                                                    var _a_currentValues;
                                                    return /*#__PURE__*/ _jsx("td", {
                                                        children: formatAttribute(def, (_a_currentValues = a.currentValues) === null || _a_currentValues === void 0 ? void 0 : _a_currentValues[def.key], t, optionLabel, fmtNumber)
                                                    }, def.key);
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Person, {
                                                        name: a.assigneeName
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: a.status === 'answered' ? /*#__PURE__*/ _jsxs(_Fragment, {
                                                        children: [
                                                            /*#__PURE__*/ _jsx(Badge, {
                                                                tone: "success",
                                                                children: t('qn.statusAnswered')
                                                            }),
                                                            a.changeSetId ? /*#__PURE__*/ _jsxs(_Fragment, {
                                                                children: [
                                                                    ' ',
                                                                    /*#__PURE__*/ _jsx(Link, {
                                                                        href: "/governance/change-sets/".concat(a.changeSetId),
                                                                        children: t('approvals.open')
                                                                    })
                                                                ]
                                                            }) : null,
                                                            /*#__PURE__*/ _jsx("div", {
                                                                className: "small",
                                                                children: fmtDateTime(a.answeredAt)
                                                            })
                                                        ]
                                                    }) : /*#__PURE__*/ _jsx(Badge, {
                                                        tone: "warning",
                                                        children: t('qn.statusPending')
                                                    })
                                                })
                                            ]
                                        }, a.id))
                                })
                            ]
                        })
                    })
                ]
            })
        ]
    });
}
