// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { ErrorBox, Loading, Metric, PageHead } from '@/components/ui';
import { Person, StateBadge } from '@/components/common';
import { HomeHero } from '@/components/HomeHero';
import { KpiPanel } from '@/components/KpiPanel';
import { useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { DepartmentHome } from '@/components/DepartmentHome';
import { EaDashboard } from '@/components/EaDashboard';
import { useI18n } from '@/i18n';
function CommandCentre() {
    var _summary_data, _summary_data1, _summary_data2, _summary_data3, _stats_data, _stats_data1, _stats_data2, _stats_data3, _stats_data4, _stats_data5, _overview_data, _overview_data1, _overview_data2, _overview_data3, _overview_data4, _overview_data5, _overview_data6, _overview_data7, _inbox_data, _inbox_data1, _summary_data4, _tasks_data, _inbox_data2, _tasks_data1;
    const { t, fmtNumber, fmtDateTime } = useI18n();
    const { me, can } = useMe();
    const stats = useFetch('/repository/stats');
    const overview = useFetch('/metamodel/overview');
    const summary = useFetch('/governance/summary');
    const inbox = useFetch('/governance/inbox');
    const tasks = useFetch('/tasks?status=open&limit=5');
    const audit = useFetch(can('audit.read') ? '/admin/audit/verify' : null);
    const isolation = useFetch(can('isolation.view') ? '/admin/isolation' : null);
    if (stats.loading && !stats.data) return /*#__PURE__*/ _jsx(Loading, {});
    var _summary_data_in_review, _summary_data_review_1, _summary_data_review_2, _summary_data_impact_assessment;
    const pending = ((_summary_data_in_review = (_summary_data = summary.data) === null || _summary_data === void 0 ? void 0 : _summary_data.in_review) !== null && _summary_data_in_review !== void 0 ? _summary_data_in_review : 0) + ((_summary_data_review_1 = (_summary_data1 = summary.data) === null || _summary_data1 === void 0 ? void 0 : _summary_data1.review_1) !== null && _summary_data_review_1 !== void 0 ? _summary_data_review_1 : 0) + ((_summary_data_review_2 = (_summary_data2 = summary.data) === null || _summary_data2 === void 0 ? void 0 : _summary_data2.review_2) !== null && _summary_data_review_2 !== void 0 ? _summary_data_review_2 : 0) + ((_summary_data_impact_assessment = (_summary_data3 = summary.data) === null || _summary_data3 === void 0 ? void 0 : _summary_data3.impact_assessment) !== null && _summary_data_impact_assessment !== void 0 ? _summary_data_impact_assessment : 0);
    var _stats_data_objects, _stats_data_objects1, _stats_data_relationships, _stats_data_diagrams, _stats_data_withoutOwner, _stats_data_withoutOwner1, _inbox_data_awaitingMe_length, _inbox_data_awaitingMe_length1, _summary_data_applied, _tasks_data_rows_length, _inbox_data_awaitingMe, _tasks_data_rows;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx(HomeHero, {}),
            can('dept.advise') || me.role === 'administrator' ? /*#__PURE__*/ _jsx(EaDashboard, {}) : null,
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: t('dash.eyebrow'),
                title: t('dash.title'),
                lede: t('dash.lede', {
                    count: fmtNumber((_stats_data_objects = (_stats_data = stats.data) === null || _stats_data === void 0 ? void 0 : _stats_data.objects) !== null && _stats_data_objects !== void 0 ? _stats_data_objects : 0)
                })
            }),
            /*#__PURE__*/ _jsx(ErrorBox, {
                error: stats.error,
                onRetry: stats.reload
            }),
            /*#__PURE__*/ _jsx(KpiPanel, {}),
            /*#__PURE__*/ _jsxs("section", {
                className: "section",
                "aria-labelledby": "h-repo",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-repo",
                        children: t('dash.repository')
                    }),
                    /*#__PURE__*/ _jsxs("div", {
                        className: "grid-3",
                        children: [
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('dash.objects'),
                                value: fmtNumber((_stats_data_objects1 = (_stats_data1 = stats.data) === null || _stats_data1 === void 0 ? void 0 : _stats_data1.objects) !== null && _stats_data_objects1 !== void 0 ? _stats_data_objects1 : 0),
                                href: "/repository",
                                hint: t('dash.objectsHint'),
                                tone: "accent"
                            }),
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('dash.relationships'),
                                value: fmtNumber((_stats_data_relationships = (_stats_data2 = stats.data) === null || _stats_data2 === void 0 ? void 0 : _stats_data2.relationships) !== null && _stats_data_relationships !== void 0 ? _stats_data_relationships : 0),
                                hint: t('dash.relationshipsHint')
                            }),
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('dash.diagrams'),
                                value: fmtNumber((_stats_data_diagrams = (_stats_data3 = stats.data) === null || _stats_data3 === void 0 ? void 0 : _stats_data3.diagrams) !== null && _stats_data_diagrams !== void 0 ? _stats_data_diagrams : 0),
                                href: "/diagrams",
                                hint: t('dash.diagramsHint')
                            }),
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('dash.withoutOwner'),
                                value: fmtNumber((_stats_data_withoutOwner = (_stats_data4 = stats.data) === null || _stats_data4 === void 0 ? void 0 : _stats_data4.withoutOwner) !== null && _stats_data_withoutOwner !== void 0 ? _stats_data_withoutOwner : 0),
                                hint: t('dash.withoutOwnerHint'),
                                tone: ((_stats_data_withoutOwner1 = (_stats_data5 = stats.data) === null || _stats_data5 === void 0 ? void 0 : _stats_data5.withoutOwner) !== null && _stats_data_withoutOwner1 !== void 0 ? _stats_data_withoutOwner1 : 0) > 0 ? 'warning' : 'success',
                                href: "/questionnaires"
                            })
                        ]
                    })
                ]
            }),
            /*#__PURE__*/ _jsxs("section", {
                className: "section",
                "aria-labelledby": "h-meta",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-meta",
                        children: t('dash.metamodel')
                    }),
                    /*#__PURE__*/ _jsxs("div", {
                        className: "grid-3",
                        children: [
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('mm.objectTypes'),
                                value: ((_overview_data = overview.data) === null || _overview_data === void 0 ? void 0 : _overview_data.objectTypes) === undefined ? '—' : fmtNumber((_overview_data1 = overview.data) === null || _overview_data1 === void 0 ? void 0 : _overview_data1.objectTypes),
                                href: "/metamodel?tab=types",
                                hint: t('mm.objectTypesHint')
                            }),
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('mm.relationshipTypes'),
                                value: ((_overview_data2 = overview.data) === null || _overview_data2 === void 0 ? void 0 : _overview_data2.relationshipTypes) === undefined ? '—' : fmtNumber((_overview_data3 = overview.data) === null || _overview_data3 === void 0 ? void 0 : _overview_data3.relationshipTypes),
                                href: "/metamodel?tab=relationships",
                                hint: t('mm.relationshipTypesHint')
                            }),
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('mm.viewpoints'),
                                value: ((_overview_data4 = overview.data) === null || _overview_data4 === void 0 ? void 0 : _overview_data4.viewpoints) === undefined ? '—' : fmtNumber((_overview_data5 = overview.data) === null || _overview_data5 === void 0 ? void 0 : _overview_data5.viewpoints),
                                href: "/metamodel?tab=viewpoints",
                                hint: t('mm.viewpointsHint')
                            }),
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('mm.components'),
                                value: ((_overview_data6 = overview.data) === null || _overview_data6 === void 0 ? void 0 : _overview_data6.definitionComponents) === undefined ? '—' : fmtNumber((_overview_data7 = overview.data) === null || _overview_data7 === void 0 ? void 0 : _overview_data7.definitionComponents),
                                href: "/metamodel?tab=definition",
                                hint: t('mm.componentsHint')
                            })
                        ]
                    })
                ]
            }),
            /*#__PURE__*/ _jsxs("section", {
                className: "section",
                "aria-labelledby": "h-gov",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-gov",
                        children: t('dash.governance')
                    }),
                    /*#__PURE__*/ _jsxs("div", {
                        className: "grid-3",
                        children: [
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('dash.awaitingMe'),
                                value: fmtNumber((_inbox_data_awaitingMe_length = (_inbox_data = inbox.data) === null || _inbox_data === void 0 ? void 0 : _inbox_data.awaitingMe.length) !== null && _inbox_data_awaitingMe_length !== void 0 ? _inbox_data_awaitingMe_length : 0),
                                href: "/approvals",
                                tone: ((_inbox_data_awaitingMe_length1 = (_inbox_data1 = inbox.data) === null || _inbox_data1 === void 0 ? void 0 : _inbox_data1.awaitingMe.length) !== null && _inbox_data_awaitingMe_length1 !== void 0 ? _inbox_data_awaitingMe_length1 : 0) > 0 ? 'warning' : 'success',
                                hint: t('dash.awaitingMeHint')
                            }),
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('dash.inReview'),
                                value: fmtNumber(pending),
                                href: "/governance/change-sets",
                                hint: t('dash.inReviewHint')
                            }),
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('dash.applied'),
                                value: fmtNumber((_summary_data_applied = (_summary_data4 = summary.data) === null || _summary_data4 === void 0 ? void 0 : _summary_data4.applied) !== null && _summary_data_applied !== void 0 ? _summary_data_applied : 0),
                                hint: t('dash.appliedHint'),
                                tone: "success"
                            }),
                            /*#__PURE__*/ _jsx(Metric, {
                                label: t('dash.openTasks'),
                                value: fmtNumber((_tasks_data_rows_length = (_tasks_data = tasks.data) === null || _tasks_data === void 0 ? void 0 : _tasks_data.rows.length) !== null && _tasks_data_rows_length !== void 0 ? _tasks_data_rows_length : 0),
                                href: "/tasks",
                                hint: t('dash.openTasksHint')
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsxs("div", {
                        className: "grid-2",
                        children: [
                            /*#__PURE__*/ _jsxs("div", {
                                className: "bunyan-surface",
                                "data-pad": "true",
                                children: [
                                    /*#__PURE__*/ _jsxs("div", {
                                        className: "row-between",
                                        children: [
                                            /*#__PURE__*/ _jsx("h3", {
                                                children: t('dash.waiting')
                                            }),
                                            /*#__PURE__*/ _jsx(Link, {
                                                href: "/approvals",
                                                children: t('common.viewAll')
                                            })
                                        ]
                                    }),
                                    inbox.data && inbox.data.awaitingMe.length === 0 ? /*#__PURE__*/ _jsx("p", {
                                        className: "small",
                                        children: t('dash.nothingWaiting')
                                    }) : null,
                                    /*#__PURE__*/ _jsx("ul", {
                                        className: "rel-list",
                                        style: {
                                            marginTop: 8
                                        },
                                        children: ((_inbox_data_awaitingMe = (_inbox_data2 = inbox.data) === null || _inbox_data2 === void 0 ? void 0 : _inbox_data2.awaitingMe) !== null && _inbox_data_awaitingMe !== void 0 ? _inbox_data_awaitingMe : []).slice(0, 5).map((c)=>/*#__PURE__*/ _jsxs("li", {
                                                children: [
                                                    /*#__PURE__*/ _jsxs("span", {
                                                        className: "mono",
                                                        children: [
                                                            "#",
                                                            c.number
                                                        ]
                                                    }),
                                                    /*#__PURE__*/ _jsx(Link, {
                                                        href: "/governance/change-sets/".concat(c.id),
                                                        children: c.title
                                                    }),
                                                    /*#__PURE__*/ _jsx(StateBadge, {
                                                        state: c.status
                                                    }),
                                                    /*#__PURE__*/ _jsx("span", {
                                                        className: "small",
                                                        children: /*#__PURE__*/ _jsx(Person, {
                                                            name: c.authorName
                                                        })
                                                    })
                                                ]
                                            }, c.id))
                                    })
                                ]
                            }),
                            /*#__PURE__*/ _jsxs("div", {
                                className: "bunyan-surface",
                                "data-pad": "true",
                                children: [
                                    /*#__PURE__*/ _jsxs("div", {
                                        className: "row-between",
                                        children: [
                                            /*#__PURE__*/ _jsx("h3", {
                                                children: t('dash.myTasks')
                                            }),
                                            /*#__PURE__*/ _jsx(Link, {
                                                href: "/tasks",
                                                children: t('common.viewAll')
                                            })
                                        ]
                                    }),
                                    tasks.data && tasks.data.rows.length === 0 ? /*#__PURE__*/ _jsx("p", {
                                        className: "small",
                                        children: t('dash.noTasks')
                                    }) : null,
                                    /*#__PURE__*/ _jsx("ul", {
                                        className: "rel-list",
                                        style: {
                                            marginTop: 8
                                        },
                                        children: ((_tasks_data_rows = (_tasks_data1 = tasks.data) === null || _tasks_data1 === void 0 ? void 0 : _tasks_data1.rows) !== null && _tasks_data_rows !== void 0 ? _tasks_data_rows : []).map((task)=>/*#__PURE__*/ _jsxs("li", {
                                                children: [
                                                    /*#__PURE__*/ _jsx("span", {
                                                        children: task.title
                                                    }),
                                                    task.dueDate ? /*#__PURE__*/ _jsxs("span", {
                                                        className: "small",
                                                        children: [
                                                            t('task.due'),
                                                            ": ",
                                                            fmtDateTime(task.dueDate)
                                                        ]
                                                    }) : null
                                                ]
                                            }, task.id))
                                    })
                                ]
                            })
                        ]
                    })
                ]
            }),
            can('audit.read') || can('isolation.view') ? /*#__PURE__*/ _jsxs("section", {
                className: "section",
                "aria-labelledby": "h-sec",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-sec",
                        children: t('dash.security')
                    }),
                    /*#__PURE__*/ _jsxs("div", {
                        className: "grid-3",
                        children: [
                            audit.data ? /*#__PURE__*/ _jsx(Metric, {
                                label: t('dash.auditChain'),
                                value: audit.data.ok ? t('audit.chainOk') : t('audit.chainBroken'),
                                tone: audit.data.ok ? 'success' : 'danger',
                                hint: t('dash.auditChainHint', {
                                    n: fmtNumber(audit.data.entries)
                                }),
                                href: "/admin/audit"
                            }) : null,
                            isolation.data ? /*#__PURE__*/ _jsx(Metric, {
                                label: t('dash.isolation'),
                                value: isolation.data.allProtected ? t('iso.enforced') : t('iso.notEnforced'),
                                tone: isolation.data.allProtected ? 'success' : 'danger',
                                hint: t('dash.isolationHint', {
                                    n: fmtNumber(isolation.data.tables.length)
                                }),
                                href: "/admin/isolation"
                            }) : null,
                            me.mfaFeature ? /*#__PURE__*/ _jsx(Metric, {
                                label: t('dash.mfa'),
                                value: me.mfaEnabled ? t('common.on') : t('common.off'),
                                tone: me.mfaEnabled ? 'success' : 'warning',
                                hint: t('dash.mfaHint'),
                                href: "/security"
                            }) : null
                        ]
                    })
                ]
            }) : /*#__PURE__*/ _jsx("section", {
                className: "section",
                children: /*#__PURE__*/ _jsx("div", {
                    className: "grid-3",
                    children: me.mfaFeature ? /*#__PURE__*/ _jsx(Metric, {
                        label: t('dash.mfa'),
                        value: me.mfaEnabled ? t('common.on') : t('common.off'),
                        tone: me.mfaEnabled ? 'success' : 'warning',
                        hint: t('dash.mfaHint'),
                        href: "/security"
                    }) : null
                })
            })
        ]
    });
}

/** A user without access to the repository (a department manager) gets the home page of the department only. */
export default function Home() {
    const { can } = useMe();
    return can('repo.read') ? /*#__PURE__*/ _jsx(CommandCentre, {}) : /*#__PURE__*/ _jsx(DepartmentHome, {});
}
