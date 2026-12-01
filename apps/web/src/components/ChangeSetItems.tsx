// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { errorMessage, useI18n } from '@/i18n';
import { Button, Dialog, Field, Icon, useErrorToast, useToast } from './ui';
import { ObjectFormDialog } from './ObjectForm';
/** Search box that returns one repository object. */ function ObjectPicker(param) {
    let { label, value, onChange, exclude } = param;
    const { t, loc } = useI18n();
    const { typeName } = useCatalog();
    const [q, setQ] = useState('');
    const [rows, setRows] = useState([]);
    useEffect(()=>{
        if (!q.trim()) {
            setRows([]);
            return;
        }
        const h = setTimeout(()=>{
            api("/repository/objects?q=".concat(encodeURIComponent(q), "&limit=10")).then((r)=>setRows(r.rows.filter((x)=>x.id !== exclude))).catch(()=>setRows([]));
        }, 250);
        return ()=>clearTimeout(h);
    }, [
        q,
        exclude
    ]);
    if (value) {
        return /*#__PURE__*/ _jsxs("div", {
            className: "form-field",
            children: [
                /*#__PURE__*/ _jsx("span", {
                    className: "form-label",
                    children: label
                }),
                /*#__PURE__*/ _jsxs("p", {
                    style: {
                        margin: 0
                    },
                    children: [
                        /*#__PURE__*/ _jsx("strong", {
                            children: loc(value.name, value.nameAr)
                        }),
                        " \xb7 ",
                        /*#__PURE__*/ _jsx("span", {
                            className: "small",
                            children: typeName(value.typeKey)
                        }),
                        ' ',
                        /*#__PURE__*/ _jsx("button", {
                            type: "button",
                            className: "link-btn",
                            onClick: ()=>onChange(null),
                            children: t('common.change')
                        })
                    ]
                })
            ]
        });
    }
    return /*#__PURE__*/ _jsxs("div", {
        className: "form-field",
        children: [
            /*#__PURE__*/ _jsx(Field, {
                label: label,
                children: (id)=>/*#__PURE__*/ _jsx("input", {
                        id: id,
                        className: "field",
                        type: "search",
                        value: q,
                        onChange: (e)=>setQ(e.target.value),
                        placeholder: t('repo.searchPlaceholder')
                    })
            }),
            rows.length ? /*#__PURE__*/ _jsx("ul", {
                className: "palette-list",
                "aria-label": label,
                children: rows.map((r)=>/*#__PURE__*/ _jsx("li", {
                        children: /*#__PURE__*/ _jsxs("button", {
                            type: "button",
                            onClick: ()=>onChange(r),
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
            }) : null
        ]
    });
}
/** Buttons that add items to a draft change set. */ export function AddItemMenu(param) {
    let { changeSetId, items, onAdded } = param;
    const { t } = useI18n();
    const [mode, setMode] = useState(null);
    const done = ()=>{
        setMode(null);
        onAdded();
    };
    return /*#__PURE__*/ _jsxs(_Fragment, {
        children: [
            /*#__PURE__*/ _jsxs("div", {
                className: "row",
                children: [
                    /*#__PURE__*/ _jsxs(Button, {
                        onClick: ()=>setMode('create'),
                        children: [
                            /*#__PURE__*/ _jsx(Icon, {
                                name: "plus"
                            }),
                            " ",
                            t('cs.addCreate')
                        ]
                    }),
                    /*#__PURE__*/ _jsxs(Button, {
                        onClick: ()=>setMode('update'),
                        children: [
                            /*#__PURE__*/ _jsx(Icon, {
                                name: "edit"
                            }),
                            " ",
                            t('cs.addUpdate')
                        ]
                    }),
                    /*#__PURE__*/ _jsxs(Button, {
                        onClick: ()=>setMode('delete'),
                        children: [
                            /*#__PURE__*/ _jsx(Icon, {
                                name: "trash"
                            }),
                            " ",
                            t('cs.addDelete')
                        ]
                    }),
                    /*#__PURE__*/ _jsxs(Button, {
                        onClick: ()=>setMode('relationship'),
                        children: [
                            /*#__PURE__*/ _jsx(Icon, {
                                name: "link"
                            }),
                            " ",
                            t('cs.addRelationship')
                        ]
                    })
                ]
            }),
            mode === 'create' ? /*#__PURE__*/ _jsx(ObjectFormDialog, {
                mode: "create",
                fixedChangeSetId: changeSetId,
                onClose: ()=>setMode(null),
                onDone: done
            }) : null,
            mode === 'update' ? /*#__PURE__*/ _jsx(UpdateFlow, {
                changeSetId: changeSetId,
                onClose: ()=>setMode(null),
                onDone: done
            }) : null,
            mode === 'delete' ? /*#__PURE__*/ _jsx(DeleteItemDialog, {
                changeSetId: changeSetId,
                onClose: ()=>setMode(null),
                onDone: done
            }) : null,
            mode === 'relationship' ? /*#__PURE__*/ _jsx(RelationshipItemDialog, {
                changeSetId: changeSetId,
                items: items,
                onClose: ()=>setMode(null),
                onDone: done
            }) : null
        ]
    });
}
function UpdateFlow(param) {
    let { changeSetId, onClose, onDone } = param;
    const { t } = useI18n();
    const [picked, setPicked] = useState(null);
    const full = useFetch(picked ? "/repository/objects/".concat(picked.id) : null);
    if (!picked || !full.data) {
        return /*#__PURE__*/ _jsx(Dialog, {
            title: t('cs.addUpdate'),
            onClose: onClose,
            children: /*#__PURE__*/ _jsx(ObjectPicker, {
                label: t('repo.findObject'),
                value: picked,
                onChange: setPicked
            })
        });
    }
    return /*#__PURE__*/ _jsx(ObjectFormDialog, {
        mode: "edit",
        object: full.data,
        fixedChangeSetId: changeSetId,
        onClose: onClose,
        onDone: onDone
    });
}
function DeleteItemDialog(param) {
    let { changeSetId, onClose, onDone } = param;
    const { t } = useI18n();
    const { toast } = useToast();
    const onError = useErrorToast();
    const [picked, setPicked] = useState(null);
    async function add() {
        try {
            await api("/governance/change-sets/".concat(changeSetId, "/items"), {
                method: 'POST',
                body: {
                    op: 'delete_object',
                    targetId: picked.id,
                    payload: {}
                }
            });
            toast(t('cs.itemAdded'));
            onDone();
        } catch (e) {
            onError(e);
        }
    }
    return /*#__PURE__*/ _jsx(Dialog, {
        title: t('cs.addDelete'),
        onClose: onClose,
        actions: /*#__PURE__*/ _jsx(Button, {
            variant: "danger",
            disabled: !picked,
            onClick: add,
            children: t('common.add')
        }),
        children: /*#__PURE__*/ _jsx(ObjectPicker, {
            label: t('repo.findObject'),
            value: picked,
            onChange: setPicked
        })
    });
}
/** A relationship item: each end is an existing object or a new object created earlier in the same change set. */ function RelationshipItemDialog(param) {
    let { changeSetId, items, onClose, onDone } = param;
    const { t } = useI18n();
    const { toast } = useToast();
    const { typeName } = useCatalog();
    const rules = useFetch('/metamodel/relationship-types');
    const created = items.filter((i)=>i.op === 'create_object');
    const [src, setSrc] = useState(null);
    const [dst, setDst] = useState(null);
    const [srcRef, setSrcRef] = useState('');
    const [dstRef, setDstRef] = useState('');
    const [relation, setRelation] = useState('');
    const [error, setError] = useState(null);
    const typeOf = (obj, ref)=>{
        var _created_find;
        return ref ? (_created_find = created.find((c)=>String(c.seq) === ref)) === null || _created_find === void 0 ? void 0 : _created_find.payload.typeKey : obj === null || obj === void 0 ? void 0 : obj.typeKey;
    };
    const sType = typeOf(src, srcRef);
    const dType = typeOf(dst, dstRef);
    var _rules_data;
    const allowed = sType && dType ? ((_rules_data = rules.data) !== null && _rules_data !== void 0 ? _rules_data : []).filter((r)=>r.sourceType === sType && r.targetType === dType).map((r)=>r.relation) : null;
    async function add() {
        setError(null);
        try {
            const payload = {
                relation
            };
            if (srcRef) payload.sourceRef = Number(srcRef);
            else payload.sourceId = src.id;
            if (dstRef) payload.targetRef = Number(dstRef);
            else payload.targetId = dst.id;
            await api("/governance/change-sets/".concat(changeSetId, "/items"), {
                method: 'POST',
                body: {
                    op: 'create_relationship',
                    payload
                }
            });
            toast(t('cs.itemAdded'));
            onDone();
        } catch (e) {
            const err = e;
            setError(errorMessage(t, err.code, err.params));
        }
    }
    const end = (label, obj, setObj, ref, setRef, exclude)=>{
        var _typeOf;
        return /*#__PURE__*/ _jsxs("fieldset", {
            className: "plain",
            children: [
                /*#__PURE__*/ _jsx("legend", {
                    children: label
                }),
                created.length ? /*#__PURE__*/ _jsx(Field, {
                    label: t('cs.endKind'),
                    children: (id)=>/*#__PURE__*/ _jsxs("select", {
                            id: id,
                            className: "field",
                            value: ref,
                            onChange: (e)=>{
                                setRef(e.target.value);
                                setObj(null);
                            },
                            children: [
                                /*#__PURE__*/ _jsx("option", {
                                    value: "",
                                    children: t('cs.existingObject')
                                }),
                                created.map((c)=>/*#__PURE__*/ _jsx("option", {
                                        value: String(c.seq),
                                        children: t('cs.newInThisSet', {
                                            n: c.seq,
                                            name: c.payload.name
                                        })
                                    }, c.id))
                            ]
                        })
                }) : null,
                !ref ? /*#__PURE__*/ _jsx(ObjectPicker, {
                    label: t('repo.findObject'),
                    value: obj,
                    onChange: setObj,
                    exclude: exclude
                }) : /*#__PURE__*/ _jsx("span", {
                    className: "small",
                    children: typeName((_typeOf = typeOf(null, ref)) !== null && _typeOf !== void 0 ? _typeOf : '')
                })
            ]
        });
    };
    return /*#__PURE__*/ _jsx(Dialog, {
        title: t('cs.addRelationship'),
        onClose: onClose,
        actions: /*#__PURE__*/ _jsx(Button, {
            variant: "primary",
            disabled: !relation || !src && !srcRef || !dst && !dstRef,
            onClick: add,
            children: t('common.add')
        }),
        children: /*#__PURE__*/ _jsxs("div", {
            className: "stack",
            children: [
                end(t('mm.source'), src, setSrc, srcRef, setSrcRef),
                end(t('mm.target'), dst, setDst, dstRef, setDstRef, src === null || src === void 0 ? void 0 : src.id),
                allowed ? allowed.length ? /*#__PURE__*/ _jsx(Field, {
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
                                allowed.map((r)=>/*#__PURE__*/ _jsx("option", {
                                        value: r,
                                        children: t("rel.".concat(r))
                                    }, r))
                            ]
                        })
                }) : /*#__PURE__*/ _jsx("div", {
                    className: "banner",
                    "data-tone": "warning",
                    role: "alert",
                    children: /*#__PURE__*/ _jsx("p", {
                        children: t('repo.noRelationAllowed')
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
