// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { errorMessage, useI18n } from '@/i18n';
import { Dialog, Field, useToast } from './ui';
import { ObjectRelations } from './ObjectRelations';
/** Attribute input matching the attribute type. Values are kept in their real types (number, boolean, text). */ export function AttributeInput(param) {
    let { def, value, onChange, id } = param;
    const { t } = useI18n();
    const { optionLabel } = useCatalog();
    switch(def.type){
        case 'longtext':
            return /*#__PURE__*/ _jsx("textarea", {
                id: id,
                className: "field",
                value: value !== null && value !== void 0 ? value : '',
                onChange: (e)=>onChange(e.target.value)
            });
        case 'number':
            return /*#__PURE__*/ _jsx("input", {
                id: id,
                className: "field",
                type: "number",
                value: value !== null && value !== void 0 ? value : '',
                onChange: (e)=>onChange(e.target.value === '' ? '' : Number(e.target.value))
            });
        case 'date':
            return /*#__PURE__*/ _jsx("input", {
                id: id,
                className: "field",
                type: "date",
                value: value !== null && value !== void 0 ? value : '',
                onChange: (e)=>onChange(e.target.value)
            });
        case 'boolean':
            return /*#__PURE__*/ _jsxs("select", {
                id: id,
                className: "field",
                value: value === true ? 'true' : value === false ? 'false' : '',
                onChange: (e)=>onChange(e.target.value === '' ? '' : e.target.value === 'true'),
                children: [
                    /*#__PURE__*/ _jsx("option", {
                        value: "",
                        children: "—"
                    }),
                    /*#__PURE__*/ _jsx("option", {
                        value: "true",
                        children: t('common.yes')
                    }),
                    /*#__PURE__*/ _jsx("option", {
                        value: "false",
                        children: t('common.no')
                    })
                ]
            });
        case 'enum':
            var _def_options;
            return /*#__PURE__*/ _jsxs("select", {
                id: id,
                className: "field",
                value: value !== null && value !== void 0 ? value : '',
                onChange: (e)=>onChange(e.target.value),
                children: [
                    /*#__PURE__*/ _jsx("option", {
                        value: "",
                        children: "—"
                    }),
                    (_def_options = def.options) === null || _def_options === void 0 ? void 0 : _def_options.map((o)=>/*#__PURE__*/ _jsx("option", {
                            value: o.value,
                            children: optionLabel(def, o.value)
                        }, o.value))
                ]
            });
        default:
            return /*#__PURE__*/ _jsx("input", {
                id: id,
                className: "field",
                value: value !== null && value !== void 0 ? value : '',
                maxLength: 500,
                onChange: (e)=>onChange(e.target.value)
            });
    }
}
export function formatAttribute(def, value, t, optionLabel, fmtNumber) {
    if (value === undefined || value === null || value === '') return '—';
    if (def.type === 'boolean') return value ? t('common.yes') : t('common.no');
    if (def.type === 'enum') return optionLabel(def, value);
    if (def.type === 'number') return fmtNumber(Number(value));
    return String(value);
}
export function ObjectFormDialog(param) {
    let { mode, object, typeKey: initialType, fixedChangeSetId, onClose, onDone } = param;
    var _drafts_data;
    const { t, loc } = useI18n();
    const { types, getType, attrLabel } = useCatalog();
    const { toast } = useToast();
    var _object_typeKey, _ref;
    const [typeKey, setTypeKey] = useState((_ref = (_object_typeKey = object === null || object === void 0 ? void 0 : object.typeKey) !== null && _object_typeKey !== void 0 ? _object_typeKey : initialType) !== null && _ref !== void 0 ? _ref : 'application_component');
    var _object_name;
    const [name, setName] = useState((_object_name = object === null || object === void 0 ? void 0 : object.name) !== null && _object_name !== void 0 ? _object_name : '');
    var _object_nameAr;
    const [nameAr, setNameAr] = useState((_object_nameAr = object === null || object === void 0 ? void 0 : object.nameAr) !== null && _object_nameAr !== void 0 ? _object_nameAr : '');
    var _object_description;
    const [description, setDescription] = useState((_object_description = object === null || object === void 0 ? void 0 : object.description) !== null && _object_description !== void 0 ? _object_description : '');
    var _object_attributes;
    const [attrs, setAttrs] = useState((_object_attributes = object === null || object === void 0 ? void 0 : object.attributes) !== null && _object_attributes !== void 0 ? _object_attributes : {});
    const [changeSetId, setChangeSetId] = useState('');
    // the relationships chosen while the element is created: { other, relation, dir: 'out' | 'in' }
    const [rels, setRels] = useState([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const policy = useFetch('/governance/policy');
    const drafts = useFetch(fixedChangeSetId ? null : '/governance/change-sets?mine=true&status=draft');
    const type = getType(typeKey);
    // the departments (organization units of the repository): the owner of an element is chosen from them
    const units = useFetch('/repository/objects?type=organization_unit&limit=500');
    // same or similar names, found while the names are typed
    const [nameCheck, setNameCheck] = useState(null);
    useEffect(()=>{
        const n = name.trim();
        const a = nameAr.trim();
        if (!n && !a) {
            setNameCheck(null);
            return;
        }
        let live = true;
        const timer = setTimeout(async ()=>{
            try {
                const r = await api('/repository/objects/check', {
                    method: 'POST',
                    body: {
                        typeKey,
                        name: n,
                        nameAr: a,
                        description: description.trim(),
                        excludeId: object?.id
                    }
                });
                if (live) setNameCheck(r);
            } catch  {}
        }, 350);
        return ()=>{
            live = false;
            clearTimeout(timer);
        };
    }, [
        name,
        nameAr,
        typeKey
    ]);
    // the language model compares the description with the existing elements (repeat, overlap, conflict)
    const [aiCheck, setAiCheck] = useState(null);
    const [aiBusy, setAiBusy] = useState(false);
    const [ack, setAck] = useState(false);
    useEffect(()=>{
        setAck(false);
        const n = name.trim();
        const d = description.trim();
        if (!n || d.length < 20) {
            setAiCheck(null);
            setAiBusy(false);
            return;
        }
        let live = true;
        const timer = setTimeout(async ()=>{
            setAiBusy(true);
            try {
                const r = await api('/repository/objects/check', {
                    method: 'POST',
                    body: {
                        typeKey,
                        name: n,
                        nameAr: nameAr.trim(),
                        description: d,
                        excludeId: object?.id
                    }
                });
                if (live) setAiCheck(r.ai);
            } catch  {
                if (live) setAiCheck(null);
            } finally{
                if (live) setAiBusy(false);
            }
        }, 1500);
        return ()=>{
            live = false;
            clearTimeout(timer);
        };
    }, [
        name,
        nameAr,
        description,
        typeKey
    ]);
    const exactSame = (nameCheck?.matches ?? []).find((m)=>m.match === 'exact' && (m.sameType || m.by === 'description'));
    // a new element has an English name without spaces that starts with a letter and is not only symbols
    const nameProblem = mode !== 'create' || !name.trim() ? '' : /\s/.test(name) ? 'spaces' : !/^[A-Za-z]/.test(name) ? 'start' : !/^[A-Za-z][A-Za-z0-9_.-]*$/.test(name) ? 'symbols' : '';
    const [layerSel, setLayerSel] = useState(getType(typeKey)?.layer ?? '');
    const layerList = Array.from(new Set(types.map((x)=>x.layer)));
    const needsAck = mode === 'create' && !!aiCheck && aiCheck.verdict !== 'ok';
    const governed = useMemo(()=>!!policy.data && (policy.data.governedOps ?? ['create_object']).includes('create_object') && (policy.data.governedTypes.includes('*') || policy.data.governedTypes.includes(typeKey)), [
        policy.data,
        typeKey
    ]);
    useEffect(()=>{
        if (mode === 'create') {
            setAttrs({});
            setRels([]);
        }
    }, [
        typeKey,
        mode
    ]);
    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
            const cleaned = {};
            var _type_attributes;
            for (const d of (_type_attributes = type === null || type === void 0 ? void 0 : type.attributes) !== null && _type_attributes !== void 0 ? _type_attributes : []){
                const v = attrs[d.key];
                cleaned[d.key] = v === undefined ? '' : v;
            }
            const csId = fixedChangeSetId !== null && fixedChangeSetId !== void 0 ? fixedChangeSetId : changeSetId;
            const base = {
                name,
                nameAr,
                description,
                attributes: cleaned,
                ...csId ? {
                    changeSetId: csId
                } : {}
            };
            const relItems = mode === 'create' ? rels.filter((r)=>r.relation) : [];
            let res;
            if (relItems.length) {
                // the element and its relationships travel together: in one change set when it is reviewed, else one after the other
                let csId2 = csId;
                let ownCs = false;
                if (!csId2 && governed) {
                    const made = await api('/governance/change-sets', {
                        method: 'POST',
                        body: {
                            title: t('repo.autoSetTitle', { name }),
                            description: t('repo.autoSetPurpose', { name, n: relItems.length })
                        }
                    });
                    csId2 = made.id;
                    ownCs = true;
                }
                if (csId2) {
                    res = await api('/repository/objects', {
                        method: 'POST',
                        body: { typeKey, ...base, changeSetId: csId2 }
                    });
                    for (const r of relItems){
                        await api('/repository/relationships', {
                            method: 'POST',
                            body: {
                                relation: r.relation,
                                ...r.dir === 'out' ? { sourceRef: res.seq, targetId: r.other.id } : { sourceId: r.other.id, targetRef: res.seq },
                                changeSetId: csId2
                            }
                        });
                    }
                    if (ownCs) {
                        await api("/governance/change-sets/".concat(csId2, "/transition"), { method: 'POST', body: { transition: 'submit' } });
                        const cs = await api("/governance/change-sets/".concat(csId2));
                        res = { ...res, routed: true, number: cs.number };
                    }
                } else {
                    res = await api('/repository/objects', { method: 'POST', body: { typeKey, ...base } });
                    for (const r of relItems){
                        await api('/repository/relationships', {
                            method: 'POST',
                            body: {
                                relation: r.relation,
                                ...r.dir === 'out' ? { sourceId: res.id, targetId: r.other.id } : { sourceId: r.other.id, targetId: res.id }
                            }
                        });
                    }
                }
            } else {
                res = mode === 'create' ? await api('/repository/objects', {
                    method: 'POST',
                    body: {
                        typeKey,
                        ...base
                    }
                }) : await api("/repository/objects/".concat(object.id), {
                    method: 'PUT',
                    body: {
                        ...base,
                        baseVersion: object.version
                    }
                });
            }
            var _res_number;
            toast(res.seq ? t('cs.itemAdded') : res.routed ? t('repo.sentForApproval', {
                number: (_res_number = res.number) !== null && _res_number !== void 0 ? _res_number : ''
            }) : mode === 'create' ? t('repo.created') : t('repo.saved'));
            onDone(res);
        } catch (err) {
            const e2 = err;
            setError(errorMessage(t, e2.code, e2.params));
        } finally{
            setBusy(false);
        }
    }
    return /*#__PURE__*/ _jsx(Dialog, {
        title: mode === 'create' ? t('repo.newObject') : t('repo.editObject'),
        onClose: onClose,
        wide: true,
        actions: /*#__PURE__*/ _jsx("button", {
            type: "submit",
            form: "object-form",
            className: "bunyan-btn",
            "data-variant": "primary",
            disabled: busy || !name.trim() || !!nameProblem || mode === 'create' && !!exactSame || needsAck && !ack,
            children: mode === 'create' ? t('common.create') : t('common.save')
        }),
        children: /*#__PURE__*/ _jsxs("form", {
            id: "object-form",
            onSubmit: submit,
            noValidate: true,
            className: "stack",
            children: [
                governed ? /*#__PURE__*/ _jsx("div", {
                    className: "banner",
                    "data-tone": "info",
                    role: "note",
                    children: /*#__PURE__*/ _jsx("p", {
                        children: t('repo.governedNotice')
                    })
                }) : null,
                /*#__PURE__*/ _jsx(Field, {
                    label: t('repo.uniqueId'),
                    hint: mode === 'create' ? t('repo.uniqueIdHint') : undefined,
                    children: (id)=>/*#__PURE__*/ _jsx("input", {
                            id: id,
                            className: "field mono",
                            dir: "ltr",
                            readOnly: true,
                            value: object?.id ?? t('repo.uniqueIdAuto')
                        })
                }),
                /*#__PURE__*/ _jsxs("div", {
                    className: "form-grid two",
                    children: [
                        mode === 'create' ? /*#__PURE__*/ _jsx(Field, {
                            label: t('repo.layer'),
                            children: (id)=>/*#__PURE__*/ _jsx("select", {
                                    id: id,
                                    className: "field",
                                    value: layerSel,
                                    onChange: (e)=>{
                                        setLayerSel(e.target.value);
                                        const first = types.find((x)=>x.layer === e.target.value);
                                        if (first) setTypeKey(first.key);
                                    },
                                    children: layerList.map((l)=>/*#__PURE__*/ _jsx("option", {
                                            value: l,
                                            children: t("layer.".concat(l))
                                        }, l))
                                })
                        }) : null,
                        mode === 'create' ? /*#__PURE__*/ _jsx(Field, {
                            label: t('repo.type'),
                            children: (id)=>/*#__PURE__*/ _jsx("select", {
                                    id: id,
                                    className: "field",
                                    value: typeKey,
                                    onChange: (e)=>setTypeKey(e.target.value),
                                    children: types.filter((x)=>!layerSel || x.layer === layerSel).map((x)=>/*#__PURE__*/ _jsx("option", {
                                            value: x.key,
                                            children: loc(x.nameEn, x.nameAr)
                                        }, x.key))
                                })
                        }) : null,
                    ]
                }),
                /*#__PURE__*/ _jsxs("div", {
                    className: "form-grid two",
                    children: [
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('repo.nameEn'),
                            hint: mode === 'create' ? nameProblem ? t("repo.nameRule.".concat(nameProblem)) : t('repo.nameRule.hint') : undefined,
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    value: name,
                                    maxLength: 200,
                                    onChange: (e)=>setName(e.target.value),
                                    required: true,
                                    "aria-required": "true"
                                })
                        }),
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('repo.nameAr'),
                            children: (id)=>/*#__PURE__*/ _jsx("input", {
                                    id: id,
                                    className: "field",
                                    dir: "rtl",
                                    value: nameAr,
                                    maxLength: 200,
                                    onChange: (e)=>setNameAr(e.target.value)
                                })
                        })
                    ]
                }),
                nameCheck && nameCheck.matches.length ? /*#__PURE__*/ _jsxs("div", {
                    className: "banner",
                    "data-tone": nameCheck.matches.some((m)=>m.match === 'exact') ? 'danger' : 'warning',
                    role: "status",
                    children: [
                        /*#__PURE__*/ _jsx("p", {
                            children: /*#__PURE__*/ _jsx("strong", {
                                children: nameCheck.matches.some((m)=>m.match === 'exact') ? t('repo.dup.exact') : t('repo.dup.similar')
                            })
                        }),
                        /*#__PURE__*/ _jsx("ul", {
                            className: "plain-list",
                            children: nameCheck.matches.map((m)=>/*#__PURE__*/ _jsxs("li", {
                                    children: [
                                        /*#__PURE__*/ _jsx(Link, {
                                            href: "/repository/".concat(m.id),
                                            target: "_blank",
                                            children: loc(m.name, m.nameAr)
                                        }),
                                        ' · ',
                                        /*#__PURE__*/ _jsx("span", {
                                            className: "small muted",
                                            children: [
                                                getType(m.typeKey) ? loc(getType(m.typeKey).nameEn, getType(m.typeKey).nameAr) : m.typeKey,
                                                m.match === 'exact' ? ' · ' + t('repo.dup.sameName') : ''
                                            ].join('')
                                        })
                                    ]
                                }, m.id))
                        })
                    ]
                }) : null,
                /*#__PURE__*/ _jsx(Field, {
                    label: t('repo.description'),
                    children: (id)=>/*#__PURE__*/ _jsx("textarea", {
                            id: id,
                            className: "field",
                            value: description,
                            onChange: (e)=>setDescription(e.target.value)
                        })
                }),
                aiBusy ? /*#__PURE__*/ _jsx("p", {
                    className: "small muted",
                    role: "status",
                    children: t('repo.ai.checking')
                }) : null,
                !aiBusy && aiCheck ? /*#__PURE__*/ _jsxs("div", {
                    className: "banner",
                    "data-tone": aiCheck.verdict === 'ok' ? 'success' : 'warning',
                    role: "status",
                    children: [
                        /*#__PURE__*/ _jsx("p", {
                            children: /*#__PURE__*/ _jsx("strong", {
                                children: {
                                    ok: t('repo.ai.ok'),
                                    duplicate: t('repo.ai.duplicate'),
                                    overlap: t('repo.ai.overlap'),
                                    conflict: t('repo.ai.conflict')
                                }[aiCheck.verdict]
                            })
                        }),
                        aiCheck.reason ? /*#__PURE__*/ _jsx("p", {
                            children: aiCheck.reason
                        }) : null,
                        aiCheck.related ? /*#__PURE__*/ _jsx("p", {
                            children: /*#__PURE__*/ _jsx(Link, {
                                href: "/repository/".concat(aiCheck.related.id),
                                target: "_blank",
                                children: loc(aiCheck.related.name, aiCheck.related.nameAr)
                            })
                        }) : null,
                        needsAck ? /*#__PURE__*/ _jsxs("label", {
                            className: "check-row",
                            children: [
                                /*#__PURE__*/ _jsx("input", {
                                    type: "checkbox",
                                    checked: ack,
                                    onChange: (e)=>setAck(e.target.checked)
                                }),
                                ' ',
                                t('repo.ai.ack')
                            ]
                        }) : null
                    ]
                }) : null,
                (type === null || type === void 0 ? void 0 : type.attributes.length) ? /*#__PURE__*/ _jsxs("fieldset", {
                    className: "plain",
                    children: [
                        /*#__PURE__*/ _jsx("legend", {
                            children: t('repo.attributesOf', { type: loc(type.nameEn, type.nameAr) })
                        }),
                        mode === 'create' ? /*#__PURE__*/ _jsx("p", { className: "small muted", children: t('repo.attributesFollowType') }) : null,
                        /*#__PURE__*/ _jsx("div", {
                            className: "form-grid",
                            children: type.attributes.map((d)=>/*#__PURE__*/ _jsx(Field, {
                                    // the purpose of the compliance field, in 8 words, between brackets in dark blue
                                    label: d.key === 'compliance' ? /*#__PURE__*/ _jsxs(_Fragment, {
                                        children: [
                                            attrLabel(d),
                                            ' ',
                                            /*#__PURE__*/ _jsx("span", {
                                                className: "field-purpose",
                                                children: t('repo.compliance.note')
                                            })
                                        ]
                                    }) : attrLabel(d),
                                    children: (id)=>d.key === 'owner' ? /*#__PURE__*/ _jsxs("select", {
                                            id: id,
                                            className: "field",
                                            value: attrs[d.key] ?? '',
                                            onChange: (e)=>setAttrs({
                                                    ...attrs,
                                                    [d.key]: e.target.value
                                                }),
                                            children: [
                                                /*#__PURE__*/ _jsx("option", {
                                                    value: "",
                                                    children: t('repo.owner.pick')
                                                }),
                                                attrs[d.key] && !(units.data?.rows ?? []).some((u)=>(u.nameAr || u.name) === attrs[d.key]) ? /*#__PURE__*/ _jsx("option", {
                                                    value: attrs[d.key],
                                                    children: attrs[d.key]
                                                }) : null,
                                                (units.data?.rows ?? []).map((u)=>/*#__PURE__*/ _jsx("option", {
                                                        value: u.nameAr || u.name,
                                                        children: loc(u.name, u.nameAr)
                                                    }, u.id)),
                                                /*#__PURE__*/ _jsx("option", {
                                                    value: t('repo.owner.external'),
                                                    children: t('repo.owner.external')
                                                }, "external")
                                            ]
                                        }) : /*#__PURE__*/ _jsx(AttributeInput, {
                                            id: id,
                                            def: d,
                                            value: attrs[d.key],
                                            onChange: (v)=>setAttrs({
                                                    ...attrs,
                                                    [d.key]: v
                                                })
                                        })
                                }, d.key))
                        })
                    ]
                }) : null,
                mode === 'create' ? /*#__PURE__*/ _jsx(ObjectRelations, { typeKey: typeKey, rels: rels, setRels: setRels }) : null,
                ((_drafts_data = drafts.data) === null || _drafts_data === void 0 ? void 0 : _drafts_data.rows.length) ? /*#__PURE__*/ _jsx(Field, {
                    label: t('repo.addToChangeSet'),
                    hint: t('repo.addToChangeSetHint'),
                    children: (id)=>/*#__PURE__*/ _jsxs("select", {
                            id: id,
                            className: "field",
                            value: changeSetId,
                            onChange: (e)=>setChangeSetId(e.target.value),
                            children: [
                                /*#__PURE__*/ _jsx("option", {
                                    value: "",
                                    children: governed ? t('repo.autoChangeSet') : t('repo.directChange')
                                }),
                                drafts.data.rows.map((c)=>/*#__PURE__*/ _jsxs("option", {
                                        value: c.id,
                                        children: [
                                            "#",
                                            c.number,
                                            " \xb7 ",
                                            c.title
                                        ]
                                    }, c.id))
                            ]
                        })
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
