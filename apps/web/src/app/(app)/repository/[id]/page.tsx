// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, Dialog, ErrorBox, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { Person, RelationLabel, TypeBadge } from '@/components/common';
import { ObjectFormDialog, formatAttribute } from '@/components/ObjectForm';
import { RelationshipDialog } from '@/components/RelationshipDialog';
import { ElementDecisions } from '@/components/ElementDecisions';
import { ImpactPanel } from '@/components/ImpactPanel';
import { RiskNotice } from '@/components/RiskNotice';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';
export default function ObjectPage() {
    var _o_type;
    const { id } = useParams();
    const { t, loc, fmtDateTime, fmtNumber } = useI18n();
    const { can } = useMe();
    const { optionLabel, attrLabel } = useCatalog();
    const router = useRouter();
    const { toast } = useToast();
    const onError = useErrorToast();
    const obj = useFetch("/repository/objects/".concat(id));
    const [editing, setEditing] = useState(false);
    const [relating, setRelating] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [retiring, setRetiring] = useState(false);
    const [retireReason, setRetireReason] = useState('');
    const [removing, setRemoving] = useState(null);
    if (obj.loading && !obj.data) return /*#__PURE__*/ _jsx(Loading, {});
    if (obj.error) return /*#__PURE__*/ _jsx(ErrorBox, {
        error: obj.error,
        onRetry: obj.reload
    });
    const o = obj.data;
    if (!o) return null;
    const canWrite = can('repo.write');
    function done(r) {
        setEditing(false);
        setRelating(false);
        if (r.routed && r.changeSetId && !r.seq) router.push("/governance/change-sets/".concat(r.changeSetId));
        else obj.reload();
    }
    async function retire() {
        try {
            const res = await api("/repository/objects/".concat(o.id), {
                method: 'PUT',
                body: {
                    status: 'retired',
                    baseVersion: o.version,
                    retireReason
                }
            });
            toast(res.routed ? t('repo.sentForApproval', {
                number: res.number !== null && res.number !== void 0 ? res.number : ''
            }) : t('repo.retired'));
            setRetiring(false);
            setRetireReason('');
            if (res.routed && res.changeSetId) router.push("/governance/change-sets/".concat(res.changeSetId));
            else obj.reload();
        } catch (e) {
            onError(e);
        }
    }
    async function remove(kind, targetId) {
        try {
            const res = await api(kind === 'object' ? "/repository/objects/".concat(targetId) : "/repository/relationships/".concat(targetId), {
                method: 'DELETE'
            });
            var _res_number;
            toast(res.routed ? t('repo.sentForApproval', {
                number: (_res_number = res.number) !== null && _res_number !== void 0 ? _res_number : ''
            }) : t('repo.deleted'));
            setDeleting(false);
            setRemoving(null);
            if (res.routed && res.changeSetId) router.push("/governance/change-sets/".concat(res.changeSetId));
            else if (kind === 'object') router.push('/repository');
            else obj.reload();
        } catch (e) {
            onError(e);
        }
    }
    const relRow = (r, dir)=>/*#__PURE__*/ _jsxs("li", {
            children: [
                /*#__PURE__*/ _jsx("span", {
                    className: "small",
                    children: dir === 'out' ? t('repo.thisObject') : null
                }),
                /*#__PURE__*/ _jsx(RelationLabel, {
                    relation: r.relation
                }),
                /*#__PURE__*/ _jsx(TypeBadge, {
                    type: r.otherType
                }),
                /*#__PURE__*/ _jsx(Link, {
                    href: "/repository/".concat(r.otherId),
                    children: loc(r.otherName, r.otherNameAr)
                }),
                canWrite ? /*#__PURE__*/ _jsx(Button, {
                    size: "sm",
                    variant: "ghost",
                    onClick: ()=>setRemoving(r.id),
                    "aria-label": t('repo.removeRelationship'),
                    children: /*#__PURE__*/ _jsx(Icon, {
                        name: "trash"
                    })
                }) : null
            ]
        }, r.id);
    var _o_description, _o_nameAr;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsxs("nav", {
                "aria-label": t('common.breadcrumb'),
                className: "small",
                children: [
                    /*#__PURE__*/ _jsx(Link, {
                        href: "/repository",
                        children: t('repo.title')
                    }),
                    " / ",
                    o.type ? loc(o.type.nameEn, o.type.nameAr) : o.typeKey
                ]
            }),
            /*#__PURE__*/ _jsx(PageHead, {
                title: loc(o.name, o.nameAr),
                lede: (_o_description = o.description) !== null && _o_description !== void 0 ? _o_description : undefined,
                actions: canWrite ? /*#__PURE__*/ _jsxs(_Fragment, {
                    children: [
                        /*#__PURE__*/ _jsxs(Button, {
                            variant: "primary",
                            onClick: ()=>setEditing(true),
                            children: [
                                /*#__PURE__*/ _jsx(Icon, {
                                    name: "edit"
                                }),
                                " ",
                                t('common.edit')
                            ]
                        }),
                        /*#__PURE__*/ _jsxs(Button, {
                            onClick: ()=>setRelating(true),
                            children: [
                                /*#__PURE__*/ _jsx(Icon, {
                                    name: "link"
                                }),
                                " ",
                                t('repo.addRelationship')
                            ]
                        }),
                        o.status === 'active' ? /*#__PURE__*/ _jsxs(Button, {
                            onClick: ()=>setRetiring(true),
                            children: [
                                /*#__PURE__*/ _jsx(Icon, {
                                    name: "clock"
                                }),
                                " ",
                                t('repo.retire')
                            ]
                        }) : null,
                        /*#__PURE__*/ _jsxs(Button, {
                            variant: "danger",
                            onClick: ()=>setDeleting(true),
                            children: [
                                /*#__PURE__*/ _jsx(Icon, {
                                    name: "trash"
                                }),
                                " ",
                                t('common.delete')
                            ]
                        })
                    ]
                }) : null
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "row",
                style: {
                    marginBottom: 'var(--space-4)'
                },
                children: [
                    /*#__PURE__*/ _jsx(TypeBadge, {
                        type: o.typeKey
                    }),
                    o.status === 'retired' ? /*#__PURE__*/ _jsx(Badge, {
                        tone: "warning",
                        children: t('status.retired')
                    }) : null,
                    /*#__PURE__*/ _jsxs(Badge, {
                        children: [
                            t('repo.version'),
                            " ",
                            o.version
                        ]
                    }),
                    o.nameAr && o.name !== o.nameAr ? /*#__PURE__*/ _jsx("span", {
                        className: "small",
                        children: loc(o.nameAr, o.name)
                    }) : null
                ]
            }),
            o.pendingChangeSets.length ? /*#__PURE__*/ _jsx("div", {
                className: "banner",
                "data-tone": "info",
                role: "note",
                children: /*#__PURE__*/ _jsxs("p", {
                    children: [
                        t('repo.pendingNotice'),
                        ' ',
                        o.pendingChangeSets.map((c)=>/*#__PURE__*/ _jsxs(Link, {
                                href: "/governance/change-sets/".concat(c.id),
                                style: {
                                    marginInlineEnd: 8
                                },
                                children: [
                                    "#",
                                    c.number
                                ]
                            }, c.id))
                    ]
                })
            }) : null,
            /*#__PURE__*/ _jsxs("section", {
                className: "section",
                "aria-labelledby": "h-attrs",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-attrs",
                        children: t('repo.attributes')
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "bunyan-surface",
                        "data-pad": "true",
                        children: /*#__PURE__*/ _jsxs("dl", {
                            className: "kv",
                            children: [
                                /*#__PURE__*/ _jsx("dt", {
                                    children: t('repo.nameAr')
                                }),
                                /*#__PURE__*/ _jsx("dd", {
                                    children: (_o_nameAr = o.nameAr) !== null && _o_nameAr !== void 0 ? _o_nameAr : '—'
                                }),
                                (_o_type = o.type) === null || _o_type === void 0 ? void 0 : _o_type.attributes.map((a)=>/*#__PURE__*/ _jsx(FragmentRow, {
                                        label: attrLabel(a),
                                        value: a.key === 'owner' && o.ownerUnitId ? /*#__PURE__*/ _jsx(Link, {
                                            href: "/repository/".concat(o.ownerUnitId),
                                            children: o.attributes.owner
                                        }) : formatAttribute(a, o.attributes[a.key], t, optionLabel, fmtNumber)
                                    }, a.key)),
                                /*#__PURE__*/ _jsx("dt", {
                                    children: t('repo.updated')
                                }),
                                /*#__PURE__*/ _jsx("dd", {
                                    children: fmtDateTime(o.updatedAt)
                                })
                            ]
                        })
                    })
                ]
            }),
            /*#__PURE__*/ _jsxs("div", {
                className: "grid-2 section",
                children: [
                    /*#__PURE__*/ _jsxs("section", {
                        "aria-labelledby": "h-out",
                        children: [
                            /*#__PURE__*/ _jsx("h2", {
                                id: "h-out",
                                style: {
                                    fontSize: 17,
                                    marginBottom: 12
                                },
                                children: t('repo.outgoing')
                            }),
                            /*#__PURE__*/ _jsx("div", {
                                className: "bunyan-surface",
                                children: o.outgoing.length ? /*#__PURE__*/ _jsx("ul", {
                                    className: "rel-list",
                                    children: o.outgoing.map((r)=>relRow(r, 'out'))
                                }) : /*#__PURE__*/ _jsx("div", {
                                    className: "empty",
                                    children: t('repo.noRelationships')
                                })
                            })
                        ]
                    }),
                    /*#__PURE__*/ _jsxs("section", {
                        "aria-labelledby": "h-in",
                        children: [
                            /*#__PURE__*/ _jsx("h2", {
                                id: "h-in",
                                style: {
                                    fontSize: 17,
                                    marginBottom: 12
                                },
                                children: t('repo.incoming')
                            }),
                            /*#__PURE__*/ _jsx("div", {
                                className: "bunyan-surface",
                                children: o.incoming.length ? /*#__PURE__*/ _jsx("ul", {
                                    className: "rel-list",
                                    children: o.incoming.map((r)=>relRow(r, 'in'))
                                }) : /*#__PURE__*/ _jsx("div", {
                                    className: "empty",
                                    children: t('repo.noRelationships')
                                })
                            })
                        ]
                    })
                ]
            }),
            /*#__PURE__*/ _jsx(ImpactPanel, {
                id: id
            }),
            /*#__PURE__*/ _jsx(RiskNotice, {
                id: id
            }),
            /*#__PURE__*/ _jsx(ElementDecisions, {
                id: id
            }),
            /*#__PURE__*/ _jsxs("section", {
                className: "section",
                "aria-labelledby": "h-ver",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-ver",
                        children: t('repo.history')
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "bunyan-surface table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('repo.history')
                                }),
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('repo.version')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('repo.action')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('repo.changedBy')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('common.date')
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('nav.changeSets')
                                            })
                                        ]
                                    })
                                }),
                                /*#__PURE__*/ _jsx("tbody", {
                                    children: o.versions.map((v, i)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsx("td", {
                                                    className: "num",
                                                    children: v.version
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: t("action.".concat(v.action))
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(Person, {
                                                        name: v.changedByName
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: fmtDateTime(v.changedAt)
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: v.changeSetId ? /*#__PURE__*/ _jsx(Link, {
                                                        href: "/governance/change-sets/".concat(v.changeSetId),
                                                        children: t('common.open')
                                                    }) : /*#__PURE__*/ _jsx("span", {
                                                        className: "muted",
                                                        children: "—"
                                                    })
                                                })
                                            ]
                                        }, "".concat(v.version, "-").concat(i)))
                                })
                            ]
                        })
                    })
                ]
            }),
            editing ? /*#__PURE__*/ _jsx(ObjectFormDialog, {
                mode: "edit",
                object: o,
                onClose: ()=>setEditing(false),
                onDone: done
            }) : null,
            relating ? /*#__PURE__*/ _jsx(RelationshipDialog, {
                objectId: o.id,
                onClose: ()=>setRelating(false),
                onDone: done
            }) : null,
            deleting ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('repo.deleteTitle'),
                onClose: ()=>setDeleting(false),
                actions: /*#__PURE__*/ _jsx(Button, {
                    variant: "danger",
                    onClick: ()=>remove('object', o.id),
                    children: t('common.delete')
                }),
                children: /*#__PURE__*/ _jsxs("div", {
                    className: "stack",
                    children: [
                        /*#__PURE__*/ _jsx("p", {
                            children: t('repo.deleteBody', {
                                name: loc(o.name, o.nameAr),
                                count: o.outgoing.length + o.incoming.length
                            })
                        }),
                        /*#__PURE__*/ _jsx(RiskNotice, {
                            id: o.id,
                            compact: true
                        }),
                        /*#__PURE__*/ _jsx("p", {
                            className: "small muted",
                            children: t('repo.retireInstead')
                        })
                    ]
                })
            }) : null,
            retiring ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('repo.retireTitle'),
                onClose: ()=>setRetiring(false),
                actions: /*#__PURE__*/ _jsx(Button, {
                    variant: "primary",
                    onClick: retire,
                    disabled: retireReason.trim().length < 10,
                    children: t('repo.retire')
                }),
                children: /*#__PURE__*/ _jsxs("div", {
                    className: "stack",
                    children: [
                        /*#__PURE__*/ _jsx("p", {
                            children: t('repo.retireBody', {
                                name: loc(o.name, o.nameAr)
                            })
                        }),
                        /*#__PURE__*/ _jsx(RiskNotice, {
                            id: o.id,
                            compact: true
                        }),
                        /*#__PURE__*/ _jsx("label", {
                            htmlFor: "retire-reason",
                            children: t('repo.retireReason')
                        }),
                        /*#__PURE__*/ _jsx("textarea", {
                            id: "retire-reason",
                            className: "field",
                            rows: 3,
                            value: retireReason,
                            onChange: (e)=>setRetireReason(e.target.value)
                        })
                    ]
                })
            }) : null,
            removing ? /*#__PURE__*/ _jsx(Dialog, {
                title: t('repo.removeRelationship'),
                onClose: ()=>setRemoving(null),
                actions: /*#__PURE__*/ _jsx(Button, {
                    variant: "danger",
                    onClick: ()=>remove('relationship', removing),
                    children: t('common.delete')
                }),
                children: /*#__PURE__*/ _jsx("p", {
                    children: t('repo.removeRelationshipBody')
                })
            }) : null
        ]
    });
}
function FragmentRow(param) {
    let { label, value } = param;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsx("dt", {
                children: label
            }),
            /*#__PURE__*/ _jsx("dd", {
                children: value
            })
        ]
    });
}
