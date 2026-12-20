// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, ErrorBox, Field, Icon, Loading, PageHead, useErrorToast, useToast } from '@/components/ui';
import { Person, SourceBadge, StateBadge, TypeBadge } from '@/components/common';
import { AddItemMenu } from '@/components/ChangeSetItems';
import { api, useFetch } from '@/lib/api';
import { useMe } from '@/lib/me';
import { useI18n } from '@/i18n';
function ItemText(param) {
    let { item } = param;
    const { t, loc } = useI18n();
    const name = (o)=>o ? loc(o.name, o.nameAr) : t('cs.newObject');
    switch(item.op){
        case 'create_object':
            return /*#__PURE__*/ _jsxs("span", {
                children: [
                    t('cs.item.create_object'),
                    " ",
                    /*#__PURE__*/ _jsx(TypeBadge, {
                        type: item.payload.typeKey
                    }),
                    " ",
                    /*#__PURE__*/ _jsx("strong", {
                        children: loc(item.payload.name, item.payload.nameAr)
                    })
                ]
            });
        case 'update_object':
            return /*#__PURE__*/ _jsxs("span", {
                children: [
                    t('cs.item.update_object'),
                    " ",
                    /*#__PURE__*/ _jsx("strong", {
                        children: name(item.target)
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "small",
                        children: Object.keys(item.payload).map((k)=>k === 'attributes' ? Object.entries(item.payload.attributes).map((param)=>{
                                let [a, v] = param;
                                return "".concat(a, " = ").concat(String(v));
                            }).join('; ') : "".concat(k, " = ").concat(String(item.payload[k]))).join('; ')
                    })
                ]
            });
        case 'delete_object':
            return /*#__PURE__*/ _jsxs("span", {
                children: [
                    t('cs.item.delete_object'),
                    " ",
                    /*#__PURE__*/ _jsx("strong", {
                        children: name(item.target)
                    })
                ]
            });
        case 'create_relationship':
            return /*#__PURE__*/ _jsxs("span", {
                children: [
                    t('cs.item.create_relationship'),
                    ' ',
                    /*#__PURE__*/ _jsx("strong", {
                        children: item.payload.sourceRef ? t('cs.itemRef', {
                            n: item.payload.sourceRef
                        }) : name(item.source)
                    }),
                    " — ",
                    t("rel.".concat(item.payload.relation)),
                    " →",
                    ' ',
                    /*#__PURE__*/ _jsx("strong", {
                        children: item.payload.targetRef ? t('cs.itemRef', {
                            n: item.payload.targetRef
                        }) : name(item.other)
                    })
                ]
            });
        case 'delete_relationship':
            return /*#__PURE__*/ _jsxs("span", {
                children: [
                    t('cs.item.delete_relationship'),
                    ' ',
                    item.relationship ? /*#__PURE__*/ _jsxs(_Fragment, {
                        children: [
                            /*#__PURE__*/ _jsx("strong", {
                                children: loc(item.relationship.sourceName, item.relationship.sourceNameAr)
                            }),
                            " — ",
                            t("rel.".concat(item.relationship.relation)),
                            " → ",
                            /*#__PURE__*/ _jsx("strong", {
                                children: loc(item.relationship.targetName, item.relationship.targetNameAr)
                            })
                        ]
                    }) : null
                ]
            });
        default:
            return /*#__PURE__*/ _jsx("span", {
                children: item.summary
            });
    }
}
export default function ChangeSetPage() {
    const { id } = useParams();
    const { t, loc, fmtDateTime } = useI18n();
    const { me } = useMe();
    const router = useRouter();
    const { toast } = useToast();
    const onError = useErrorToast();
    const cs = useFetch("/governance/change-sets/".concat(id));
    const [comment, setComment] = useState('');
    const [busy, setBusy] = useState(false);
    if (cs.loading && !cs.data) return /*#__PURE__*/ _jsx(Loading, {});
    if (cs.error) return /*#__PURE__*/ _jsx(ErrorBox, {
        error: cs.error,
        onRetry: cs.reload
    });
    const c = cs.data;
    if (!c) return null;
    const isAuthor = c.createdBy === me.id;
    const draft = c.status === 'draft';
    async function run(key) {
        setBusy(true);
        try {
            const r = await api("/governance/change-sets/".concat(id, "/transition"), {
                method: 'POST',
                body: {
                    transition: key,
                    comment
                }
            });
            toast(t('cs.moved', {
                state: t("state.".concat(r.status))
            }));
            setComment('');
            cs.reload();
        } catch (e) {
            onError(e);
        } finally{
            setBusy(false);
        }
    }
    // the author or the administrator may delete a change set that was not applied; it goes from the database with its items
    const canDelete = c.status !== 'applied' && (isAuthor || me.role === 'administrator');
    async function removeChangeSet() {
        if (!window.confirm(t('cs.deleteConfirm', {
            n: c.number
        }))) return;
        setBusy(true);
        try {
            await api("/governance/change-sets/".concat(id), {
                method: 'DELETE'
            });
            toast(t('cs.deletedToast', {
                n: c.number
            }));
            router.push('/governance/change-sets');
        } catch (e) {
            onError(e);
            setBusy(false);
        }
    }
    async function removeItem(itemId) {
        try {
            await api("/governance/change-sets/".concat(id, "/items/").concat(itemId), {
                method: 'DELETE'
            });
            cs.reload();
        } catch (e) {
            onError(e);
        }
    }
    const reasons = {};
    for (const tr of c.transitions)if (!tr.allowed && tr.reason) reasons[tr.key] = t("reason.".concat(tr.reason));
    const needsComment = c.transitions.some((tr)=>tr.allowed && tr.needsComment);
    var _c_description;
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsxs("nav", {
                "aria-label": t('common.breadcrumb'),
                className: "small",
                children: [
                    /*#__PURE__*/ _jsx(Link, {
                        href: "/governance/change-sets",
                        children: t('cs.title')
                    }),
                    " / #",
                    c.number
                ]
            }),
            /*#__PURE__*/ _jsx(PageHead, {
                eyebrow: "#".concat(c.number),
                title: c.title,
                lede: (_c_description = c.description) !== null && _c_description !== void 0 ? _c_description : undefined,
                actions: /*#__PURE__*/ _jsxs(_Fragment, {
                    children: [
                        /*#__PURE__*/ _jsx(StateBadge, {
                            state: c.status
                        }),
                        /*#__PURE__*/ _jsx(SourceBadge, {
                            source: c.source
                        }),
                        canDelete ? /*#__PURE__*/ _jsxs(Button, {
                            variant: "danger",
                            disabled: busy,
                            onClick: removeChangeSet,
                            children: [
                                /*#__PURE__*/ _jsx(Icon, {
                                    name: "trash"
                                }),
                                " ",
                                t('cs.delete')
                            ]
                        }) : null
                    ]
                })
            }),
            /*#__PURE__*/ _jsxs("dl", {
                className: "kv",
                style: {
                    marginBottom: 'var(--space-5)'
                },
                children: [
                    /*#__PURE__*/ _jsx("dt", {
                        children: t('cs.author')
                    }),
                    /*#__PURE__*/ _jsx("dd", {
                        children: /*#__PURE__*/ _jsx(Person, {
                            name: c.authorName
                        })
                    }),
                    /*#__PURE__*/ _jsx("dt", {
                        children: t('cs.workflow')
                    }),
                    /*#__PURE__*/ _jsx("dd", {
                        children: /*#__PURE__*/ _jsx(Link, {
                            href: "/governance/workflows",
                            children: loc(c.workflow.en, c.workflow.ar)
                        })
                    }),
                    /*#__PURE__*/ _jsx("dt", {
                        children: t('common.date')
                    }),
                    /*#__PURE__*/ _jsx("dd", {
                        children: fmtDateTime(c.createdAt)
                    }),
                    c.appliedAt ? /*#__PURE__*/ _jsxs(_Fragment, {
                        children: [
                            /*#__PURE__*/ _jsx("dt", {
                                children: t('cs.appliedAt')
                            }),
                            /*#__PURE__*/ _jsx("dd", {
                                children: fmtDateTime(c.appliedAt)
                            })
                        ]
                    }) : null
                ]
            }),
            /*#__PURE__*/ _jsxs("section", {
                className: "section",
                "aria-labelledby": "h-flow",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-flow",
                        children: t('cs.progress')
                    }),
                    /*#__PURE__*/ _jsx("div", {
                        className: "flow",
                        role: "list",
                        children: c.workflow.states.map((s)=>/*#__PURE__*/ _jsx("span", {
                                role: "listitem",
                                className: "state",
                                "data-current": s.key === c.status,
                                "data-final": !!s.final,
                                "aria-current": s.key === c.status ? 'step' : undefined,
                                children: loc(s.en, s.ar)
                            }, s.key))
                    })
                ]
            }),
            /*#__PURE__*/ _jsxs("section", {
                className: "section",
                "aria-labelledby": "h-items",
                children: [
                    /*#__PURE__*/ _jsxs("div", {
                        className: "row-between",
                        children: [
                            /*#__PURE__*/ _jsx("h2", {
                                id: "h-items",
                                children: t('cs.items')
                            }),
                            /*#__PURE__*/ _jsx(Badge, {
                                children: c.items.length
                            })
                        ]
                    }),
                    c.items.length === 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "bunyan-surface empty",
                        children: t('cs.noItems')
                    }) : null,
                    c.items.length > 0 ? /*#__PURE__*/ _jsx("div", {
                        className: "bunyan-surface table-scroll",
                        children: /*#__PURE__*/ _jsxs("table", {
                            className: "data-table",
                            children: [
                                /*#__PURE__*/ _jsx("caption", {
                                    className: "sr-only",
                                    children: t('cs.items')
                                }),
                                /*#__PURE__*/ _jsx("thead", {
                                    children: /*#__PURE__*/ _jsxs("tr", {
                                        children: [
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: "#"
                                            }),
                                            /*#__PURE__*/ _jsx("th", {
                                                scope: "col",
                                                children: t('cs.change')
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
                                    children: c.items.map((i)=>/*#__PURE__*/ _jsxs("tr", {
                                            children: [
                                                /*#__PURE__*/ _jsx("td", {
                                                    className: "mono",
                                                    children: i.seq
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: /*#__PURE__*/ _jsx(ItemText, {
                                                        item: i
                                                    })
                                                }),
                                                /*#__PURE__*/ _jsx("td", {
                                                    children: draft && isAuthor ? /*#__PURE__*/ _jsx(Button, {
                                                        size: "sm",
                                                        variant: "ghost",
                                                        onClick: ()=>removeItem(i.id),
                                                        "aria-label": t('cs.removeItem'),
                                                        children: /*#__PURE__*/ _jsx(Icon, {
                                                            name: "trash"
                                                        })
                                                    }) : null
                                                })
                                            ]
                                        }, i.id))
                                })
                            ]
                        })
                    }) : null,
                    draft && isAuthor ? /*#__PURE__*/ _jsx("div", {
                        style: {
                            marginTop: 'var(--space-3)'
                        },
                        children: /*#__PURE__*/ _jsx(AddItemMenu, {
                            changeSetId: id,
                            items: c.items,
                            onAdded: cs.reload
                        })
                    }) : null
                ]
            }),
            c.transitions.length ? /*#__PURE__*/ _jsxs("section", {
                className: "section",
                "aria-labelledby": "h-act",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-act",
                        children: t('cs.actions')
                    }),
                    /*#__PURE__*/ _jsxs("div", {
                        className: "bunyan-surface",
                        "data-pad": "true",
                        children: [
                            needsComment || c.transitions.some((tr)=>tr.allowed) ? /*#__PURE__*/ _jsx(Field, {
                                label: t('cs.comment'),
                                hint: t('cs.commentHint'),
                                children: (fid)=>/*#__PURE__*/ _jsx("textarea", {
                                        id: fid,
                                        className: "field",
                                        value: comment,
                                        onChange: (e)=>setComment(e.target.value),
                                        maxLength: 2000
                                    })
                            }) : null,
                            /*#__PURE__*/ _jsx("div", {
                                className: "row",
                                style: {
                                    marginTop: 12
                                },
                                children: c.transitions.map((tr)=>/*#__PURE__*/ _jsx(Button, {
                                        variant: tr.action === 'approve' || tr.action === 'submit' || tr.action === 'apply' ? 'primary' : tr.action === 'reject' ? 'danger' : undefined,
                                        disabled: !tr.allowed || busy || tr.needsComment && !comment.trim(),
                                        onClick: ()=>run(tr.key),
                                        title: reasons[tr.key],
                                        children: loc(tr.en, tr.ar)
                                    }, tr.key))
                            }),
                            Object.keys(reasons).length ? /*#__PURE__*/ _jsx("ul", {
                                className: "small",
                                style: {
                                    marginTop: 12
                                },
                                children: c.transitions.filter((tr)=>!tr.allowed).map((tr)=>/*#__PURE__*/ _jsxs("li", {
                                        children: [
                                            /*#__PURE__*/ _jsxs("strong", {
                                                children: [
                                                    loc(tr.en, tr.ar),
                                                    ":"
                                                ]
                                            }),
                                            " ",
                                            reasons[tr.key]
                                        ]
                                    }, tr.key))
                            }) : null
                        ]
                    })
                ]
            }) : null,
            /*#__PURE__*/ _jsxs("section", {
                className: "section",
                "aria-labelledby": "h-hist",
                children: [
                    /*#__PURE__*/ _jsx("h2", {
                        id: "h-hist",
                        children: t('cs.history')
                    }),
                    c.events.length === 0 ? /*#__PURE__*/ _jsx("p", {
                        className: "small",
                        children: t('cs.noEvents')
                    }) : /*#__PURE__*/ _jsx("ol", {
                        className: "timeline",
                        children: c.events.map((e)=>{
                            const tr = c.workflow.transitions.find((x)=>x.key === e.transition);
                            return /*#__PURE__*/ _jsxs("li", {
                                children: [
                                    /*#__PURE__*/ _jsxs("div", {
                                        children: [
                                            /*#__PURE__*/ _jsx("strong", {
                                                children: tr ? loc(tr.en, tr.ar) : e.transition
                                            }),
                                            " \xb7 ",
                                            /*#__PURE__*/ _jsx(Person, {
                                                name: e.actorName
                                            }),
                                            " \xb7 ",
                                            /*#__PURE__*/ _jsx("span", {
                                                className: "small",
                                                children: fmtDateTime(e.createdAt)
                                            })
                                        ]
                                    }),
                                    /*#__PURE__*/ _jsxs("div", {
                                        className: "small",
                                        children: [
                                            /*#__PURE__*/ _jsx(StateBadge, {
                                                state: e.fromState
                                            }),
                                            " → ",
                                            /*#__PURE__*/ _jsx(StateBadge, {
                                                state: e.toState
                                            })
                                        ]
                                    }),
                                    e.comment ? /*#__PURE__*/ _jsxs("p", {
                                        style: {
                                            margin: '4px 0 0'
                                        },
                                        children: [
                                            "“",
                                            e.comment,
                                            "”"
                                        ]
                                    }) : null
                                ]
                            }, e.id);
                        })
                    })
                ]
            })
        ]
    });
}
