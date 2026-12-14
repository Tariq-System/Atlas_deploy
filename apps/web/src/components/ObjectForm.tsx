// @ts-nocheck
'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { api, useFetch } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { errorMessage, useI18n } from '@/i18n';
import { Dialog, Field, useToast } from './ui';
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
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const policy = useFetch('/governance/policy');
    const drafts = useFetch(fixedChangeSetId ? null : '/governance/change-sets?mine=true&status=draft');
    const type = getType(typeKey);
    const governed = useMemo(()=>!!policy.data && (policy.data.governedTypes.includes('*') || policy.data.governedTypes.includes(typeKey)), [
        policy.data,
        typeKey
    ]);
    useEffect(()=>{
        if (mode === 'create') setAttrs({});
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
            const res = mode === 'create' ? await api('/repository/objects', {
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
            disabled: busy || !name.trim(),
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
                /*#__PURE__*/ _jsxs("div", {
                    className: "form-grid",
                    children: [
                        mode === 'create' ? /*#__PURE__*/ _jsx(Field, {
                            label: t('repo.type'),
                            children: (id)=>/*#__PURE__*/ _jsx("select", {
                                    id: id,
                                    className: "field",
                                    value: typeKey,
                                    onChange: (e)=>setTypeKey(e.target.value),
                                    children: types.map((x)=>/*#__PURE__*/ _jsx("option", {
                                            value: x.key,
                                            children: loc(x.nameEn, x.nameAr)
                                        }, x.key))
                                })
                        }) : null,
                        /*#__PURE__*/ _jsx(Field, {
                            label: t('repo.name'),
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
                /*#__PURE__*/ _jsx(Field, {
                    label: t('repo.description'),
                    children: (id)=>/*#__PURE__*/ _jsx("textarea", {
                            id: id,
                            className: "field",
                            value: description,
                            onChange: (e)=>setDescription(e.target.value)
                        })
                }),
                (type === null || type === void 0 ? void 0 : type.attributes.length) ? /*#__PURE__*/ _jsxs("fieldset", {
                    className: "plain",
                    children: [
                        /*#__PURE__*/ _jsx("legend", {
                            children: t('repo.attributes')
                        }),
                        /*#__PURE__*/ _jsx("div", {
                            className: "form-grid",
                            children: type.attributes.map((d)=>/*#__PURE__*/ _jsx(Field, {
                                    label: attrLabel(d),
                                    children: (id)=>/*#__PURE__*/ _jsx(AttributeInput, {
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
