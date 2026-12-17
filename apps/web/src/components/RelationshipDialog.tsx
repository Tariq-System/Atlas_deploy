// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { errorMessage, useI18n } from '@/i18n';
import { Dialog, Field, useToast } from './ui';
const ALL_RELATIONS = ['composition', 'aggregation', 'assignment', 'realization', 'serving', 'access', 'influence', 'association', 'triggering', 'flow', 'specialization'];
/** Add a relationship from or to an object. The metamodel decides which relation kinds are allowed. */ export function RelationshipDialog(param) {
    let { objectId, onClose, onDone } = param;
    const { t, loc } = useI18n();
    const { typeName } = useCatalog();
    const { toast } = useToast();
    const [direction, setDirection] = useState('out');
    const [q, setQ] = useState('');
    const [results, setResults] = useState([]);
    const [other, setOther] = useState(null);
    const [allowed, setAllowed] = useState(null);
    const [relation, setRelation] = useState('');
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    useEffect(()=>{
        if (q.trim().length < 1) {
            setResults([]);
            return;
        }
        const id = setTimeout(()=>{
            api("/repository/objects?q=".concat(encodeURIComponent(q), "&limit=12")).then((r)=>setResults(r.rows.filter((x)=>x.id !== objectId))).catch(()=>setResults([]));
        }, 250);
        return ()=>clearTimeout(id);
    }, [
        q,
        objectId
    ]);
    useEffect(()=>{
        setAllowed(null);
        setRelation('');
        if (!other) return;
        const body = direction === 'out' ? {
            sourceId: objectId,
            targetId: other.id
        } : {
            sourceId: other.id,
            targetId: objectId
        };
        api('/metamodel/allowed-relations', {
            method: 'POST',
            body
        }).then((r)=>{
            setAllowed(r.relations);
            if (r.relations.length === 1) setRelation(r.relations[0].relation);
        }).catch(()=>setAllowed([]));
    }, [
        other,
        direction,
        objectId
    ]);
    async function submit(e) {
        e.preventDefault();
        if (!other || !relation) return;
        setBusy(true);
        setError(null);
        try {
            const body = direction === 'out' ? {
                relation,
                sourceId: objectId,
                targetId: other.id
            } : {
                relation,
                sourceId: other.id,
                targetId: objectId
            };
            const res = await api('/repository/relationships', {
                method: 'POST',
                body
            });
            var _res_number;
            toast(res.routed ? t('repo.sentForApproval', {
                number: (_res_number = res.number) !== null && _res_number !== void 0 ? _res_number : ''
            }) : t('repo.relationshipAdded'));
            onDone(res);
        } catch (err) {
            const e2 = err;
            setError(errorMessage(t, e2.code, e2.params));
        } finally{
            setBusy(false);
        }
    }
    return /*#__PURE__*/ _jsx(Dialog, {
        title: t('repo.addRelationship'),
        onClose: onClose,
        actions: /*#__PURE__*/ _jsx("button", {
            type: "submit",
            form: "rel-form",
            className: "bunyan-btn",
            "data-variant": "primary",
            disabled: busy || !other || !relation,
            children: t('common.create')
        }),
        children: /*#__PURE__*/ _jsxs("form", {
            id: "rel-form",
            className: "stack",
            onSubmit: submit,
            noValidate: true,
            children: [
                /*#__PURE__*/ _jsx("p", {
                    className: "small",
                    children: t('repo.relationshipHelp')
                }),
                /*#__PURE__*/ _jsx(Field, {
                    label: t('repo.direction'),
                    children: (id)=>/*#__PURE__*/ _jsxs("select", {
                            id: id,
                            className: "field",
                            value: direction,
                            onChange: (e)=>setDirection(e.target.value),
                            children: [
                                /*#__PURE__*/ _jsx("option", {
                                    value: "out",
                                    children: t('repo.dirOut')
                                }),
                                /*#__PURE__*/ _jsx("option", {
                                    value: "in",
                                    children: t('repo.dirIn')
                                })
                            ]
                        })
                }),
                /*#__PURE__*/ _jsx(Field, {
                    label: t('repo.findObject'),
                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                            id: id,
                            className: "field",
                            type: "search",
                            value: q,
                            onChange: (e)=>setQ(e.target.value),
                            placeholder: t('repo.searchPlaceholder')
                        })
                }),
                other ? /*#__PURE__*/ _jsxs("p", {
                    children: [
                        /*#__PURE__*/ _jsx("strong", {
                            children: loc(other.name, other.nameAr)
                        }),
                        " \xb7 ",
                        /*#__PURE__*/ _jsx("span", {
                            className: "small",
                            children: typeName(other.typeKey)
                        }),
                        ' ',
                        /*#__PURE__*/ _jsx("button", {
                            type: "button",
                            className: "link-btn",
                            onClick: ()=>setOther(null),
                            children: t('common.change')
                        })
                    ]
                }) : results.length ? /*#__PURE__*/ _jsx("ul", {
                    className: "palette-list",
                    "aria-label": t('repo.findObject'),
                    children: results.map((r)=>/*#__PURE__*/ _jsx("li", {
                            children: /*#__PURE__*/ _jsxs("button", {
                                type: "button",
                                onClick: ()=>setOther(r),
                                children: [
                                    /*#__PURE__*/ _jsx("span", {
                                        children: loc(r.name, r.nameAr)
                                    }),
                                    /*#__PURE__*/ _jsx("span", {
                                        className: "small",
                                        children: typeName(r.typeKey)
                                    })
                                ]
                            })
                        }, r.id))
                }) : null,
                other && allowed ? allowed.length === 0 ? /*#__PURE__*/ _jsx("div", {
                    className: "banner",
                    "data-tone": "warning",
                    role: "alert",
                    children: /*#__PURE__*/ _jsx("p", {
                        children: t('repo.noRelationAllowed')
                    })
                }) : /*#__PURE__*/ _jsx(Field, {
                    label: t('repo.relation'),
                    children: (id)=>/*#__PURE__*/ _jsxs("select", {
                            id: id,
                            className: "field",
                            value: relation,
                            onChange: (e)=>setRelation(e.target.value),
                            children: [
                                /*#__PURE__*/ _jsx("option", {
                                    value: "",
                                    children: "—"
                                }),
                                // every kind is listed (composition included); the ones the metamodel does not allow between these two types are greyed out
                                ALL_RELATIONS.map((rel)=>{
                                    const ok = allowed.some((a)=>a.relation === rel);
                                    return /*#__PURE__*/ _jsx("option", {
                                        value: rel,
                                        disabled: !ok,
                                        children: ok ? t("rel.".concat(rel)) : t('rel.notAllowed', { name: t("rel.".concat(rel)) })
                                    }, rel);
                                })
                            ]
                        })
                }) : null,
                allowed && allowed.length > 0 && !allowed.some((a)=>a.relation === 'composition') ? /*#__PURE__*/ _jsx("p", {
                    className: "small muted",
                    children: t('rel.compositionNote')
                }) : null,
                error ? /*#__PURE__*/ _jsx("div", {
                    className: "banner",
                    "data-tone": "danger",
                    role: "alert",
                    children: /*#__PURE__*/ _jsx("p", {
                        children: error
                    })
                }) : null
            ]
        })
    });
}
